// 第 6 节（上）：被导入的文件
// 这个文件不直接运行；由 06-import.ts 导入。

export const MODEL = 'deepseek-chat';

export function add(a: number, b: number): number {
  return a + b;
}

export type Point = { x: number; y: number };
