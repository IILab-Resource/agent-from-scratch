// 独立运行引导：cd 05-Provider模式/code && node demo.ts
// 同一套 collect() 同时消费 FauxProvider 与真实 DeepSeekProvider
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ChatRequest, Provider, ProviderEvent } from './provider.ts';
import { FauxProvider, scripted } from './faux.ts';
import { DeepSeekProvider } from './deepseek.ts';

// 自动向上查找项目根目录 .env，让本章可独立运行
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

/** 同一个消费函数：不关心背后是 faux 还是真实 DeepSeek，只消费事件接口。 */
async function collect(provider: Provider, req: ChatRequest): Promise<ProviderEvent[]> {
  const out: ProviderEvent[] = [];
  for await (const ev of provider.stream(req)) out.push(ev);
  return out;
}

// 给真实调用准备一个 read 工具 schema，验证 Provider 能把 tool_call 事件原样送出
const readTool = {
  type: 'function',
  function: {
    name: 'read',
    description: '读取文件内容',
    parameters: {
      type: 'object',
      properties: { path: { type: 'string', description: '文件路径' } },
      required: ['path'],
    },
  },
};

const faux = new FauxProvider(scripted(
  { type: 'text', text: '我来读一下文件' },
  { type: 'tool_call', id: 'c1', name: 'read', arguments: { path: 'README.md' } },
  { type: 'done' },
));
console.log('--- faux provider ---');
const fauxEvents = await collect(faux, { system: '你是助手', messages: [{ role: 'user', content: '你好' }] });
console.log(JSON.stringify(fauxEvents, null, 2));

const key = process.env.DEEPSEEK_API_KEY;
const model = process.env.DEEPSEEK_MODEL;
if (!key || !model) {
  console.error('未配置 DEEPSEEK_API_KEY / DEEPSEEK_MODEL：请在项目根目录 .env 中配置，本演示不跳过真实调用');
  process.exit(1);
}

// 真实调用：带工具 schema 让模型请求 read，事件序列应与 faux 使用同一套接口
console.log('\n--- deepseek provider（同一套 collect 消费逻辑） ---');
try {
  const realEvents = await collect(new DeepSeekProvider(key, model), {
    system: '你是编码助手。需要读取文件时必须调用 read 工具，不要凭空回答。',
    messages: [{ role: 'user', content: '请调用 read 工具读取 README.md 文件' }],
    tools: [readTool],
  });
  console.log(realEvents.map((e) => e.type).join(' → '));
  const call = realEvents.find((e) => e.type === 'tool_call');
  const done = realEvents.find((e) => e.type === 'done');
  console.log('tool_call：', JSON.stringify(call));
  console.log('usage：', JSON.stringify(done && done.type === 'done' ? done.usage : undefined));

  if (!call || call.type !== 'tool_call' || call.name !== 'read') {
    console.error('断言失败：真实 Provider 没有产出 tool_call 事件');
    process.exitCode = 1;
  } else {
    console.log('断言通过：DeepSeekProvider 与 FauxProvider 产出同一种事件接口');
  }
} catch (e) {
  console.error('真实调用失败：', (e as Error).message);
  process.exitCode = 1;
}
