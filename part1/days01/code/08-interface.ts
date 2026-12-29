// 第 8 节：interface、type、字面量联合
// 运行：node 08-interface.ts

// interface：描述对象长什么样
interface Message {
  role: 'system' | 'user' | 'assistant'; // 字面量联合：只能是这三个值之一
  content: string;
  name?: string; // 可选字段
}

type MessageList = Message[]; // type 可以给任意类型起别名

const m1: Message = { role: 'user', content: '你好' };
const m2: Message = { role: 'assistant', content: '你好，我是助手', name: '小助' };

// m1.role = 'tool'; // ← 编辑器报错：'tool' 不在联合里

function render(m: Message): string {
  const who = m.name ?? m.role;
  return `[${who}] ${m.content}`;
}

const list: MessageList = [m1, m2];
console.log(list.map(render).join('\n'));

// 改一改：
// 1. 把 m2 的 role 改成 'tool'，看编辑器的报错。
// 2. 把 name?: string 改成 name: string，观察 m1 哪里报错。
