# 00 · TypeScript 与 Node 22 基础

 

## 1. 先认识两个名字

### Node.js 是什么

- JavaScript（JS）原本只在浏览器里跑。**Node.js 是一个运行时**，让 JS 也能在终端、服务器上跑。
- 装了 Node，你就有 `node` 命令：`node 文件.js` 就是「用 Node 执行这个文件」。
- Node 自带很多**内置模块**：`node:fs`（文件）、`node:path`（路径）、`node:child_process`（子进程），以及全局的 `fetch`（网络请求）。这些都不需要 `npm install`。

### TypeScript 是什么

- TypeScript（TS）= JavaScript（JS）+ **类型标注**。
- 类型标注是给人和编辑器看的：`const n: number = 1` 表示 `n` 只能是数字。
- **关键**：类型检查发生在写代码时（编辑器）或编译时（`tsc`）。真正运行时，Node 会把类型标注「擦掉」。

Node 22.19 起自带**类型剥离**（type stripping），所以可以直接：

```bash
node 01-hello.ts
```

不需要先编译，也不需要 `npm install`。

 
### 对照表

| 名字 | 是什么 | 本课用不用 |
|---|---|---|
| `.ts` 文件 | 带类型标注的源码 | 用 |
| `package.json` 的 `"type": "module"` | 启用 ESM 的 `import` / `export` | 用（已提供） |
| `tsconfig.json` | 给 TypeScript 编译器的配置 | 不用（没有构建步骤） |
| `npm install` | 安装第三方依赖 | 不用 |
| 类型剥离 | Node 运行时删掉类型标注 | 用（Node 自动做） |

## 2. 环境检查

```bash
node --version    # 需要 >= 22.19
```

- 低于 22.19：先升级 Node。
- 编辑器建议 VS Code。

## 3. 怎么学：读、跑、改、问

每个文件按同一个循环走，不要一次读完所有代码：

1. **先跑**：不改代码，`cd code && node 0X-xxx.ts`。
2. **对结果**：和本文的「预期输出」对照。不一样时先别改代码，去第 9 节「常见报错」看看。
3. **再读**：从文件顶部注释读起，再看 `--- 小节 ---`。先看 `import`，它告诉你这个文件依赖谁。
4. **改一改**：做文件末尾的「改一改」，每次只改一处，再跑一次。
5. **故意改坏**：把类型改错、把 `?.` 删掉，观察「红色波浪线」和「运行时异常」的区别。
6. **自测**：能回答第 7 节的 10 个问题，再进入下一个文件。

### 三种反馈，别混在一起

| 你看到的现象 | 来自哪里 | 说明 |
|---|---|---|
| 终端打印的结果 | `node` 运行时 | 代码真的执行了 |
| VS Code 红色波浪线 | TypeScript 语言服务 | 类型错误；Node 运行时可能照跑 |
| 运行时抛异常（堆栈） | `node` 运行时 | 执行时出错，按堆栈第一行找原因 |

### 怎么运行

```bash
cd 00-TypeScript与Node基础/code
node 01-hello.ts
node 02-values.ts
# …依次类推
```

- 在 `code/` 里运行最省心：`import` 的相对路径和 `sandbox/` 的写入位置都以文件位置为准。
- `06-export.ts` 不直接运行，它由 `06-import.ts` 导入。
- `11-node-env.ts` 可带环境变量：`MY_NAME=小龙 node 11-node-env.ts`。
- 想一次跑完所有语法示例（可选）：

  ```bash
  for f in 0*.ts; do echo "== $f"; node "$f"; done
  ```

### 实验结果是什么

「实验结果」就是终端输出。每个文件都以若干 `console.log` 结尾，本文第 5 节为每个文件给出了**预期输出**。一句话版：

| 文件 | 应该看到 |
|---|---|
| `01`–`06` | 问候语、`typeof` 结果、分类结果、对象打印、异步回答、模块导入成功 |
| `07`–`09` | 类型收窄后的值、消息渲染、联合分支与守卫的布尔结果 |
| `10` | 路径、写入后读回的两行、两个 `inside` 判断 |
| `11` | 环境变量（默认「匿名」） |
| `12` | Node 版本、`fetch` 状态码（无网络则跳过） |
| `demo.ts` | 四段演示 + 「第 1 周练习完成。」 |

输出与本文不一致时：

- 路径、Node 版本不同是正常的（本文用 `…` 或示例值）；
- 其他差异，多半是你改过代码或 `sandbox/` 里的文件；把代码改回原样再跑。

## 4. 学习路线

