#  Message / Tool / Context

 

##  消息、工具调用与 JSON Schema

### 0.1 一次对话就是一条消息数组

模型没有记忆。每一轮你都要把整段历史再发一次：

```json
[
  { "role": "system", "content": "你是一个编程助手" },
  { "role": "user", "content": "读一下 README.md" },
  { "role": "assistant", "content": null,
    "tool_calls": [{ "id": "call_1", "type": "function",
      "function": { "name": "read", "arguments": "{\"path\":\"README.md\"}" } }] },
  { "role": "tool", "tool_call_id": "call_1", "content": "…文件内容…" }
]
```

四种基础角色：

| role | 谁说的 | 用途 |
|---|---|---|
| `system` | 开发者 | 规则、人设、工具说明 |
| `user` | 用户 | 需求 |
| `assistant` | 模型 | 回答，或请求调用工具 |
| `tool` | 你的代码 | 工具执行结果，回填给模型 |

### 0.2 工具调用是「模型说，你来做」

模型自己不能读文件、跑命令。它只会返回一个 `tool_calls` 请求，说「我想调用 read，参数是 …」。真正执行的是**你的代码**。执行完，你必须用一条 `role: 'tool'` 的消息把结果送回去，并带上同一个 `tool_call_id`。配不上对，下一轮 API 就会报 400。

### 0.3 JSON Schema 是给模型看的说明书

你用 JSON 描述工具参数长什么样：

```json
{ "type": "object",
  "properties": { "path": { "type": "string", "description": "相对项目根的路径" } },
  "required": ["path"] }
```

模型据此生成参数。字段的 `description` 越具体，模型越不容易传错。

### 0.4 内部消息 ≠ 模型消息

Agent 内部会有 UI 专用消息、摘要、空消息；发给模型前要过滤和转换。这一步就是 `convertToLlm`：**内部格式服务于程序，LLM 格式服务于模型**，两者不要混。

## 1. 故事场景

模型答应「读 README」，但学生发现：它返回的 tool_call 和工具执行结果该用什么格式塞回去？如果随手拼字符串，下一轮模型就会报 400。

## 2. 预期结果

`demo.ts` 打印合法的 JSON Schema，并用真实 API 跑完 `user → assistant(tool_calls) → tool → assistant(最终回答)`：第一轮模型请求 `read(package.json)`，本地执行后回填 `role: tool` 消息，第二轮模型正确说出 `type` 字段为 `"module"`；最后展示过滤空 tool 消息后数量从 4 变 3。

## 3. 实现步骤

1. `types.ts`：`Message` 用**可辨识联合**——`role` 是判别字段；`assistant` 要有 `tool_calls` 变体，`tool` 消息必须带 `tool_call_id`。
2. `schema.ts`：手写最小 typebox。看清一件事：typebox 不做运行逻辑，只把 TS 风格的描述**变成 JSON Schema** 交给模型。
3. `convertToLlm`：过滤掉 UI 专用或空的消息。Pi 里对应同名步骤，是「AgentMessage 与 LLM 消息不是一回事」的关键。

## 4. 验证

```bash
node demo.ts
```

预期：看到真实的 `call_...` tool_call id、`执行 read(package.json) -> {"type": "module"}`、最终回答包含 `module`，以及「断言通过：消息角色、工具 schema、真实 tool_call 与 tool 回填全链路成功」。

## 5. 常见问题

| 现象 | 原因 |
|---|---|
| API 报 400，`tool_call_id` 相关 | assistant 的 tool_call 与 tool 结果没配对 |
| 模型不按 schema 返回 | description 写得太含糊；把参数的边界写进 description |
| 消息类型写不全 | `content` 在带 tool_calls 的 assistant 消息里可以是 `null` |

## 6. 概念表

| 概念 | 一句话 |
|---|---|
| 可辨识联合 | 用一个字段区分联合的分支，编译期能自动收窄类型 |
| JSON Schema | 描述工具参数的契约，模型据此生成参数 |
| `convertToLlm` | 把内部消息转成模型能接受的消息，过滤 UI 专用内容 |
 

##  实际运行结果（2026-12-29 实测）

以下为本机真实执行的完整输出（真实 API 的回答与 usage 每次会略有变化；本机绝对路径已脱敏为 `<课程目录>`）：

````text
--- 1. 工具 schema（给模型看的说明书） ---
{
  "name": "read",
  "description": "读取项目内的文本文件，返回文件内容",
  "parameters": {
    "type": "object",
    "properties": {
      "path": {
        "type": "string",
        "description": "相对于项目根目录的文件路径，例如 package.json"
      }
    },
    "required": [
      "path"
    ]
  }
}

--- 2. 真实调用：第一轮模型请求工具 ---
assistant 文本: ""
assistant tool_calls: [
  {
    "id": "call_00_ET_bAmnSzo1ETPRPklGqL767493",
    "name": "read",
    "arguments": {
      "path": "package.json"
    }
  }
]
finishReason: tool_calls usage: { input: 346, output: 38, totalTokens: 384 }

--- 3. 本地执行工具，并把结果作为 role=tool 消息回填 ---
执行 read(package.json) -> {"type": "module"}

--- 4. 第二轮真实调用：带 tool 结果让模型回答 ---
最终回答: `package.json` 里 `type` 字段的值是 `"module"`。
usage: { input: 402, output: 39, totalTokens: 441 }

--- 5. convertToLlm：过滤空 tool 消息 ---
过滤前 4 条，过滤后 3 条

断言通过：消息角色、工具 schema、真实 tool_call 与 tool 回填全链路成功
````
