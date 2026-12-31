#  SSE 流式解析
 

##  SSE 和「流式解析」是什么

### 0.1 普通请求 vs 流式响应

- **普通 HTTP 请求**像点外卖：发出去，等厨房做好，整份一起送回来。代码里就是 `const res = await fetch(...)`，再 `await res.json()` 一次拿到完整结果。
- **流式响应**像面对面说话：服务端生成一点就发一点，客户端收到一点就显示一点。模型生成一个字只要几十毫秒，但一整段回答可能要十几秒；如果等全部生成完才返回，用户会一直盯着空屏幕。

所以聊天类 API 通常用流式：第一句话很快出现，后面不断追加。

### 0.2 SSE：Server-Sent Events

SSE 是一种建立在普通 HTTP 上的「服务器单向推送」格式：服务器持续往响应里写**纯文本**，客户端一行一行读。方向只有服务器 → 客户端（不像 WebSocket 可以双向）。

它的格式非常简单，只有几条规则：

```text
: ping                                          ← 以 : 开头 = 注释/心跳，忽略
event: message                                  ← 可选：事件名
data: {"choices":[{"delta":{"content":"你"}}]}   ← 数据行
data: 第二行数据                                ← data 可以有多行
                                                ← 空行 = 一个事件结束
data: [DONE]                                    ← 常见终止标记（不是 JSON）
```

| 规则 | 含义 |
|---|---|
| `字段: 值` | 一行一个字段；`data`、`event`、`id`、`retry` 是标准字段 |
| 空行 | 一个事件结束；解析器在这里把攒好的 `data` 交出去 |
| 多行 `data:` | 一个事件的数据 = 这些行用 `\n` 连接的结果 |
| `:` 开头 | 注释，常用来做心跳，客户端应忽略 |
| 没有 `event:` 行 | 事件名默认为 `message` |
| `data: [DONE]` | OpenAI / DeepSeek 风格的结束标记，不是 JSON |

上面那段原文解析后得到 2 个事件：

1. `event: message`，数据是 `{"choices":[{"delta":{"content":"你"}}]}\n第二行数据`
2. `event: message`，数据是 `[DONE]`

ChatGPT、DeepSeek 的流式接口、日志推送、进度通知，底层大多是这个格式。

### 0.3 流式解析：数据是一块一块来的

关键点：**网络不会按行、也不会按字符给你数据**。你拿到的是 `Uint8Array` 字节块（chunk），切在哪里完全随机。一个中文字符在 UTF-8 里占 3 个字节：

```text
"你" = E4 BD A0
```

如果网络刚好在 `E4` 后面切开，第一块只有半个字符。直接 `chunk.toString()` 会得到乱码 `�`，下一块再解码也救不回来。

所以「流式解析」不是一次 `JSON.parse`，而是一条流水线，每一层都带着「没处理完的尾巴」：

```text
字节流 Uint8Array
  │  TextDecoder + { stream: true }   ← 半个中文字符先存着，等下一块
  ▼
文本 string
  │  行缓冲：只有遇到 \n 才处理一行   ← 半行先存着
  ▼
行 string
  │  空行分组 + data 行累积           ← 一个事件可能跨多块
  ▼
事件 SSEEvent { event, data }
  │  JSON.parse（[DONE] 除外）
  ▼
JSON 对象
```

三个「缓冲」其实是一件事：**数据不完整时先别急着处理，等下一块**。

### 0.4 为什么不能 split('\n\n') 一次搞定

因为每一块都可能是半截的：半个汉字、半行 `data:`、半个事件。只有收完最后一块，才能确定一行 / 一个事件完整。`demo.ts` 就是故意把整段 SSE 按 1/2/3/5/7/11 字节乱切，逼解析器处理所有这些情况。

读 `demo.ts` 时按这个顺序看：

1. `payload`：一段完整的 SSE 原文（心跳 + 4 个 data 事件 + `[DONE]`）；
2. `Buffer.from(payload, 'utf8')`：把文本变成字节；
3. `cuts`：每次喂几个字节，故意不按边界切；
4. `parser.push(...)` / `parser.finish()`：把碎片喂进解析器；
5. 最后的断言：拼出的文本必须等于「你好，世界结束」。

