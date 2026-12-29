// 第 4 节：对象、数组、解构
// 运行：node 04-objects.ts

const message = { role: 'user', content: '你好', meta: { tokens: 5 } };

// 解构：把字段取出来
const { role, content } = message;
console.log(role, content);

// 展开：复制一份并覆盖某个字段
const reply = { ...message, role: 'assistant', content: '你好，我是助手' };
console.log(reply);

// 数组解构 + 剩余元素
const [first, ...rest] = [10, 20, 30, 40];
console.log(first, rest);

// 可选链 ?. 和空值合并 ??
const profile: { nickname?: string } = {};
console.log(profile.nickname?.toUpperCase() ?? '（未设置昵称）');

// 改一改：
// 1. 给 profile 加上 nickname: 'ada'，再运行。
// 2. 把 reply 里的 content 改掉，观察输出。