| # | 文件 | 学什么 |
|---|---|---|
| 1 | `01-hello.ts` | 跑起第一个 TS 文件、`console.log`、模板字符串 |
| 2 | `02-values.ts` | `const` / `let`、原始类型、`typeof` |
| 3 | `03-control.ts` | `if`、`for...of`、函数、箭头函数、默认参数 |
| 4 | `04-objects.ts` | 对象、数组、解构、展开、`?.`、`??` |
| 5 | `05-async.ts` | `Promise`、`async` / `await`、`try` / `catch` |
| 6 | `06-export.ts` / `06-import.ts` | ESM 模块、扩展名约定 |
| 7 | `07-typing.ts` | 推断、注解、`any` vs `unknown`、`as` |
| 8 | `08-interface.ts` | `interface`、`type`、字面量联合、可选字段 |
| 9 | `09-guard.ts` | 可辨识联合、类型守卫、泛型 |
| 10 | `10-node-fs.ts` | `fs/promises`、`path`、`import.meta.url`、路径边界 |
| 11 | `11-node-env.ts` | `process.env`、`--env-file` |
| 12 | `12-node-extra.ts` | `child_process`、`fetch`（选做） |
| 综合 | `types.ts` / `files.ts` / `demo.ts` | 把上面的知识串起来 |

每个文件都能单独运行，例如 `node 04-objects.ts`。

**4 学时节奏建议**：

| 学时 | 内容 |
|---|---|
| 第 1 学时 | 环境 + `01` + `02` |
| 第 2 学时 | `03` + `04` |
| 第 3 学时 | `05` + `06` |
| 第 4 学时 | `07` + `08` + `09` |
| 课后 | `10`–`12` + 综合练习 |

如果完全没写过代码，建议放慢到 8 学时，先把 `02`–`05` 练熟。

## 5. 分节讲解

### 5.1 语法入门（01–06）

#### 01-hello.ts：让代码跑起来

```bash
node 01-hello.ts
```

预期输出：

```text
你好，Node + TypeScript！
早上好，小龙。现在是 9 点。
本学期课程：终端编程 Agent
```

要点：

- `console.log(...)`：把值打印到终端。
- 反引号 + `${}`：模板字符串，`${hour}` 会被替换成变量的值。
- `const course: string`：`: string` 是类型注解，运行时会被擦掉。

动手：把 `name` 换成你的名字，把 `hour` 改成 21，再跑一次。

#### 02-values.ts：变量与值

```bash
node 02-values.ts
```

预期输出：

```text
string number boolean
object undefined
共 4 条消息
11
2
```

要点：

- `const` 不能重新赋值，`let` 可以。默认先用 `const`，需要改再用 `let`。
- 五种常见原始值：`string`、`number`、`boolean`、`null`、`undefined`。
- `typeof null` 是 `'object'`，这是 JS 的历史遗留，不是你的错。
- `'1' + 1` 得到 `'11'`（字符串拼接），`1 + 1` 得到 `2`（数字相加）。加号的含义取决于两边类型。

#### 03-control.ts：条件、循环、函数

```bash
node 03-control.ts
```

预期输出：

```text
user -> 用户
assistant -> 助手
tool -> 其他
你好，小龙同学
你好，小龙老师
```

要点：

- `if / else if / else` 从上往下判断，命中就返回。
- `for (const x of 数组)`：依次取出每个元素。
- 函数参数 `role: string` 和返回值 `: string` 都可以写类型。
- 箭头函数 `const greet = (name: string) => ...`；`suffix = '同学'` 是默认参数。

#### 04-objects.ts：对象、数组、解构

```bash
node 04-objects.ts
```

预期输出：

```text
user 你好
{ role: 'assistant', content: '你好，我是助手', meta: { tokens: 5 } }
10 [ 20, 30, 40 ]
（未设置昵称）
```

要点：

- 对象是「键: 值」的集合；数组用 `[ ]`。
- 解构 `const { role, content } = message`：把字段取成变量。
- 展开 `{ ...message, role: 'assistant' }`：复制旧对象，再覆盖指定字段（后面写 Agent 消息时天天用）。
- `profile.nickname?.toUpperCase()`：`?.` 左边是 `undefined` 时不再往下取，直接得到 `undefined`。
- `?? '默认值'`：左边是 `null` / `undefined` 时才用默认值。

#### 05-async.ts：异步

```bash
node 05-async.ts
```

预期输出（会先停约 0.1 秒）：

```text
发送中…
回答：什么是 Agent？
捕获到错误： prompt 不能为空
```

要点：

