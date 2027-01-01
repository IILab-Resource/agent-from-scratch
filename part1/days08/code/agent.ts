// 有状态、可订阅事件的 Agent；对照 Pi packages/agent 的 Agent + agent-loop。
// 设计要点：
// - 循环内部只负责产生事件；UI/评测通过 on(name, fn) 订阅，不直接改循环
// - 每个 turn：请求模型 → 收集 text/tool_call → 执行工具并回填 → 进入下一 turn
// - abort() 通过 AbortController 下传，模型流和工具循环都会尽快停止
import type { Provider, ToolSpec, Usage } from './provider.ts';

/** 对外事件名（扩展了 message_start/message_end/tool_execution_end，更贴近 Pi）。 */
export type AgentEventName =
  | 'agent_start' | 'turn_start' | 'message_start' | 'message_update' | 'message_end'
  | 'tool_execution_start' | 'tool_result' | 'tool_execution_end' | 'turn_end' | 'agent_end';

export interface AgentState {
  turn: number;
  messages: unknown[];
  aborted: boolean;
  usage: Usage;
}

/** 本地工具：说明书（ToolSpec）+ execute 函数。 */
export interface ToolHandler extends ToolSpec {
  execute(args: Record<string, unknown>, ctx: { cwd: string }): Promise<string> | string;
}

export class Agent {
  // 一个事件名可以挂多个监听器；on() 返回取消订阅函数
  private handlers = new Map<AgentEventName, ((payload: unknown) => void)[]>();
  state: AgentState = {
    turn: 0,
    messages: [],
    aborted: false,
    usage: { input: 0, output: 0, totalTokens: 0 },
  };

  private provider: Provider;
  private tools: ToolHandler[];
  private system: string;
  private cwd: string;

  constructor(
    provider: Provider,
    tools: ToolHandler[] = [],
    opts: { system?: string; cwd?: string } = {},
  ) {
    this.provider = provider;
    this.tools = tools;
    this.system = opts.system ?? '你是编码助手。需要读取文件时必须调用工具，最后用中文简洁回答。';
    this.cwd = opts.cwd ?? process.cwd();
  }

  /** 订阅事件；返回的函数用于取消订阅（避免组件销毁后仍收到事件）。 */
  on(name: AgentEventName, fn: (payload: unknown) => void): () => void {
    const list = this.handlers.get(name) ?? [];
    list.push(fn);
    this.handlers.set(name, list);
    return () => this.handlers.set(name, (this.handlers.get(name) ?? []).filter((h) => h !== fn));
  }

  private emit(name: AgentEventName, payload: unknown = {}): void {
    for (const fn of this.handlers.get(name) ?? []) fn(payload);
  }

  /** 请求中断：设置标志，循环和流读取会在下一个检查点退出。 */
  abort(): void { this.state.aborted = true; }

  /**
   * 运行一次任务，返回最终文本。
   * maxTurns 用于熔断模型反复请求工具的情况；state.turn 记录实际跑了几轮。
   */
  async run(userText: string, maxTurns = 4): Promise<string> {
    this.state = {
      turn: 0,
      messages: [{ role: 'user', content: userText }],
      aborted: false,
      usage: { input: 0, output: 0, totalTokens: 0 },
    };
    this.emit('agent_start', { userText });
    let finalText = '';
    const ctl = new AbortController();
    const toolSpecs: ToolSpec[] = this.tools.map(({ name, description, parameters }) => ({ name, description, parameters }));

    for (let t = 1; t <= maxTurns; t++) {
      if (this.state.aborted) { ctl.abort(); break; }
      this.state.turn = t;
      this.emit('turn_start', { turn: t });
      this.emit('message_start', { turn: t });
      let text = '';
      let reasoning = '';
      const calls: { id: string; name: string; arguments: unknown; rawArguments: string }[] = [];

      // 消费 Provider 事件流；每个文本增量立刻转成 message_update 事件
      for await (const ev of this.provider.stream({ system: this.system, messages: this.state.messages, tools: toolSpecs }, ctl.signal)) {
        if (this.state.aborted) { ctl.abort(); break; }
        if (ev.type === 'text') {
          text += ev.text;
          this.emit('message_update', { text: ev.text });
        } else if (ev.type === 'reasoning') {
          reasoning += ev.text;
        } else if (ev.type === 'tool_call') {
          calls.push({
            id: ev.id,
            name: ev.name,
            arguments: ev.arguments,
            rawArguments: ev.rawArguments ?? JSON.stringify(ev.arguments),
          });
        } else if (ev.type === 'done' && ev.usage) {
          // 累加多轮 token 用量，供状态栏/评测使用
          this.state.usage = {
            input: this.state.usage.input + ev.usage.input,
            output: this.state.usage.output + ev.usage.output,
            totalTokens: this.state.usage.totalTokens + ev.usage.totalTokens,
          };
        }
      }
      if (text) finalText = text;

      // 把 assistant 消息放入状态；即使含 tool_calls 也要保留文本与 reasoning_content
      const assistant: Record<string, unknown> = { role: 'assistant', content: text || null };
      if (reasoning) assistant.reasoning_content = reasoning;
      if (calls.length > 0) {
        assistant.tool_calls = calls.map((c) => ({
          id: c.id,
          type: 'function',
          function: { name: c.name, arguments: c.rawArguments },
        }));
      }
      this.state.messages.push(assistant);
      this.emit('message_end', { message: assistant });

      // 被中断或没有工具调用：本 turn 结束，退出循环
      if (this.state.aborted || calls.length === 0) {
        this.emit('turn_end', { turn: t });
        break;
      }

      // 执行工具并回填 tool 消息；出错作为错误字符串返回给模型
      for (const c of calls) {
        if (this.state.aborted) { ctl.abort(); break; }
        const args = (c.arguments && typeof c.arguments === 'object' ? c.arguments : {}) as Record<string, unknown>;
        this.emit('tool_execution_start', { name: c.name, args });
        const tool = this.tools.find((x) => x.name === c.name);
        let result: string;
        let isError = false;
        if (!tool) {
          result = `错误：未知工具 ${c.name}`;
          isError = true;
        } else {
          try {
            result = String(await tool.execute(args, { cwd: this.cwd }));
          } catch (e) {
            result = `错误：工具执行失败 ${(e as Error).message}`;
            isError = true;
          }
        }
        this.state.messages.push({ role: 'tool', tool_call_id: c.id, content: result });
        this.emit('tool_result', { name: c.name, result, isError });
        this.emit('tool_execution_end', { name: c.name, result, isError });
      }
      this.emit('turn_end', { turn: t });
    }
    this.emit('agent_end', { turns: this.state.turn, usage: this.state.usage });
    return finalText;
  }
}
