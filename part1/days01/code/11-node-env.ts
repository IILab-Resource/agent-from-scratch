// 第 11 节：环境变量 process.env
// 运行方式（三种任选）：
//   node 11-node-env.ts
//   MY_NAME=小龙 node 11-node-env.ts
//   node --env-file=../.env 11-node-env.ts   （先把根目录 .env.example 复制成 .env）
//
// 注意：不要把 API Key 打印出来。

const name = process.env.MY_NAME ?? '匿名';
console.log(`你好，${name}`);
console.log('NODE_ENV =', process.env.NODE_ENV ?? '（未设置）');

if (process.env.DEEPSEEK_API_KEY) {
  console.log('检测到 DEEPSEEK_API_KEY（只判断有没有，不打印值）');
} else {
  console.log('没有 DEEPSEEK_API_KEY，后面的真实调用会自动跳过');
}

// 改一改：运行 MY_NAME=你的名字 node 11-node-env.ts，观察第一行。
