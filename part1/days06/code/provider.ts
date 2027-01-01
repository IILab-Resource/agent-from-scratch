// Provider 接口：Agent 层只依赖事件，不依赖厂商。
// 对照 Pi packages/ai：上层通过统一的 stream(req) 接口接入不同模型。
export type ProviderEvent =
  | { type: 'text'; text: string }
  | { type: 'tool_call'; id: string; name: string; arguments: unknown }
  | { type: 'done'; usage?: { prompt_tokens: number; completion_tokens: number } };

/** 一次模型请求：system + messages + 可选工具定义（本章用原始 OpenAI tools JSON）。 */
export interface ChatRequest {
  system: string;
  messages: unknown[];
  tools?: unknown[];
}

/** 任何模型厂商只要实现这个接口，Agent 代码就可以零改动切换。 */
export interface Provider {
  readonly name: string;
  stream(req: ChatRequest, signal?: AbortSignal): AsyncIterable<ProviderEvent>;
}
