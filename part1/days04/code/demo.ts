// 独立运行引导：cd 03-SSE流式解析/code && node demo.ts
// 先用畸形切片做确定性测试，再对真实 DeepSeek 流跑同一个 SSEParser
import { SSEParser, parseJsonEvent, type SSEEvent } from './sse.ts';
import { deltaText, streamSSE } from './client.ts';

// 第一部分：人工字节切片，验证解析器对 UTF-8 切断/半行/注释/[DONE] 的边界处理
console.log('--- 1. 确定性测试：把整段 SSE 按 1/2/3/5/7/11 字节乱切 ---');
const payload = [
  ': ping\n\n',
  'data: {"choices":[{"delta":{"content":"你"}}]}\n\n',
  'data: {"choices":[{"delta":{"content":"好，世界"}}]}\n\n',
  'data: {"choices":[{"delta":{"content":"结束"}}]}\n\n',
  'data: [DONE]\n\n',
].join('');
const bytes = Buffer.from(payload, 'utf8');
const parser = new SSEParser();
const fixtureEvents: SSEEvent[] = [];
let offset = 0;
let i = 0;
const cuts = [1, 3, 2, 7, 1, 5, 4, 2, 11, 3];
while (offset < bytes.length) {
  const n = Math.min(cuts[i++ % cuts.length], bytes.length - offset);
  fixtureEvents.push(...parser.push(bytes.subarray(offset, offset + n)));
  offset += n;
}
fixtureEvents.push(...parser.finish());
for (const ev of fixtureEvents) {
  const json = parseJsonEvent(ev);
  console.log(ev.event, json === null ? '[DONE]' : JSON.stringify(json));
}
const fixtureText = fixtureEvents.map(deltaText).join('');
console.log('拼接文本：', fixtureText);
if (fixtureText !== '你好，世界结束') {
  console.error('断言失败：畸形切片还原错误');
  process.exit(1);
}
console.log('断言通过（测试夹具）：UTF-8 被切碎仍正确还原');

// 第二部分：真实 DeepSeek 字节流走同一个 SSEParser，证明它不是只对夹具有效
console.log('\n--- 2. 真实 API：直接用 SSEParser 解析 DeepSeek 返回的字节流 ---');
let realText = '';
let realDataEvents = 0;
let realDone = false;
for await (const ev of streamSSE('用一句话解释什么是 SSE')) {
  if (ev.data === '[DONE]') {
    realDone = true;
    continue;
  }
  const json = parseJsonEvent(ev) as { choices?: { delta?: { content?: string } }[]; usage?: unknown } | null;
  if (json?.choices?.[0]?.delta?.content) realDataEvents++;
  if (json?.usage) console.log('真实 usage：', JSON.stringify(json.usage));
  realText += deltaText(ev);
}
console.log('真实 delta 事件数：', realDataEvents);
console.log('真实回答：', realText);

if (!realText.trim() || realDataEvents === 0 || !realDone) {
  console.error('断言失败：真实流式响应没有解析出文本或缺少 [DONE]');
  process.exitCode = 1;
} else {
  console.log('断言通过（真实 API）：SSEParser 正确处理真实字节流');
}
