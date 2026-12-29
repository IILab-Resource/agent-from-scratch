// 第 7 节：类型注解、推断、any 与 unknown
// 运行：node 07-typing.ts
//
// 重要：node 只负责“擦掉”类型，不做类型检查。
// 类型错误要在编辑器（VS Code）里看红色波浪线。

// 1. 推断：不给注解，TypeScript 也能猜出类型
let inferred = 42; // number
// inferred = 'hello'; // ← 编辑器报错

// 2. 注解：明确写出类型
const annotated: number = 42;
console.log(inferred, annotated);

// 3. any：关闭类型检查，尽量别用
const dangerous: any = 'hello';
console.log(dangerous.toUpperCase());

// 4. unknown：安全的“未知”，用之前必须先检查
const safe: unknown = 'hello';
if (typeof safe === 'string') {
  console.log(safe.toUpperCase()); // 在这个分支里，safe 被收窄成 string
}

// 5. as：断言“相信我”，不做运行时检查
const parsed = JSON.parse('{"role":"user"}') as { role: string };
console.log(parsed.role);

// 改一改：
// 1. 把 dangerous 改成 unknown，编辑器会在 toUpperCase 处报错，试着修复它。
// 2. 把 JSON.parse 后面的 as 去掉，看看 parsed.role 在编辑器里是什么类型。
