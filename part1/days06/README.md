#  万能遥控器：Provider 模式

 
##  什么是 Provider 模式

### 0.1 一个插座，多种电器

不同厂商的模型 API 长得不一样：请求字段、流式事件、错误码都不同。如果 Agent 主循环里到处写 `if (deepseek) ... else if (openai) ...`，每加一个厂商就要改主循环。

Provider 模式就是**定义一个统一插座**：

```ts
interface Provider {
  stream(req: Request, signal: AbortSignal): AsyncIterable<ProviderEvent>;
}
```

上层只认 `Provider` 和 `ProviderEvent`，不关心背后是谁。换厂商 = 换一个实现，主循环零改动。

### 0.2 AsyncIterable 是什么

普通数组可以 `for (const x of arr)`；`AsyncIterable` 是「异步版的数组」，用 `for await (const ev of provider.stream(...))` 逐个消费。数据没到齐也没关系，来一个处理一个，正好匹配流式响应。

### 0.3 为什么要一个「假模型」

调试时每改一行都调用真模型：慢、花钱，而且同一个输入也可能给出不同输出（不稳定）。faux provider 按脚本返回固定事件：

```ts
const faux = new FauxProvider([
  [{ type: 'text', text: '你好' }, { type: 'done' }],
]);
```

好处：不花钱、结果可复现、能精确构造边界情况（空回复、工具调用、报错）。后面做自动评测时，它是最重要的地基。

### 0.4 抽象有没有漏

如果上层出现 `if (provider === 'deepseek')`，说明厂商细节漏出来了，叫**抽象泄漏**。修法是把差异封回 provider 内部，而不是在上层打补丁。

## 1. 故事场景

学生不想因为换模型而改 Agent 代码。更现实的是：调试时不可能每改一行都花钱调真模型。需要一个「假模型」按脚本返回。

## 2. 预期结果

`demo.ts` 用同一个 `collect()` 消费 faux 与真实 DeepSeek provider：faux 打印固定的 text/tool_call/done；真实 provider 向模型请求 `read(README.md)`，打印事件类型序列、tool_call 与 usage，并断言两种 Provider 产出同一种事件接口。

## 3. 实现步骤

1. `provider.ts` 定义 `Provider` 接口：`stream(req, signal)` 返回 `AsyncIterable<ProviderEvent>`。
2. **接口面向事件，不面向一次性返回**——否则流式与工具调用没法统一。
 

## 4. 验证

```bash
 node demo.ts
```

 

## 5. 常见问题

| 现象 | 原因 |
|---|---|
| 上层出现 `if (provider === 'deepseek')` | 抽象泄漏；厂商怪癖应封在 provider 内 |
| faux 的脚本被消费一次后没了 | `shift()` 是有状态的；重新 new 一个实例即可复位 |
| 换模型要改代码 | 模型名没走环境变量；回到第 01 文件夹重做 |
| `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX: parameter property` | Node 的类型剥离**不支持 `constructor(private x: T)`**。要显式声明字段再在构造函数里赋值 |

## 6. 概念表

| 概念 | 一句话 |
|---|---|
| Provider | 把厂商差异封在一个接口后面，上层只认事件 |
| faux provider | 按脚本返回固定事件的假实现，用于确定性测试 |
| 抽象泄漏 | 本该封在底层的细节跑到上层去了 |
 

 
##  实际运行结果（2026-12-29 实测）

以下为本机真实执行的完整输出（真实 API 的回答与 usage 每次会略有变化；本机绝对路径已脱敏为 `<课程目录>`）：

````text
--- faux provider ---
[
  {
    "type": "text",
    "text": "我来读一下文件"
  },
  {
    "type": "tool_call",
    "id": "c1",
    "name": "read",
    "arguments": {
      "path": "README.md"
    }
  },
  {
    "type": "done"
  }
]

--- deepseek provider（同一套 collect 消费逻辑） ---
tool_call → done
tool_call： {"type":"tool_call","id":"call_00_tR2kMkB2gb4yBGvW6VFJ9230","name":"read","arguments":{"path":"README.md"}}
usage： {"prompt_tokens":319,"completion_tokens":55}
断言通过：DeepSeekProvider 与 FauxProvider 产出同一种事件接口
````
