// 真实 Provider：DeepSeek（OpenAI 兼容 /chat/completions + SSE）。
// 对照 Pi：packages/ai 的 provider 层。手写 HTTP 与 SSE 解析，不依赖任何 npm 包。
// 所有功能文件夹都自带本文件，互相不 import。
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  ChatRequest,
  ChatResult,
  Provider,
  ProviderEvent,
  ToolCall,
  ToolSpec,
  Usage,
} from './provider.ts';

/**
 * 自动加载项目根目录 .env。
 * 从当前文件所在目录逐级向上查找，让每个章节都能 `cd code && node demo.ts` 直接运行；
 * 已存在的环境变量优先（不覆盖 shell 里显式 export 的值）。
 */
function loadDotEnv(): void {
  let dir = dirname(fileURLToPath(import.meta.url));
  while (true) {
    const file = resolve(dir, '.env');
    if (existsSync(file)) {
      for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const body = line.startsWith('export ') ? line.slice(7).trim() : line;
        const eq = body.indexOf('=');
        if (eq < 0) continue;
        const key = body.slice(0, eq).trim();
        let value = body.slice(eq + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }
        if (key && !(key in process.env)) process.env[key] = value;
      }
      return;
    }
    const parent = dirname(dir);
    if (parent === dir) return;
    dir = parent;
  }
}

loadDotEnv();

/** 从环境变量读取 Key/模型/Base URL；模型名必须从环境变量读，禁止硬编码。 */
export function getConfig(): { key: string; model: string; base: string } {
  const key = process.env.DEEPSEEK_API_KEY;
  const model = process.env.DEEPSEEK_MODEL;
  if (!key) throw new Error('未设置 DEEPSEEK_API_KEY：请在项目根目录 .env 中配置（代码会自动向上查找 .env）');
  if (!model) throw new Error('未设置 DEEPSEEK_MODEL：请在项目根目录 .env 中配置（模型名不许硬编码）');
  return { key, model, base: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com' };
}

/** 把 HTTP 状态码翻译成学生/模型都能看懂的错误提示。 */
function describeHttpError(status: number, body: string): string {
  const hint =
    status === 401 ? 'API Key 无效或未设置' :
    status === 402 ? '账户余额不足' :
    status === 429 ? '请求过于频繁或余额不足，稍后重试' :
    status >= 500 ? '服务端错误，稍后重试' :
    '请求失败';
  return `DeepSeek ${status}：${hint}\n响应片段：${body.slice(0, 300)}`;
}

/** 流式 tool_call 的累加器：按 index 聚合，而不是按数组下标（多个调用可能交错到达）。 */
interface ToolAcc {
  index: number;
  id: string;
  name: string;
  argsText: string;
}

/**
 * DeepSeekProvider：实现 Provider 接口。
 * 关键步骤：
 * 1. 发 POST /chat/completions，stream=true + stream_options.include_usage
 * 2. 把字节流解码成文本，按行缓冲；空行分隔一个 SSE 事件
 * 3. 解析每个 data JSON：文本增量立即 yield；tool_calls 按 index 累加字符串片段
 * 4. 流结束后把 arguments 字符串 JSON.parse 成对象，产出 tool_call 事件
 */
export class DeepSeekProvider implements Provider {
  readonly name = 'deepseek';
  private key?: string;
  private model?: string;
  private base?: string;

  constructor(opts: { apiKey?: string; model?: string; baseUrl?: string } = {}) {
    this.key = opts.apiKey;
    this.model = opts.model;
    this.base = opts.baseUrl;
  }

  private config(): { key: string; model: string; base: string } {
    const env = getConfig();
    return {
      key: this.key ?? env.key,
      model: this.model ?? env.model,
      base: this.base ?? env.base,
    };
  }

  async *stream(req: ChatRequest, signal?: AbortSignal): AsyncGenerator<ProviderEvent> {
    const { key, model, base } = this.config();
    // 把本章节的 ToolSpec 转成 OpenAI/DeepSeek 兼容的 tools JSON 结构
    const tools = (req.tools ?? []).map((t: ToolSpec) => ({
      type: 'function',
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }));

    let res: Response;
    try {
      res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          stream: true,
          // 要求服务端在最后一块返回 usage；否则流式模式下拿不到精确 token 数
          stream_options: { include_usage: true },
          messages: [{ role: 'system', content: req.system }, ...req.messages],
          ...(tools.length ? { tools } : {}),
          ...(req.toolChoice !== undefined ? { tool_choice: req.toolChoice } : {}),
          ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
          ...(req.maxTokens !== undefined ? { max_tokens: req.maxTokens } : {}),
        }),
        signal,
      });
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      throw new Error(`网络错误：${(e as Error).message}`);
    }
    if (!res.ok) throw new Error(describeHttpError(res.status, await res.text()));
    if (!res.body) throw new Error('响应没有 body');

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let dataLines: string[] = [];
    let finishReason: string | null = null;
    let usage: Usage | undefined;
    const calls = new Map<number, ToolAcc>();

    // 处理一个完整的 SSE 事件块（dataLines 在空行处收集完成）
    const handleBlock = (): ProviderEvent[] => {
      if (dataLines.length === 0) return [];
      const raw = dataLines.join('\n');
      dataLines = [];
      if (raw === '[DONE]') return []; // OpenAI/DeepSeek 的流结束标记，不是 JSON
      const json = JSON.parse(raw);
      if (json.usage) {
        usage = {
          input: json.usage.prompt_tokens ?? 0,
          output: json.usage.completion_tokens ?? 0,
          totalTokens: json.usage.total_tokens ?? (json.usage.prompt_tokens ?? 0) + (json.usage.completion_tokens ?? 0),
        };
      }
      const choice = json.choices?.[0];
      if (!choice) return [];
      if (choice.finish_reason) finishReason = choice.finish_reason;
      const delta = choice.delta ?? {};
      const out: ProviderEvent[] = [];
      if (typeof delta.reasoning_content === 'string' && delta.reasoning_content) {
        out.push({ type: 'reasoning', text: delta.reasoning_content });
      }
      if (typeof delta.content === 'string' && delta.content) {
        out.push({ type: 'text', text: delta.content });
      }
      if (Array.isArray(delta.tool_calls)) {
        for (const d of delta.tool_calls) {
          const index = typeof d.index === 'number' ? d.index : 0;
          // id 与 name 通常只在第一片出现；arguments 是分片字符串，逐片追加
          const acc = calls.get(index) ?? { index, id: '', name: '', argsText: '' };
          if (typeof d.id === 'string' && d.id) acc.id = d.id;
          if (typeof d.function?.name === 'string' && d.function.name) acc.name += d.function.name;
          if (typeof d.function?.arguments === 'string') acc.argsText += d.function.arguments;
          calls.set(index, acc);
        }
      }
      return out;
    };

    // 字节流 → 文本 → 行缓冲：TextDecoder({stream:true}) 防止 UTF-8 多字节字符被切断
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let pos: number;
      while ((pos = buffer.indexOf('\n')) >= 0) {
        let line = buffer.slice(0, pos);
        buffer = buffer.slice(pos + 1);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        if (line.startsWith(':')) continue; // SSE 注释/心跳
        if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
        else if (line === '') {
          for (const ev of handleBlock()) yield ev;
        }
      }
    }
    // 收尾：flush 解码器，并处理最后一行未换行的 data
    buffer += decoder.decode();
    if (buffer.startsWith('data:')) dataLines.push(buffer.slice(5).trimStart());
    for (const ev of handleBlock()) yield ev;

    // 流结束后才把完整工具调用交给上层：按 index 排序，解析 arguments JSON
    for (const acc of [...calls.values()].sort((a, b) => a.index - b.index)) {
      if (!acc.name) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(acc.argsText || '{}');
      } catch (e) {
        throw new Error(`工具 ${acc.name} 的参数不是合法 JSON。已收到片段：${acc.argsText}\n${(e as Error).message}`);
      }
      yield { type: 'tool_call', id: acc.id, name: acc.name, arguments: parsed, rawArguments: acc.argsText };
    }
    yield { type: 'done', finishReason, usage };
  }
}