- 耗时操作（读写文件、请求模型）返回 `Promise`，表示「以后才有结果」。
- `await` 等 Promise 完成并拿到结果；只能在 `async` 函数里或模块顶层用。
- 出错用 `try / catch` 接住；`e instanceof Error` 判断它是不是标准错误对象。
- `wait(ms)` 用 `setTimeout` 模拟网络耗时，没有引入任何第三方库。

#### 06-export.ts / 06-import.ts：模块

只运行导入方：

```bash
node 06-import.ts
```

预期输出：

```text
模型： deepseek-chat
1 + 2 = 3
```

要点：

- `06-export.ts` 用 `export` 交出常量、函数、类型；`06-import.ts` 用 `import` 取用。
- `import type { Point }` 只导入类型，运行时完全消失。
- 两个约定（后面每个文件夹都一样）：
  1. `code/package.json` 里必须有 `{"type":"module"}`，才能用 `import / export`；
  2. 导入本地文件**必须写扩展名**：`'./06-export.ts'`，不能写 `'./06-export'`。

### 5.2 类型入门（07–09）

#### 07-typing.ts：推断、注解、any、unknown、as

```bash
node 07-typing.ts
```

预期输出：

```text
42 42
HELLO
HELLO
user
```

要点：

- **推断**：`let inferred = 42` 自动是 `number`，多数时候不用手写注解。
- **注解**：`const annotated: number = 42`，在需要明确约束时写。
- **`any`**：关闭类型检查，什么都能做，也什么错都发现不了。尽量别用。
- **`unknown`**：安全的「未知」。必须先 `typeof` / 类型守卫检查，缩小范围后才能用。
- **`as`**：类型断言，只是告诉编辑器「相信我」，没有任何运行时检查。断言错了，运行时照样出错。
- 记住：`node` 只擦类型，上面这些错误都只在编辑器里显示。

动手：

1. 把 `dangerous` 改成 `unknown`，编辑器会在 `toUpperCase()` 处报错，试着用 `typeof` 修复。
2. 把 `JSON.parse(...)` 后面的 `as` 去掉，看 `parsed.role` 的类型变成什么。

#### 08-interface.ts：interface、type、联合

```bash
node 08-interface.ts
```

预期输出：

```text
[user] 你好
[小助] 你好，我是助手
```

要点：

- `interface Message { ... }` 描述对象的结构。
- `role: 'system' | 'user' | 'assistant'` 是**字面量联合**：只能是这几个字符串之一。
- `name?: string` 表示可选字段，可以没有。
- `type MessageList = Message[]` 给数组类型起个别名。
- `list.map(render)`：把每个元素交给 `render`，得到一个新数组；`.join('\n')` 再拼成多行文本。

#### 09-guard.ts：可辨识联合、类型守卫、泛型

```bash
node 09-guard.ts
```

预期输出：

```text
成功：42
失败：文件不存在
true
false
1
undefined
```

要点：

- **可辨识联合**：用共同字段 `ok` 区分分支。`if (r.ok)` 之后，TypeScript 知道 `r` 一定有 `data`，另一个分支一定有 `error`。
- **类型守卫**：`function isMessage(x: unknown): x is Message`。它先做运行时检查，再用 `x is Message` 告诉编辑器检查通过后的类型。处理 `unknown`（比如 `JSON.parse` 的结果）的标准手法。
- **泛型**：`function first<T>(items: T[]): T | undefined`。`T` 是类型参数，传 `number[]` 就得到 `number`，传 `string[]` 就得到 `string`。

### 5.3 Node 内置模块（10–12）

#### 10-node-fs.ts：文件与路径

```bash
node 10-node-fs.ts
```

预期输出（路径因机器而异）：

```text
本文件所在目录： /…/00-TypeScript与Node基础/code
当前工作目录：   /…/00-TypeScript与Node基础/code
读到的内容：
第一行
第二行

inside(sandbox/nested/note.txt): true
inside(../package.json):        false
前缀陷阱： true
```

要点：

- `node:fs/promises` 提供异步文件操作：`readFile`、`writeFile`、`mkdir`。
- `node:path` 提供路径工具：`resolve` 拼绝对路径、`dirname` 取所在目录、`sep` 是分隔符。
- `import.meta.url` + `fileURLToPath` 拿到**当前文件**的位置，和「从哪里运行命令」无关。`process.cwd()` 才是运行命令时的目录，两者不一定相同。
- **路径边界**：先 `resolve`，再判断 `t === r || t.startsWith(r + sep)`。
  不能直接 `t.startsWith(r)`：若 root 是 `/home/a`，`/home/ab/x` 也会匹配，被误放行。
