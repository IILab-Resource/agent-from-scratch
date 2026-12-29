// 第 10 节：Node 内置模块 fs / path
// 运行：node 10-node-fs.ts
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// import.meta.url：当前文件的 URL；转成普通路径
const HERE = dirname(fileURLToPath(import.meta.url));
console.log('本文件所在目录：', HERE);
console.log('当前工作目录：  ', process.cwd()); // 两者不一定相同

// 1. 写文件（目录不存在就先创建）
const file = resolve(HERE, 'sandbox/nested/note.txt');
await mkdir(dirname(file), { recursive: true });
await writeFile(file, '第一行\n第二行\n', 'utf8');

// 2. 读文件
console.log('读到的内容：');
console.log(await readFile(file, 'utf8'));

// 3. 路径边界：判断 target 是否在 root 里面
function inside(root: string, target: string): boolean {
  const r = resolve(root);
  const t = resolve(root, target);
  return t === r || t.startsWith(r + sep);
}

console.log('inside(sandbox/nested/note.txt):', inside(HERE, 'sandbox/nested/note.txt')); // true
console.log('inside(../package.json):       ', inside(HERE, '../package.json')); // false

// 为什么不能用 t.startsWith(r)？
// 如果 root 是 /home/a，那么 /home/ab/x 也会以 /home/a 开头，被误放行：
console.log('前缀陷阱：', '/home/ab/x'.startsWith('/home/a')); // true，但它并不在 /home/a 里

// 改一改：把 r + sep 改成 r，再想想上面这个例子会带来什么风险。
