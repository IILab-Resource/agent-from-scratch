# 04 · tool_call 分片重组

 

##  工具调用为什么要「拼」起来

### 0.1 模型是一点一点说的

流式模式下，不仅文本逐字返回，工具调用的参数也逐片返回。你收到的不是完整的：

```json
{ "index": 0, "id": "call_1",
  "function": { "name": "write", "arguments": "{\"path\":\"a.ts\",\"content\":\"你好\"}" } }
```

而是类似这样的一串碎片：

```text
{ index: 0, id: "call_1", function: { name: "write", arguments: "{\"path\":" } }
{ index: 0,                                  arguments: "\"a.ts\",\"content\":" }
{ index: 0,                                  arguments: "\"你好\"}" }
```

- `arguments` 是一段**字符串**，不是对象；每片只是其中的几个字符。
- `id` 和 `name` 通常只在第一片出现；后面的片可能只有 `arguments`。
- 必须逐片 `+=` 拼接，最后才 `JSON.parse`。

### 0.2 为什么按 index，而不是数组下标

模型可能同时请求两个工具，片段交错到达：

```text
index 0: write 参数前一半
index 1: read 的第一片
index 0: write 参数后一半
index 1: read 的第二片
```

如果按「第几个到达」编号，就会把 write 的后半截接在 read 上。`index` 是模型给的调用编号，才是稳定的分组依据；用 `Map<index, 累加器>` 保存每个调用的状态。

### 0.3 拼完还要检查

拼接结果可能是非法 JSON（模型写错、被截断、网络中断）。这时不要只抛一个 `Unexpected end of JSON input`，而要把**已收到的参数片段**放进错误信息回传给模型。模型看到「你给的参数缺了右括号」，才有机会重试并改对。

## 1. 故事场景

模型说「我要调用 write 工具」，但参数不是一次性给完的：第一片是 `{"path":"a.ts","content":"你`，第二片才是 `好"}`。直接 `JSON.parse` 第一片必崩。

## 2. 预期结果

`demo.ts` 先把人工构造的两片 tool_call 拼成 `write` 与 `read`，并验证截断 JSON 报出可诊断错误；再向真实 DeepSeek 请求一次 `write(notes.md)`，打印收到的 tool_call delta 片段数（常见上百片）并断言重组后的 `arguments` 是完整合法对象。

## 3. 实现步骤

1. 用 `Map<index, Acc>` 按 `index` 聚合——**不能按数组下标**，多个工具调用可能交错到达。
2. `id` 和 `name` 通常只在第一片出现，用「非空才覆盖」处理。
3. `arguments` 是**字符串片段**，逐片 `+=`，最后才 `JSON.parse`。
4. 解析失败时把已收到的片段放进错误消息——这条信息会回传给模型，让它自我纠正。

## 4. 验证

```bash
node demo.ts
```

预期：人工分片打印两个完整调用；真实调用打印 `收到的 tool_call delta 片段数：...`、聚合后的 `write(notes.md)` 与「断言通过：完整还原 write(...)」。

## 5. 常见问题

| 现象 | 原因 |
|---|---|
| 只剩最后一个工具调用 | 没用 index，后面的覆盖前面的 |
| 参数是 `undefined` | 片段里没有 `arguments` 字段时要用空串初始化 |
| 模型反复调同一个失败工具 | 错误信息没回传，模型不知道哪里错了；见第 06 个文件夹的熔断 |

## 6. 概念表

| 概念 | 一句话 |
|---|---|
| 分片聚合 | 流式下工具参数是逐片字符串，必须按调用编号拼接 |
| 交错到达 | 多个 tool_call 的片段可能穿插，不能假设顺序 |
| 可纠正错误 | 给模型的错误信息要含上下文，而不是抛异常栈 |
 

##   实际运行结果（2026-12-29 实测）

以下为本机真实执行 `cd 04-tool_call分片重组/code && node demo.ts` 的完整输出（真实 API 的回答与 usage 每次会略有变化；本机绝对路径已脱敏为 `<课程目录>`）：

````text
--- 1. 确定性测试：人工构造的 tool_call 分片 ---
[
  {
    "id": "call_1",
    "name": "write",
    "arguments": {
      "path": "src/a.ts",
      "content": "你好，世界"
    }
  },
  {
    "id": "call_2",
    "name": "read",
    "arguments": {
      "path": "README.md"
    }
  }
]

--- 2. 非法 JSON 应失败 ---
按预期失败： 工具 read 的参数不是合法 JSON。已收到片段：{"path":

--- 3. 真实 API：流式 tool_call 分片重组 ---
收到的 tool_call delta 片段数： 145
聚合后的调用： [
  {
    "id": "call_00_2YJgdSKAmWpvV5SrsTTg8738",
    "name": "write",
    "arguments": {
      "path": "notes.md",
      "content": "Agent 之所以会调用工具，是因为它本身只能生成文本，无法直接感知或改变外部世界。模型的知识停留在训练数据里，既读不到最新信息，也算不出精确结果，更无法替你发邮件、查数据库或修改文件。当任务需要真实数据、确定性计算或对外部系统的实际操作时，Agent 就必须借助工具把「说」变成「做」。工具调用本质上是一次受控的外部交互：模型先根据当前上下文判断缺什么、该用哪个工具、参数怎么填，再把结果读回来继续推理，如此循环直到任务完成。因此工具是模型能力的延伸，而不是替代品。"
    }
  }
]
usage： {
  prompt_tokens: 380,
  completion_tokens: 223,
  total_tokens: 603,
  prompt_tokens_details: { cached_tokens: 128 },
  completion_tokens_details: { reasoning_tokens: 40, safety_tokens: 0 },
  prompt_cache_hit_tokens: 128,
  prompt_cache_miss_tokens: 252
}

断言通过：完整还原 write(notes.md)，content 长度=234
````
