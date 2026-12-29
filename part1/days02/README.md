# 01 · 接通 AI 的第一句话

 

## 0. 先解释：调用大模型到底在做什么

### 0.1 模型不在你电脑里

它在服务商的服务器上。你的代码发一个 HTTP 请求过去，收到 JSON 回来。最小请求（OpenAI 兼容格式）长这样：

```json
POST https://api.deepseek.com/chat/completions
Authorization: Bearer <你的 Key>
Content-Type: application/json

{
  "model": "deepseek-chat",
  "messages": [
    { "role": "system", "content": "你是一个简洁的助手" },
    { "role": "user", "content": "用一句话解释什么是 Agent" }
  ]
}
```

- `messages` 是完整对话历史；模型本身不记事，每次都要重新发。
- `role` 是消息的角色：`system`（规矩）、`user`（用户）、`assistant`（模型的回答）。
- `Authorization` 里的 Key 是通行证，**等于密码**：不要写进代码，也不要提交到 git。

### 0.2 普通返回 vs 流式返回

- 不开流式：模型生成完，一次性返回整段 JSON。
- `stream: true`：服务器用 SSE 一段一段推，每段带一个 `delta`（增量）。

`delta.content` 是「比上次多出来的几个字」，不是完整回复。所以客户端要 `text += delta.content`，不能覆盖。 

### 0.3 「OpenAI 兼容」是什么意思

很多厂商都实现同一套 `/chat/completions` 格式。换厂商通常只改三样：base URL、API Key、模型名。这也是模型名要放环境变量、不能硬编码的原因。

### 0.4 错误先分类

| 状态码 | 含义 | 处理 |
|---|---|---|
| 401 | 没认证 | 检查 Key 是否完整、有没有多余空格 |
| 429 | 限流 / 余额不足 | 等一会或查余额 |
| 5xx | 服务端错误 | 重试；通常不是你的代码问题 |
| 网络错误 | 请求没发出去 | 检查网络 / 代理 |

## 1. 故事场景

环境打好了。学生打开终端，输入一句话，三秒后屏幕上出现模型的回复。这一刻才算「电话线接通」。

## 2. 预期结果

`node demo.ts` 会自动读取项目根目录 `.env`，真实流式打印一句中文解释，并打印 `finish_reason`、`usage` 与「断言通过：真实 API 流式调用成功」。没有 Key 时明确报错并以非 0 退出，不再静默跳过。

## 3. 实现步骤

1. `client.ts` 用 `fetch` POST 到 `https://api.deepseek.com/chat/completions`，OpenAI 兼容格式。
2. **模型名从 `DEEPSEEK_MODEL` 读，Key 从 `DEEPSEEK_API_KEY` 读**。 
3. `stream: true`，边读边把 `choices[0].delta.content` 打到屏幕。
4. 错误分四类：401（Key）、429（限流/余额）、5xx（服务端）、网络断开，给不同提示。
 

## 4. 验证

```bash
node demo.ts
```

预期：逐字打印 SSE 的真实回答，最后看到 `usage: prompt=... completion=... total=...` 与「断言通过：真实 API 流式调用成功」。

## 5. 常见问题

| 现象 | 处理 |
|---|---|
| 报 `未设置 DEEPSEEK_MODEL` | 项目根目录 `.env` 缺少该变量；本课代码会自动向上查找 `.env`，也可临时 `export` 或用 `node --env-file=../../.env demo.ts` |
| 401 | Key 错或复制时带了空格 |
| 空回复 | 模型名已弃用，去官方 pricing 页查当前名字 |
| 中文乱码 | 本文件夹简化版没处理跨 chunk 的 UTF-8，第 03 文件夹解决 |

## 6. 概念表

| 概念 | 一句话 |
|---|---|
| OpenAI 兼容 | 同一套 `/chat/completions` 请求格式，换 base url 和模型名就能换厂商 |
| `stream: true` | 服务端用 SSE 分块推文本，用户看到逐字输出 |
| `delta` | 每次推送的增量片段，不是完整回复 |

 
