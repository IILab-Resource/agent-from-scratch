// 第 9 节：可辨识联合、类型守卫、泛型
// 运行：node 09-guard.ts

// 1. 可辨识联合：用 ok 字段区分两种结果
type ToolResult = { ok: true; data: string } | { ok: false; error: string };

function describe(r: ToolResult): string {
  if (r.ok) {
    return `成功：${r.data}`; // 这里 r 被收窄成 { ok: true; data: string }
  }
  return `失败：${r.error}`; // 这里 r 被收窄成 { ok: false; error: string }
}

// 2. 类型守卫：运行时检查 + 告诉编译器检查之后的类型
interface Message {
  role: string;
  content: string;
}

function isMessage(x: unknown): x is Message {
  if (typeof x !== 'object' || x === null) return false;
  const m = x as Record<string, unknown>;
  return typeof m.role === 'string' && typeof m.content === 'string';
}

// 3. 泛型：把类型当作参数
function first<T>(items: T[]): T | undefined {
  return items.length > 0 ? items[0] : undefined;
}

console.log(describe({ ok: true, data: '42' }));
console.log(describe({ ok: false, error: '文件不存在' }));
console.log(isMessage({ role: 'user', content: 'hi' })); // true
console.log(isMessage(42)); // false
console.log(first([1, 2, 3])); // 1
console.log(first<string>([])); // undefined

// 改一改：
// 1. 给 ToolResult 增加第三种 { ok: 'pending' }，在 describe 里也处理它。
// 2. 把 isMessage 里对 m.role 的检查去掉，再运行看结果。
