// 最小 HTTP 客户端：模型名与 Key 都从环境变量读，禁止硬编码。
// 对照 Pi：packages/ai 的 provider 层。本章只做最小版：POST + 简单 SSE 行解析。
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 自动向上查找项目根目录 .env。
 * 这样 `cd 01-第一次模型调用/code && node demo.ts` 不用手动 export 也能拿到 Key。
 */
function loadDotEnv(): void {
  let dir = dirname(fileURLToPath(import.meta.url));
  while (true) {
    const file = resolve(dir, '.env');
    if (existsSync(file)) {
      for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq < 0) continue;
        const key = line.slice(0, eq).trim();
        const value = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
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

/** DeepSeek/OpenAI 兼容的 usage 字段（snake_case 来自 API 原始 JSON）。 */
export interface Usage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

/** 流式回调事件：delta 文本增量 + 结束（带 usage 与 finish_reason）。 */
export type ChatEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; usage?: Usage; finishReason: string | null };

/** 把 HTTP 状态码翻译成可操作的中文错误提示（401 Key、402 余额、429 限流、5xx 服务端）。 */
function describeHttp(status: number): string {
  if (status === 401) return '401：API Key 无效或未设置';
  if (status === 402) return '402：账户余额不足';
  if (status === 429) return '429：请求过于频繁或余额不足，稍后重试';
  if (status >= 500) return `${status}：服务端错误，稍后重试`;
  return `${status}：请求失败`;
}

/**
 * 真实流式请求：
 * 1. 发 POST /chat/completions，stream=true，include_usage=true
 * 2. 用 ReadableStream reader 逐块读取字节，TextDecoder 转文本
 * 3. 按行缓冲找 `data:` 行，JSON.parse 后把 delta.content 逐段 yield 出去
 * 4. 最后 yield done（带真实 usage 与 finish_reason）
 */
export async function* streamChat(userText: string, signal?: AbortSignal): AsyncGenerator<ChatEvent> {
  const key = process.env.DEEPSEEK_API_KEY;
  const model = process.env.DEEPSEEK_MODEL;
  if (!key) throw new Error('未设置 DEEPSEEK_API_KEY（请在项目根目录 .env 中配置）');
  if (!model) throw new Error('未设置 DEEPSEEK_MODEL（模型名不许硬编码）');

  let res: Response;
  try {
    res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        stream: true,
        // 让服务端在最后一个 chunk 返回精确 usage；否则流式模式默认没有 usage
        stream_options: { include_usage: true },
        messages: [
          { role: 'system', content: '你是一个简洁的助手，用中文回答，不超过两句话。' },
          { role: 'user', content: userText },
        ],
      }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new Error(`网络错误，请求没有发出去：${(e as Error).message}`);
  }
  if (!res.ok) throw new Error(describeHttp(res.status) + '\n响应片段：' + (await res.text()).slice(0, 300));
  if (!res.body) throw new Error('响应没有 body');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let usage: Usage | undefined;
  let finishReason: string | null = null;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    // stream:true 很关键：一个汉字的 UTF-8 字节可能被切在两个 chunk 里
    buf += decoder.decode(value, { stream: true });
    let cut: number;
    while ((cut = buf.indexOf('\n')) >= 0) {
      let line = buf.slice(0, cut);
      buf = buf.slice(cut + 1);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (!line.startsWith('data:')) continue; // 忽略注释/心跳和空行
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') continue; // 结束标记不是 JSON
      const json = JSON.parse(payload);
      if (json.usage) {
        usage = {
          prompt_tokens: json.usage.prompt_tokens ?? 0,
          completion_tokens: json.usage.completion_tokens ?? 0,
          total_tokens: json.usage.total_tokens ?? 0,
        };
      }
      const choice = json.choices?.[0];
      if (choice?.finish_reason) finishReason = choice.finish_reason;
      const text: string | undefined = choice?.delta?.content;
      if (text) yield { type: 'delta', text };
    }
  }
  yield { type: 'done', usage, finishReason };
}
