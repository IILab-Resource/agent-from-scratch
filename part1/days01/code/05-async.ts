// 第 5 节：异步 async / await
// 运行：node 05-async.ts
// 说明：耗时操作（读写文件、请求模型）返回 Promise，用 await 等它完成。

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callModel(prompt: string): Promise<string> {
  if (prompt === '') {
    throw new Error('prompt 不能为空');
  }
  await wait(100); // 模拟网络耗时
  return `回答：${prompt}`;
}

console.log('发送中…');
const answer = await callModel('什么是 Agent？');
console.log(answer);

// 错误用 try / catch 接住
try {
  await callModel('');
} catch (e) {
  const msg = e instanceof Error ? e.message : String(e);
  console.log('捕获到错误：', msg);
}

// 改一改：把 wait(100) 改成 wait(1000)，感受“等待”的时间。
