// 独立运行引导：cd 04-tool_call分片重组/code && node demo.ts
// 先用人工分片验证聚合器，再用真实 DeepSeek 流式 tool_call 验证
import { ToolCallAggregator } from './aggregate.ts';
import { callWithTools } from './client.ts';

// 第一部分：人工构造的分片，验证聚合器与非法 JSON 诊断
console.log('--- 1. 确定性测试：人工构造的 tool_call 分片 ---');
const fragments = [
  [{ index: 0, id: 'call_1', function: { name: 'write', arguments: '{"path":"src/a.ts","content":"你' } }],
  [{ index: 0, function: { arguments: '好，世界"}' } }],
  [{ index: 1, id: 'call_2', function: { name: 'read', arguments: '{"path":"README.md"}' } }],
];
const agg = new ToolCallAggregator();
for (const f of fragments) agg.push(f);
console.log(JSON.stringify(agg.finish(), null, 2));

console.log('\n--- 2. 非法 JSON 应失败 ---');
const bad = new ToolCallAggregator();
bad.push([{ index: 0, id: 'call_3', function: { name: 'read', arguments: '{"path":' } }]);
try {
  bad.finish();
  console.error('断言失败：应当抛错');
  process.exitCode = 1;
} catch (e) {
  console.log('按预期失败：', (e as Error).message.split('\n')[0]);
}

// 第二部分：真实 DeepSeek 流式返回大量 tool_call 分片，验证同样的聚合路径
console.log('\n--- 3. 真实 API：流式 tool_call 分片重组 ---');
const writeTool = {
  name: 'write',
  description: '把文本内容写入指定文件',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: '文件路径，例如 notes.md' },
      content: { type: 'string', description: '要写入的完整中文段落' },
    },
    required: ['path', 'content'],
  },
};
const real = await callWithTools(
  '请必须调用 write 工具，把一段约 160 字的中文说明（主题：Agent 为什么会调用工具）写入 notes.md。content 参数必须是完整中文段落，不要只写标题。',
  [writeTool],
);
console.log('收到的 tool_call delta 片段数：', real.toolDeltaCount);
console.log('聚合后的调用：', JSON.stringify(real.calls, null, 2).slice(0, 800));
console.log('usage：', real.usage);

const first = real.calls[0];
const args = first?.arguments as { path?: string; content?: string } | undefined;
if (!first || first.name !== 'write') {
  console.error('断言失败：模型没有生成 write 工具调用');
  process.exit(1);
}
if (!args || typeof args.path !== 'string' || typeof args.content !== 'string' || args.content.length < 40) {
  console.error('断言失败：聚合后的 arguments 不是完整合法对象');
  process.exit(1);
}
console.log(`\n断言通过：完整还原 write(${args.path})，content 长度=${args.content.length}`);
