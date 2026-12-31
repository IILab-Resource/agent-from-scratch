// 独立运行引导：cd 02-消息与工具类型/code && node demo.ts
// 用真实 API 跑一遍：user → assistant(tool_calls) → tool → assistant(最终回答)
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineTool, obj, str } from './schema.ts';
import { convertToLlm, type Message } from './types.ts';
import { chat, toolResultMessage } from './deepseek.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

// 用 schema.ts 的小 DSL 定义工具：name/description/parameters 会作为 JSON Schema 发给模型
const readTool = defineTool('read', '读取项目内的文本文件，返回文件内容', obj({
  path: str('相对于项目根目录的文件路径，例如 package.json'),
}));

console.log('--- 1. 工具 schema（给模型看的说明书） ---');
console.log(JSON.stringify(readTool, null, 2));

console.log('\n--- 2. 真实调用：第一轮模型请求工具 ---');
const system = '你是编码助手。需要读取文件时必须调用 read 工具，不要凭空回答；读取后根据内容简短回答。';
const user: Message = { role: 'user', content: '请调用 read 工具读取 package.json，然后告诉我里面 type 字段的值。' };
const messages: Message[] = [user];

const r1 = await chat({ system, messages, tools: [readTool], temperature: 0 });
console.log('assistant 文本:', JSON.stringify(r1.text));
console.log('assistant tool_calls:', JSON.stringify(r1.toolCalls.map((c) => ({ id: c.id, name: c.name, arguments: c.arguments })), null, 2));
console.log('finishReason:', r1.finishReason, 'usage:', r1.usage);

if (r1.toolCalls.length === 0) {
  console.error('断言失败：模型第一轮没有请求工具');
  process.exit(1);
}

console.log('\n--- 3. 本地执行工具，并把结果作为 role=tool 消息回填 ---');
// assistant 消息（含 tool_calls）必须先入历史，否则下一轮 tool 结果的 tool_call_id 对不上
messages.push(r1.assistant as unknown as Message);
for (const call of r1.toolCalls) {
  const args = call.arguments as { path?: string };
  const rel = args.path ?? 'package.json';
  let content: string;
  try {
    content = await readFile(resolve(HERE, rel), 'utf8');
    console.log(`执行 read(${rel}) -> ${content.trim().split('\n').join(' ')}`);
  } catch (e) {
    content = `错误：读取失败 ${(e as Error).message}`;
  }
  messages.push(toolResultMessage(call.id, content) as unknown as Message);
}

console.log('\n--- 4. 第二轮真实调用：带 tool 结果让模型回答 ---');
const r2 = await chat({ system, messages, tools: [readTool], temperature: 0 });
console.log('最终回答:', r2.text);
console.log('usage:', r2.usage);

console.log('\n--- 5. convertToLlm：过滤空 tool 消息 ---');
const withEmpty: Message[] = [...messages, { role: 'tool', tool_call_id: 'empty', content: '' }];
console.log('过滤前', withEmpty.length, '条，过滤后', convertToLlm(withEmpty).length, '条');

if (!r2.text.trim()) {
  console.error('断言失败：模型没有给出最终回答');
  process.exitCode = 1;
} else if (!/module|模块|ESM/i.test(r2.text)) {
  console.error('断言失败：最终回答没有体现 package.json 的 type=module');
  process.exitCode = 1;
} else {
  console.log('\n断言通过：消息角色、工具 schema、真实 tool_call 与 tool 回填全链路成功');
}
