// 第 1 周练习：类型不是装饰，是用来约束「消息长什么样」
export interface Message {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
}

export type ToolResult =
  | { ok: true; data: string }
  | { ok: false; error: string };

export function isMessage(x: unknown): x is Message {
  if (typeof x !== 'object' || x === null) return false;
  const m = x as Record<string, unknown>;
  return typeof m.role === 'string' && typeof m.content === 'string';
}

export function first<T>(xs: T[]): T | undefined {
  return xs.length > 0 ? xs[0] : undefined;
}

export function describe(r: ToolResult): string {
  return r.ok ? `OK: ${r.data}` : `ERROR: ${r.error}`;
}
