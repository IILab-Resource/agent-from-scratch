// 第 1 周练习：Node 内置模块 + 路径边界
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

export function inside(root: string, target: string): boolean {
  const r = resolve(root);
  const t = resolve(root, target);
  return t === r || t.startsWith(r + sep);
}

export async function safeWrite(root: string, rel: string, text: string): Promise<void> {
  if (!inside(root, rel)) throw new Error('路径逃逸：拒绝写入项目根目录之外');
  const full = resolve(root, rel);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, text, 'utf8');
}

export async function safeRead(root: string, rel: string, maxLines = 20): Promise<string> {
  if (!inside(root, rel)) throw new Error('路径逃逸：拒绝读取项目根目录之外');
  const text = await readFile(resolve(root, rel), 'utf8');
  const lines = text.split('\n');
  const shown = lines.slice(0, maxLines).map((s, i) => `${String(i + 1).padStart(4)} | ${s}`);
  return shown.join('\n') + (lines.length > maxLines ? `\n... 截断：共 ${lines.length} 行` : '');
}
