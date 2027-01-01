// Provider 抽象：Agent 层只依赖事件，不依赖具体模型厂商。
// 对照 Pi：packages/ai 的 provider/model 接口 + packages/agent 使用的流式事件协议。
// 每个功能文件夹都自带一份本文件，彼此不 import，方便单独学习和运行。

/** 交给模型的工具说明书：名字、用途、参数 JSON Schema。 */
export interface ToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

/** 一次模型调用的 token 用量；真实数值来自 API 返回的 usage。 */
export interface Usage {
  input: number;
  output: number;
  totalTokens: number;
}

/**
 * Provider 流式产出的事件（教学版，保留最重要四类）：
 * - text：文本增量 delta，UI 可逐字渲染
 * - reasoning：思考过程增量（DeepSeek 等推理模型可能返回，主流程可忽略）
 * - tool_call：流结束后才产出完整工具调用（id / name / 已解析的 arguments）
 * - done：本轮结束，带 finish_reason 与 usage
 */
export type ProviderEvent =
  | { type: 'text'; text: string }
  | { type: 'reasoning'; text: string }
  | { type: 'tool_call'; id: string; name: string; arguments: unknown; rawArguments?: string }
  | { type: 'done'; finishReason: string | null; usage?: Usage };

/** 一次模型请求：system + 历史 messages + 可选工具定义/采样参数。 */
export interface ChatRequest {
  system: string;
  messages: unknown[];
  tools?: ToolSpec[];
  temperature?: number;
  maxTokens?: number;
  toolChoice?: unknown;
}

/** Provider 必须能流式返回事件；上层循环/UI/评测都只依赖这个接口。 */
export interface Provider {
  readonly name: string;
  stream(req: ChatRequest, signal?: AbortSignal): AsyncIterable<ProviderEvent>;
}

/** 聚合完成后的一个工具调用：rawArguments 保留原始 JSON 字符串，便于原样回填历史。 */
export interface ToolCall {
  id: string;
  name: string;
  arguments: unknown;
  rawArguments: string;
}

/** chat() 的一次性收集结果，附带可直接放回 messages 的 assistant 消息。 */
export interface ChatResult {
  text: string;
  reasoning: string;
  toolCalls: ToolCall[];
  finishReason: string | null;
  usage?: Usage;
  assistant: Record<string, unknown>;
}
