// 第 12 节（选做）：child_process 与 fetch
// 运行：node 12-node-extra.ts
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

// 1. 调用本机命令：不经过 shell，参数是数组，天然避开拼接注入
const { stdout } = await run('node', ['--version']);
console.log('node 版本：', String(stdout).trim());

// 2. 网络请求：没有网络时自动跳过
try {
  const res = await fetch('https://example.com', { signal: AbortSignal.timeout(3000) });
  console.log('fetch 状态码：', res.status);
} catch {
  console.log('（没有网络或超时，跳过 fetch 演示）');
}

// 改一改：把 ['--version'] 改成 ['-e', 'console.log("hi")'] 试试。
