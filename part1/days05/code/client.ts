// 真实调用 DeepSeek，并把流式 tool_call 分片交给 ToolCallAggregator
// 对照 Pi packages/ai：按 index 聚合 tool_calls[i].function.arguments 字符串片段
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ToolCallAggregator } from './aggregate.ts';

// 自动向上查找项目根目录 .env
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

export interface RealToolCallResult {
  text: string;
  calls: { id: string; name: string; arguments: unknown }[];
  toolDeltaCount: number;
  usage?: unknown;
}

/**
 * 真实发起流式请求，把每个 delta.tool_calls 分片交给 ToolCallAggregator。
 * 返回：文本增量拼接结果、聚合后的调用列表、收到多少片、usage。
 */
export async function callWithTools(
  userText: string,
  toolSchemas: { name: string; description: string; parameters: Record<string, unknown> }[],
): Promise<RealToolCallResult> {
  const key = process.env.DEEPSEEK_API_KEY;
  const model = process.env.DEEPSEEK_MODEL;
  if (!key) throw new Error('未设置 DEEPSEEK_API_KEY：请在项目根目录 .env 中配置');
  if (!model) throw new Error('未设置 DEEPSEEK_MODEL：请在项目根目录 .env 中配置');

  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      stream: true,
      stream_options: { include_usage: true },
      temperature: 0,
      messages: [
        { role: 'system', content: '你是编码助手。收到工具调用要求时必须调用工具，不要直接回答。' },
        { role: 'user', content: userText },
      ],
      tools: toolSchemas.map((t) => ({
        type: 'function',
        function: { name: t.name, description: t.description, parameters: t.parameters },
      })),
    }),
  });
  if (!res.ok) throw new Error(`DeepSeek ${res.status}：${(await res.text()).slice(0, 200)}`);
  if (!res.body) throw new Error('响应没有 body');

  const agg = new ToolCallAggregator();
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  let toolDeltaCount = 0;
  let usage: unknown;

  // SSE 每条 data: 单独解析；content 与 tool_calls 可能在同一帧出现，不能互斥处理
  const handleData = (payload: string): void => {
    if (payload === '[DONE]') return;
    const json = JSON.parse(payload);
    if (json.usage) usage = json.usage;
    const delta = json.choices?.[0]?.delta;
    if (typeof delta?.content === 'string') text += delta.content;
    if (Array.isArray(delta?.tool_calls)) {
      // 统计收到多少片段，便于观察真实流式下 arguments 是一点点送来的
      toolDeltaCount += delta.tool_calls.length;
      agg.push(delta.tool_calls);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let pos: number;
    while ((pos = buffer.indexOf('\n')) >= 0) {
      let line = buffer.slice(0, pos);
      buffer = buffer.slice(pos + 1);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      // 简单版行解析：本项目只需处理 data: 行；正式 SSE 解析见第 03 章
      if (line.startsWith('data:')) handleData(line.slice(5).trimStart());
    }
  }
  buffer += decoder.decode();
  if (buffer.startsWith('data:')) handleData(buffer.slice(5).trimStart());

  return { text, calls: agg.finish(), toolDeltaCount, usage };
}
