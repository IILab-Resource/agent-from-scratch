// 独立运行引导：cd 01-第一次模型调用/code && node demo.ts
// 自动读取项目根目录 .env，真实调用 DeepSeek API
import { streamChat } from './client.ts';

// 消费 streamChat 的异步生成器：delta 立即写到屏幕（真正的流式），done 打印统计
try {
  let answer = '';
  let usageText = '';
  for await (const ev of streamChat('用一句话解释什么是 SSE')) {
    if (ev.type === 'delta') {
      process.stdout.write(ev.text);
      answer += ev.text;
    } else {
      console.log('\n[完成]');
      if (ev.usage) usageText = `prompt=${ev.usage.prompt_tokens} completion=${ev.usage.completion_tokens} total=${ev.usage.total_tokens}`;
      if (ev.finishReason) console.log(`finish_reason=${ev.finishReason}`);
      if (usageText) console.log(`usage: ${usageText}`);
    }
  }
  console.log(`\n收到 ${answer.length} 个字符。`);
  // 真实调用必须有可用结果；太短说明模型/Key/网络异常，用退出码通知外部脚本
  if (answer.trim().length < 10) {
    console.error('断言失败：真实模型返回内容过短');
    process.exitCode = 1;
  } else {
    console.log('断言通过：真实 API 流式调用成功');
  }
} catch (e) {
  console.error('调用失败：', (e as Error).message);
  process.exitCode = 1;
}