- 本文件只写 `sandbox/` 下面，不会碰你的其他文件。

#### 11-node-env.ts：环境变量

```bash
node 11-node-env.ts
```

预期输出：

```text
你好，匿名
NODE_ENV = （未设置）
没有 DEEPSEEK_API_KEY，后面的真实调用会自动跳过
```

也可以传入变量：

```bash
MY_NAME=小龙 node 11-node-env.ts
```

或从 `.env` 读取（先把根目录的 `.env.example` 复制为 `.env`）：

```bash
node --env-file=../.env 11-node-env.ts
```

要点：

- `process.env.名字` 读取环境变量，没有就是 `undefined`，所以常用 `?? '默认值'`。
- 配置（模型名、Key）不放代码里，放环境变量或 `.env`。
- **绝不要把 Key 打印到日志里**。本文件只判断「有没有」。

#### 12-node-extra.ts：子进程与网络（选做）

```bash
node 12-node-extra.ts
```

预期输出（版本与本机网络相关，下面是示例）：

```text
node 版本： v22.19.0
fetch 状态码： 200
```

没有网络时会显示「（没有网络或超时，跳过 fetch 演示）」。

要点：

- `execFile('node', ['--version'])` 不经过 shell，参数是数组，天然避开拼接注入。后面做 `bash` 工具时会再遇到。
- `fetch` 是 Node 内置的网络请求函数，返回 `Promise<Response>`。
- `AbortSignal.timeout(3000)` 让请求最多等 3 秒。

## 6. 综合练习：types.ts / files.ts / demo.ts

前面的小文件讲过了概念，这三个文件把它们串起来：

| 综合练习里的代码 | 对应前面哪节 |
|---|---|
| `Message`、`ToolResult`、`isMessage`、`first<T>` | `07-typing.ts` – `09-guard.ts` |
| `files.ts` 的 `readFile` / `writeFile` / `resolve` / `sep` | `10-node-fs.ts` |
| `demo.ts` 的 `import.meta.url` 定位 | `10-node-fs.ts` |
| `await` 顶层用法 | `05-async.ts` |
| `import ... from './types.ts'` | `06-import.ts` |

建议顺序：

1. 先读 `types.ts`，把 `role` 的联合里加一个 `'tool'`，看编辑器有什么反应。
2. 再读 `files.ts`，把 `inside` 里的 `r + sep` 改成 `r`，想想会有什么风险。
3. 最后运行 `demo.ts`。

```bash
node demo.ts
```

预期输出：

```text
--- 1. 类型与类型守卫 ---
isMessage: true
first: 1
describe: ERROR: 文件不存在

--- 2. 路径边界 ---
inside(root, "a/b.txt"): true
inside(root, "../etc/passwd"): false

--- 3. 写文件 + 读文件（只写本文件夹下的 sandbox） ---
   1 | 第一行
   2 | 第二行
   3 | 填充行
   4 | 填充行
... 截断：共 33 行

--- 4. 越界必须失败 ---
按预期拒绝: 路径逃逸：拒绝读取项目根目录之外

第 1 周练习完成。
```

## 7. 自测清单

能不看代码回答下面 10 个问题，就可以进入 `01-第一次模型调用`：

1. `node xxx.ts` 为什么不需要 `npm install` 和编译？
2. `const` 和 `let` 有什么区别？默认该用哪个？
3. `any` 和 `unknown` 有什么区别？为什么优先用 `unknown`？
4. 类型守卫 `x is Message` 做了什么？
5. 可辨识联合靠什么字段区分分支？
6. 为什么导入要写 `'./types.ts'` 而不是 `'./types'`？
7. `package.json` 里不写 `"type": "module"` 会怎样？
8. `import.meta.url` 和 `process.cwd()` 有什么区别？
9. 判断路径边界时，为什么不能直接 `startsWith(root)`？
10. 运行时还能看到 TypeScript 的类型吗？为什么？

## 8. 如何用 AI 更快地学

AI 可以当「随时在线的助教」，但用法不同，效果差很多。核心原则：**让 AI 解释和提问，而不是替你写完整答案。**

### 8.1 每次先给 AI 的课程背景

```text
我在学「从零构建终端编程 Agent」课程的第 1 周：TypeScript + Node 基础。
运行方式是 node xxx.ts（Node 原生类型剥离），没有 npm install、没有构建步骤。
请遵守：
- 不要用 enum、装饰器、参数属性（constructor(private x)）；
- 本地导入必须写 .ts 扩展名；
- 例子要能直接用 node 运行；
- 不要一上来给完整答案，先解释思路或先向我提问。
```

