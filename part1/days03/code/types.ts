// 三个核心类型：Message / Tool / Context（对应 Pi packages/ai/src/types.ts 的教学简化版）
// 重点：assistant 可以同时有文本和 tool_calls；tool 消息必须带 tool_call_id 与 assistant 的调用对应。
export type Role = 'system' | 'user' | 'assistant' | 'tool';

/** system / user 以及没有工具调用的 assistant 文本消息。 */
export interface TextMessage { role: 'user' | 'system' | 'assistant'; content: string }
/** OpenAI 兼容的 tool_call：arguments 在传输层是 JSON 字符串。 */
export interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}
/** 带工具调用的 assistant 消息：content 可为 null；tool_calls 的 id 会被 tool 结果引用。 */
export interface AssistantWithTools {
  role: 'assistant';
  content: string | null;
  tool_calls?: ToolCall[];
}
/** 工具执行结果回填消息：tool_call_id 必须等于对应 assistant tool_call 的 id。 */
export interface ToolMessage {
  role: 'tool';
  tool_call_id: string;
  content: string;
}
export type Message = TextMessage | AssistantWithTools | ToolMessage;

export interface Tool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface Context {
  system: string;
  messages: Message[];
  tools: Tool[];
  cwd: string;
}

/** 类型守卫：判断一条 assistant 消息是否带 tool_calls。 */
export function isToolCallMessage(m: Message): m is AssistantWithTools {
  return m.role === 'assistant' && 'tool_calls' in m;
}

// 发给模型前过滤：UI 专用消息/空的 tool 结果不能进上下文。
// Pi 里对应 convertToLlm（AgentMessage[] → LLM Message[]），是两种消息模型之间的桥。
export function convertToLlm(messages: Message[]): Message[] {
  return messages.filter((m) => m.role !== 'tool' || m.content.length > 0);
}
