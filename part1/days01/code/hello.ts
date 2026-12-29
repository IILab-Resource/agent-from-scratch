// 第 1 节：让代码跑起来
// 运行：node 01-hello.ts（在本 code 文件夹里）
// 不需要 npm install，也不需要编译。

console.log('你好，Node + TypeScript！');

const name = '小龙';
const hour = 9;
console.log(`早上好，${name}。现在是 ${hour} 点。`);

// 这是 TypeScript 的类型注解：course 只能是字符串
const course: string = '终端编程 Agent';
console.log(`本学期课程：${course}`);

// 改一改：
// 1. 把 name 改成你的名字，再运行一次。
// 2. 把 hour 改成 21，观察输出。
