// 第 2 节：变量与值
// 运行：node 02-values.ts

// const：绑定后不能再指向别的值
// let：可以重新赋值
const title = '消息';
let count = 3;

count = count + 1;
// title = '新标题'; // ← 取消注释，编辑器会报错：const 不能重新赋值

// JavaScript 的原始类型
const text: string = 'hello';
const num: number = 42;
const flag: boolean = true;
const nothing: null = null;
let missing: undefined = undefined;

console.log(typeof text, typeof num, typeof flag);
console.log(typeof nothing, typeof missing); // 注意：null 的 typeof 是 'object'（历史遗留）

// 模板字符串：用反引号，${} 里可以放表达式
console.log(`共 ${count} 条${title}`);

// 加号的两个含义
console.log('1' + 1); // 11：字符串拼接，数字被转成字符串
console.log(1 + 1); // 2：数字相加

// 改一改：把 count 改成 0，再观察输出。
