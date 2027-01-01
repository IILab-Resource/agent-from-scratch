// 独立运行引导：cd 07-事件流与状态/code && node demo.ts
// 事件序列/取消订阅/中断用 faux 确定性验证；最后用真实 DeepSeek 跑一次带事件的 Agent
import { readFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FauxProvider } from './faux.ts';
import { DeepSeekProvider } from './deepseek.ts';
import { Agent, type AgentEventName, type ToolHandler } from './agent.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const eventNames: AgentEventName[] = [
  'agent_start', 'turn_start', 'message_start', 'message_update', 'message_end',
  'tool_execution_start', 'tool_result', 'tool_execution_end', 'turn_end', 'agent_end',
];
const fauxTools: ToolHandler[] = [{
  name: 'read',
  description: '读取文件',
  parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
  execute: (args) => `模拟执行 read(${(args as { path?: string }).path})`,
}];

// 第 1~3 部分用 faux 脚本确定性验证事件顺序、取消订阅和中断
console.log('--- 1. faux：完整事件序列 ---');
const provider = new FauxProvider([
  [{ type: 'text', text: '我先看看' }, { type: 'tool_call', id: 'c1', name: 'read', arguments: { path: 'a.ts' } }],
  [{ type: 'text', text: '看完了。' }, { type: 'done' }],
]);
const agent = new Agent(provider, fauxTools, { cwd: HERE });
const log: string[] = [];
const offs = eventNames.map((n) => agent.on(n, (p) => log.push(`${n}: ${JSON.stringify(p).slice(0, 70)}`)));
console.log('回复：', await agent.run('读一下 a.ts'));
console.log(log.join('\n'));

console.log('\n--- 2. faux：取消订阅后不再收到事件 ---');
offs[3](); // 取消 message_update
log.length = 0;
await agent.run('再问一次');
console.log('message_update 次数：', log.filter((l) => l.startsWith('message_update')).length);
if (log.some((l) => l.startsWith('message_update'))) {
  console.error('断言失败：取消订阅后仍收到事件');
  process.exitCode = 1;
}

console.log('\n--- 3. faux：中断 ---');
const p2 = new FauxProvider([
  [{ type: 'text', text: '第一段' }, { type: 'tool_call', id: 'cx', name: 'read', arguments: { path: 'x' } }],
  [{ type: 'text', text: '第二段（不该出现）' }, { type: 'done' }],
]);
const a2 = new Agent(p2, fauxTools, { cwd: HERE });
a2.on('message_update', () => a2.abort());
const abortText = await a2.run('测试');
console.log('中途 abort 后 run 返回：', abortText, '| turn 数:', a2.state.turn);
if (abortText !== '第一段' || a2.state.turn !== 1) {
  console.error('断言失败：中断没有立即停止循环');
  process.exitCode = 1;
}

// 第 4 部分换真实 DeepSeekProvider：同样的事件订阅方式，验证真实事件流完整
console.log('\n--- 4. 真实 API：订阅事件跑一次读文件任务 ---');
// 真实工具：只允许读取项目根目录内的文件，返回字符串（错误也走字符串）
const readTool: ToolHandler = {
  name: 'read',
  description: '读取项目内文本文件',
  parameters: {
    type: 'object',
    properties: { path: { type: 'string', description: '相对路径' } },
    required: ['path'],
  },
  async execute(args) {
    const rel = String(args.path ?? '');
    const full = resolve(HERE, rel);
    if (full !== HERE && !full.startsWith(HERE + sep)) return `错误：路径 ${rel} 越出项目根目录`;
    try {
      return await readFile(full, 'utf8');
    } catch (e) {
      return `错误：读取失败 ${(e as Error).message}`;
    }
  },
};
const realAgent = new Agent(new DeepSeekProvider(), [readTool], {
  system: '你是编码助手。需要读取文件时必须调用 read 工具；读完后用一句中文回答。',
  cwd: HERE,
});
const realLog: string[] = [];
for (const n of eventNames) realAgent.on(n, () => realLog.push(n));
const realReply = await realAgent.run('请读取 package.json，然后用一句话告诉我它写了什么。', 5);
console.log('真实回复：', realReply);
console.log('事件序列：', realLog.join(' → '));
console.log('真实 usage：', realAgent.state.usage);

const required = ['agent_start', 'turn_start', 'tool_execution_start', 'tool_result', 'agent_end'];
if (!required.every((n) => realLog.includes(n)) || !/module|模块|ESM/i.test(realReply)) {
  console.error('断言失败：真实 Agent 事件流不完整或回答未体现 package.json 内容');
  process.exit(1);
}
console.log('\n断言通过：事件流与真实 Agent 状态同步');
