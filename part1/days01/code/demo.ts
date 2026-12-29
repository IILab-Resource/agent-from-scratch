// 独立运行引导：cd 00-TypeScript与Node基础/code && node demo.ts
// 不需要 npm install；最后的真实模型调用需要项目根目录 .env
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMessage, first, describe, type ToolResult } from './types.ts';
import { inside, safeWrite, safeRead } from './files.ts';
import { runRealApiDemo } from './13-real-api.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

console.log('--- 1. 类型与类型守卫 ---');
const raw: unknown = { role: 'user', content: '你好' };
console.log('isMessage:', isMessage(raw));
console.log('first:', first([1, 2, 3]));
const r: ToolResult = { ok: false, error: '文件不存在' };
console.log('describe:', describe(r));

console.log('\n--- 2. 路径边界 ---');
console.log('inside(root, "a/b.txt"):', inside(HERE, 'a/b.txt'));
console.log('inside(root, "../etc/passwd"):', inside(HERE, '../etc/passwd'));

console.log('\n--- 3. 写文件 + 读文件（只写本文件夹下的 sandbox） ---');
await safeWrite(HERE, 'sandbox/nested/note.txt', '第一行\n第二行\n' + '填充行\n'.repeat(30));
console.log(await safeRead(HERE, 'sandbox/nested/note.txt', 4));

console.log('\n--- 4. 越界必须失败 ---');
try {
  await safeRead(HERE, '../package.json');
} catch (e) {
  console.log('按预期拒绝:', (e as Error).message);
}
console.log('\n--- 5. 真实模型调用（把本周知识串起来） ---');
const answer = await runRealApiDemo();
if (!answer) { console.error('断言失败：真实模型没有返回内容'); process.exitCode = 1; }
console.log('\n第 1 周练习完成。');
