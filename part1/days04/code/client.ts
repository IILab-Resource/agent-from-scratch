// 真实 DeepSeek 流式请求：把 fetch 的字节流直接交给本文件夹的 SSEParser
// 对照 Pi packages/ai 的 SSE 解析：字节流 → 行 → data: → 事件
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SSEParser, parseJsonEvent, type SSEEvent } from './sse.ts';

// 自动向上查找项目根目录 .env（每个章节独立可运行）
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

/**
 * 真实 DeepSeek 流式请求，但把原始字节块直接喂给本文件夹的 SSEParser。
 * 这样演示的是“同一套解析器既吃人工切片，也吃真实网络流”。
 */
export async function* streamSSE(userText: string): AsyncGenerator<SSEEvent> {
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
      messages: [
        { role: 'system', content: '你是一个简洁的助手，用一句中文回答。' },
        { role: 'user', content: userText },
      ],
    }),
  });
  if (!res.ok) throw new Error(`DeepSeek ${res.status}：${(await res.text()).slice(0, 200)}`);
  if (!res.body) throw new Error('响应没有 body');

  // 注意：不在这里按行切分，而是把原始 Uint8Array 块交给 SSEParser，让它承担缓冲
  const parser = new SSEParser();
  const reader = res.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    for (const ev of parser.push(value)) yield ev;
  }
  for (const ev of parser.finish()) yield ev;
}

/** 从 DeepSeek/OpenAI 兼容事件 JSON 中取出增量文本；[DONE] 返回空串。 */
export function deltaText(ev: SSEEvent): string {
  const json = parseJsonEvent(ev) as { choices?: { delta?: { content?: string } }[] } | null;
  return json?.choices?.[0]?.delta?.content ?? '';
}