/**
 * 一次性收集流式事件，返回完整文本 / 工具调用 / assistant 消息。
 * 适合“不需要逐字渲染、只要结果”的章节（消息类型、记忆、压缩、评测等）。
 */
export async function chat(
  req: ChatRequest,
  opts: { provider?: Provider; signal?: AbortSignal } = {},
): Promise<ChatResult> {
  const provider = opts.provider ?? new DeepSeekProvider();
  let text = '';
  let reasoning = '';
  let finishReason: string | null = null;
  let usage: Usage | undefined;
  const toolCalls: ToolCall[] = [];

  for await (const ev of provider.stream(req, opts.signal)) {
    if (ev.type === 'text') text += ev.text;
    else if (ev.type === 'reasoning') reasoning += ev.text;
    else if (ev.type === 'tool_call') {
      toolCalls.push({ id: ev.id, name: ev.name, arguments: ev.arguments, rawArguments: ev.rawArguments ?? JSON.stringify(ev.arguments) });
    } else if (ev.type === 'done') {
      finishReason = ev.finishReason;
      usage = ev.usage;
    }
  }

  // 还原成 OpenAI 兼容的 assistant 消息形状；思考模式下回传 reasoning_content 更稳妥
  const assistant: Record<string, unknown> = { role: 'assistant', content: text || null };
  if (reasoning) assistant.reasoning_content = reasoning;
  if (toolCalls.length > 0) {
    assistant.tool_calls = toolCalls.map((c) => ({
      id: c.id,
      type: 'function',
      function: { name: c.name, arguments: c.rawArguments },
    }));
  }
  return { text, reasoning, toolCalls, finishReason, usage, assistant };
}

/** 构造 role=tool 的 OpenAI 兼容消息；tool_call_id 必须与 assistant 的调用 id 对应。 */
export function toolResultMessage(toolCallId: string, content: string): Record<string, unknown> {
  return { role: 'tool', tool_call_id: toolCallId, content };
}
