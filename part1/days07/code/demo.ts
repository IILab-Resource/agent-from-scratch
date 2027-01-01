// 独立运行引导：cd 06-Agent循环/code && node demo.ts
// 先跑 faux 确定性测试，再用真实 DeepSeek 跑一个完整 Agent 任务
import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FauxProvider } from './faux.ts';
import { DeepSeekProvider } from './deepseek.ts';
import { runLoop, type ToolHandler } from './loop.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

// 第 1、2 部分用 faux 工具与脚本，确定性验证“两轮正常结束”和“maxTurns 熔断”
const fauxTools: ToolHandler[] = [{
  name: 'read',
  description: '读取文件',
  parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
  execute: (args) => `已读取 ${(args as { path?: string }).path}：共 3 行`,
}];

console.log('--- 1. faux：正常两轮 ---');
const p1 = new FauxProvider([
  [
    { type: 'text', text: '我先读一下文件' },
    { type: 'tool_call', id: 'c1', name: 'read', arguments: { path: 'README.md' } },
  ],
  [{ type: 'text', text: '读完了，这个文件有 3 行。' }, { type: 'done' }],
]);
const r1 = await runLoop(p1, fauxTools, '读一下 README.md', { maxTurns: 4 });
console.log(r1.trace.join('\n'));
console.log('最终回复：', r1.text);
console.log('消息数：', r1.messages.length);

console.log('\n--- 2. faux：熔断（模型一直调工具） ---');
const script = Array.from({ length: 10 }, () => [
  { type: 'tool_call' as const, id: 'cx', name: 'read', arguments: { path: 'x' } },
]);
try {
  await runLoop(new FauxProvider(script), fauxTools, '循环测试', { maxTurns: 3 });
  console.error('断言失败：应当熔断');
  process.exitCode = 1;
} catch (e) {
  console.log('按预期熔断：', (e as Error).message);
}

// 第 3 部分切换到真实 DeepSeekProvider：工具 schema 交给模型，本地函数真正执行并回填
console.log('\n--- 3. 真实 API：列出目录并读 package.json，回答依赖 ---');
// 本地工具：list_dir 只读目录；read 带路径沙箱，只允许读项目根内文件
const tools: ToolHandler[] = [
  {
    name: 'list_dir',
    description: '列出当前项目目录下的文件名',
    parameters: { type: 'object', properties: {}, required: [] },
    async execute() {
      const entries = await readdir(HERE);
      return entries.filter((n) => n !== 'node_modules').join('\n');
    },
  },
  {
    name: 'read',
    description: '读取项目内文件内容',
    parameters: {
      type: 'object',
      properties: { path: { type: 'string', description: '相对项目根目录的路径' } },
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
  },
];

const real = await runLoop(new DeepSeekProvider(), tools, '请先列出当前目录有哪些文件，然后读取 package.json，告诉我 dependencies 字段有哪些依赖。', { maxTurns: 6 });
console.log(real.trace.join('\n'));
console.log('最终回复：', real.text);
console.log('真实 usage：', real.usage);

const usedTool = real.trace.some((l) => l.includes('执行 list_dir') || l.includes('执行 read'));
if (!usedTool || real.turns < 2 || !real.text.trim()) {
  console.error('断言失败：真实 Agent 没有完成工具调用循环');
  process.exit(1);
}
console.log(`\n断言通过：真实 Agent 用 ${real.turns} 个 turn 完成任务`);