## 1. 故事场景

第 01 个文件夹里中文偶尔乱码、JSON 偶尔解析失败。学生以为模型坏了。其实问题在客户端：**网络分块不按字符边界切**，一个中文字符的三字节可能被切成两片。

## 2. 预期结果

`demo.ts` 先用 1/2/3/5/7/11 字节乱切的人工 SSE 验证 UTF-8 跨块与 `[DONE]`；再用同一个 `SSEParser` 解析真实 DeepSeek 流，统计 delta 事件数、拼接全文并断言收到 `[DONE]`。

## 3. 实现步骤

带着第 0 节的流水线看这几条规则：

1. `new TextDecoder()` 必须带 `{ stream: true }` 调 `decode()`，否则跨 chunk 的多字节字符会丢。
2. **行缓冲**：只有遇到 `\n` 才处理一行；半行留在 `text` 里等下一块。
3. `\r\n` 兼容：行尾去掉 `\r`。
4. 空行表示一个事件结束，`data:` 行可多行，用 `\n` 连接。
5. `data: [DONE]` 是终止符；`: ping` 是心跳注释，忽略。

对照 `sse.ts`：`push()` 负责「字节 → 文本 → 行 → 事件」，`finish()` 处理最后残留，`flush()` 在空行处交出攒好的事件。

## 4. 验证

```bash
node demo.ts
```
 

## 5. 常见问题

| 现象 | 原因 |
|---|---|
| 中文变问号 | `TextDecoder` 没开 `stream: true` |
| JSON 解析报半截 | 按 `\n\n` 切块但没处理不完整块；本实现改为按行缓冲 |
| 事件丢最后一个 | `finish()` 没 flush 残留缓冲 |
| `: ping` 导致 JSON.parse 失败 | 没跳过注释行 |

## 6. 概念表

| 概念 | 一句话 |
|---|---|
| SSE | 服务器单向推送文本事件，`data: ...` + 空行 = 一个事件 |
| 流式解析 | 边收边解析；未完成的部分放缓冲，等下一块 |
| chunk | 网络交给你的一块字节，边界任意，可能切开汉字或一行 |
| UTF-8 跨块切断 | 一个字符的多个字节被拆进不同 chunk，需流式解码器 |
| `TextDecoder` `{stream:true}` | 解码时保留半个字符，下一块继续拼 |
| 行缓冲 | 未收到换行的数据先存着，不急着解析 |
| 事件缓冲 | `data:` 行可能跨多块，空行时才算一个事件完整 |
 

##  实际运行结果（2026-12-29 实测）

以下为本机真实执行的完整输出（真实 API 的回答与 usage 每次会略有变化；本机绝对路径已脱敏为 `<课程目录>`）：

````text
--- 1. 确定性测试：把整段 SSE 按 1/2/3/5/7/11 字节乱切 ---
message {"choices":[{"delta":{"content":"你"}}]}
message {"choices":[{"delta":{"content":"好，世界"}}]}
message {"choices":[{"delta":{"content":"结束"}}]}
message [DONE]
拼接文本： 你好，世界结束
断言通过（测试夹具）：UTF-8 被切碎仍正确还原

--- 2. 真实 API：直接用 SSEParser 解析 DeepSeek 返回的字节流 ---
真实 usage： {"prompt_tokens":46,"completion_tokens":68,"total_tokens":114,"prompt_tokens_details":{"cached_tokens":0},"completion_tokens_details":{"reasoning_tokens":45,"safety_tokens":0},"prompt_cache_hit_tokens":0,"prompt_cache_miss_tokens":46}
真实 delta 事件数： 22
真实回答： SSE（Server-Sent Events）是一种基于 HTTP 的服务器向客户端单向实时推送事件的技术。
断言通过（真实 API）：SSEParser 正确处理真实字节流
````
