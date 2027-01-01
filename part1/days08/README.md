# Agent 管家：状态管理与事件订阅
 
## 事件流与状态管理

### 0.1 为什么不能到处 console.log

Agent 跑起来后，同一件事有很多人关心：终端 UI 要显示、评测要记录、扩展要拦截。如果在循环里直接 `console.log`，信息只有一份，而且格式被写死。

事件流把它变成「广播」：

```text
Agent 循环 ──emit('tool_result', …)──► 订阅者 A（UI）
                                   ├─► 订阅者 B（评测）
                                   └─► 订阅者 C（日志 / 扩展）
```

循环只负责「发生什么就广播什么」，不关心谁在听、听了做什么。这叫发布 / 订阅（pub/sub）。

### 0.2 订阅要能取消

```ts
const off = agent.on('message_update', (e) => { … });
off(); // 不再接收
```

`on()` 返回一个取消函数，而不是让学生自己记住数组下标去删。UI 组件卸载、评测跑完，都要取消订阅，否则会内存泄漏、重复处理。

### 0.3 状态放哪里

`turn`、`messages`、`aborted` 这些状态集中在 `Agent` 对象里，而不是散落在循环的局部变量中。好处：任何时候都能查询「现在到第几轮了」，UI 和评测看到的是同一份真相。

### 0.4 中断

`abort()` 先设置 `state.aborted`；循环在每个检查点发现后，用 `AbortController` 打断正在进行的请求并退出。两件事都要做：只打断 signal，工具可能还在跑；只设状态，正在等的请求不会停。

## 1. 故事场景

学生想把工具输出直接 `console.log` 在循环里。很快发现：UI 要显示、评测要记录、扩展要拦截——三处都要这份信息。

## 2. 预期结果

`demo.ts` 先用 faux 打印完整事件序列并验证取消订阅后不再收到 `message_update`、abort 后立即停止；再用真实 DeepSeek Agent 读取 `package.json`，断言事件序列包含 `tool_execution_start`、`tool_result`、`agent_end` 且回答体现 `module`。

## 3. 实现步骤

1. `Agent` 类持有 `state`（turn、messages、aborted、usage）与事件订阅表。
2. `on(name, fn)` 返回**取消订阅函数**，这是干净的生命周期管理。
3. 事件：`agent_start / turn_start / message_start / message_update / message_end / tool_execution_start / tool_result / tool_execution_end / turn_end / agent_end`。
4. 工具注册表带 `parameters` JSON Schema，工具结果以 `role: tool` 回填，异常转成可纠正的错误字符串。
5. `abort()` 通过 AbortController 下传，同时检查 `state.aborted`；UI 和评测都只订阅事件，不碰循环内部。

## 4. 验证

```bash
node demo.ts
```

预期：faux 事件序列（含 `message_start`、`message_end`、`tool_execution_end`）；取消订阅后 `message_update` 次数为 0；中断返回「第一段 | turn 数: 1」；真实部分打印回复、事件序列、usage 与「断言通过：事件流与真实 Agent 状态同步」。

## 5. 常见问题

| 现象 | 原因 |
|---|---|
| 事件顺序乱 | 在事件里直接 await 长任务；事件处理应短平快 |
| 取消订阅无效 | 闭包捕获了旧数组；要用 filter 生成新数组 |
| 中断后仍执行工具 | 只检查了 signal，没检查自己的 state |

## 6. 概念表

| 概念 | 一句话 |
|---|---|
| 事件流 | 把「发生了什么」广播出去，UI/评测各自订阅 |
| 可取消订阅 | `on()` 返回函数，用于解绑，避免内存泄漏 |
| 状态集中 | turn 与消息放在 Agent 里，不散落在循环变量中 |
 

## 实际运行结果（2026-12-29 实测）

以下为本机真实执行的完整输出（真实 API 的回答与 usage 每次会略有变化；本机绝对路径已脱敏为 `<课程目录>`）：

````text
--- 1. faux：完整事件序列 ---
回复： 看完了。
agent_start: {"userText":"读一下 a.ts"}
turn_start: {"turn":1}
message_start: {"turn":1}
message_update: {"text":"我先看看"}
message_end: {"message":{"role":"assistant","content":"我先看看","tool_calls":[{"id":"c
tool_execution_start: {"name":"read","args":{"path":"a.ts"}}
tool_result: {"name":"read","result":"模拟执行 read(a.ts)","isError":false}
tool_execution_end: {"name":"read","result":"模拟执行 read(a.ts)","isError":false}
turn_end: {"turn":1}
turn_start: {"turn":2}
message_start: {"turn":2}
message_update: {"text":"看完了。"}
message_end: {"message":{"role":"assistant","content":"看完了。"}}
turn_end: {"turn":2}
agent_end: {"turns":2,"usage":{"input":0,"output":0,"totalTokens":0}}

--- 2. faux：取消订阅后不再收到事件 ---
message_update 次数： 0

--- 3. faux：中断 ---
中途 abort 后 run 返回： 第一段 | turn 数: 1

--- 4. 真实 API：订阅事件跑一次读文件任务 ---
真实回复： package.json 里只写了 `{"type": "module"}`，也就是把该项目的模块系统指定为 ES Module。
事件序列： agent_start → turn_start → message_start → message_end → tool_execution_start → tool_result → tool_execution_end → turn_end → turn_start → message_start → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_update → message_end → turn_end → agent_end
真实 usage： { input: 706, output: 65, totalTokens: 771 }

断言通过：事件流与真实 Agent 状态同步
````