### 8.2 六个可直接复制的提示

**① 读代码：逐行解释**

```text
请逐行解释这段代码，我是 TypeScript 初学者。
每行先说「它做了什么」，再说「为什么需要它」。
最后给我一个小改动，让我预测输出会怎么变。

<粘贴 04-objects.ts 的代码>
```

**② 遇到报错：苏格拉底式调试**

```text
我运行 node 07-typing.ts 得到这个报错：
<粘贴报错>

相关代码：
<粘贴代码>

请不要直接给答案。先问我 2 个问题，引导我自己找到原因。
```

**③ 概念混淆：对比**

```text
请用「一句话定义 + 一个能跑的 TS 例子 + 用错时会出什么事」
对比 any 和 unknown。例子要能直接 node 运行。
```

**④ 自测：让 AI 出题**

```text
根据 09-guard.ts 的内容出 5 道题：3 道选择、2 道「预测输出」。
先只给题目；我答完你再逐题解析，并指出我错在哪。
```

**⑤ 让 AI 审查你的代码**

```text
这是我按 05-async.ts 自己写的版本：
<粘贴你的代码>

请像老师 review 一样：
1) 先指出做得对的地方；
2) 再按严重程度列出问题；
3) 每个问题给一个提示，但先不要给改写后的完整代码。
```

**⑥ 学完一章：要一个小任务**

```text
我已经学完 07-typing.ts 到 09-guard.ts。
请给我一个 50 行以内的小任务：解析一个 unknown 的 JSON 配置，
用 interface + 类型守卫安全地取出字段，并处理非法输入。
先只给任务说明和验收标准，不要给代码。
```

### 8.3 用 AI 的注意事项

- **先跑再问**：先自己运行、思考 5 分钟，再求助。
- **要求提问，而不是要答案**：加一句「先问我问题」，效果完全不同。
- **让例子可运行**：AI 给的代码自己 `node` 跑一遍；AI 也会写错。
- **一次只问一个概念**：问题越小，回答越准。
- **别贴密钥**：API Key、隐私数据不要发给 AI。
- **以运行结果为准**：AI 说「会输出 X」，跑一遍验证。
- **让 AI 出题**：能复述 + 能做对题，才算真的会。

## 9. 常见报错

| 现象 | 原因 / 处理 |
|---|---|
| `Unknown file extension ".ts"` | Node < 22；升级到 22.19+ |
| 导入报找不到模块 | 导入路径必须写 `./types.ts`，不能省略扩展名 |
| `Cannot use import statement outside a module` | `code/package.json` 里的 `{"type":"module"}` 被删了 |
| `Top-level await is only supported…` | 同上：顶层 `await` 需要 ESM |
| `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX: parameter property` | Node 的类型剥离不支持 `constructor(private x: T)`。要写 `private x: T;` 再在构造函数里赋值。**这条会在后续多个文件夹复现** |
| 编辑器有红波浪线，但 `node` 照常运行 | 正常：Node 只擦类型，不检查类型。红波浪线才是类型检查的结果 |
| 运行时 `TypeError: xxx is not a function` | 多半是 `any` 掩盖了错误，或值是 `undefined`；用类型守卫提前检查 |

## 10. 概念表

| 概念 | 一句话 |
|---|---|
| 类型剥离 | Node 运行前删掉类型标注；不检查对错 |
| ESM | 用 `import / export` 的模块体系；本地导入要写扩展名 |
| 类型推断 | 不写注解时，TypeScript 自动猜出的类型 |
| `any` / `unknown` | 前者关掉检查，后者必须先检查再使用 |
| 类型断言 `as` | 仅告诉编辑器「相信我」，不做运行时检查 |
| 字面量联合 | `'user' \| 'assistant'`：取值为几个固定字面量之一 |
| 可辨识联合 | 用一个字段（如 `ok`）区分联合分支 |
| 类型守卫 | 运行时检查 + 编译期收窄类型，处理 `unknown` 的标准手法 |
| 泛型 | 把类型当参数，如 `first<T>(xs: T[])` |
| 可选链 / 空值合并 | `a?.b` 遇空就停；`a ?? b` 遇 `null`/`undefined` 才取 `b` |
| `Promise` / `await` | 表示「以后才有结果」，`await` 等它完成 |
| `import.meta.url` | 拿到当前文件位置，使脚本与 cwd 无关 |
| 路径边界 | `resolve` 后判断包含关系，别用裸字符串前缀 |

 
