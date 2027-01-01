// 最小 Agent 循环：turn = 模型一轮响应 + 它请求的工具全部执行完。
// 对照 Pi packages/agent/src/agent-loop.ts：循环直到模型不再请求工具。
// 本章用 trace 数组记录每一步，方便学生观察循环怎么转。
import type { Provider, ToolSpec, Usage } from './provider.ts';

/** 工具 = 说明书（name/description/parameters 发给模型）+ 本地 execute 函数。 */
export interface ToolHandler extends ToolSpec {
  execute(args: Record<string, unknown>): Promise<string> | string;
}

export interface LoopResult {
  text: string;
  messages: unknown[];
  trace: string[];
  turns: number;
  usage: Usage;
}

function addUsage(total: Usage, add?: Usage): Usage {
  if (!add) return total;
  return {
    input: total.input + add.input,
    output: total.output + add.output,
    totalTokens: total.totalTokens + add.totalTokens,
  };
}

export async function runLoop(
  provider: Provider,
  tools: ToolHandler[],
  userText: string,
  opts: { maxTurns?: number; signal?: AbortSignal; system?: string } = {},
): Promise<LoopResult> {
  const maxTurns = opts.maxTurns ?? 8;
  const system = opts.system ?? '你是编码助手。需要查看文件或执行操作时必须调用工具，最后用中文简洁回答。';
  const messages: unknown[] = [{ role: 'user', content: userText }];
  const trace: string[] = [];
  // 只把工具说明书发给模型，execute 留在本地
  const toolSpecs: ToolSpec[] = tools.map(({ name, description, parameters }) => ({ name, description, parameters }));
  let lastText = '';
  let totalUsage: Usage = { input: 0, output: 0, totalTokens: 0 };
  let turn = 0;

  for (turn = 1; turn <= maxTurns; turn++) {
    if (opts.signal?.aborted) throw new Error('已被中断');
    trace.push(`turn ${turn}: 请求模型`);
    let text = '';
    let reasoning = '';
    let usage: Usage | undefined;
    const calls: { id: string; name: string; arguments: unknown; rawArguments: string }[] = [];

    // 1) 消费 Provider 事件流：文本累加，工具调用先收集
    for await (const ev of provider.stream({ system, messages, tools: toolSpecs }, opts.signal)) {
      if (ev.type === 'text') text += ev.text;
      else if (ev.type === 'reasoning') reasoning += ev.text;
      else if (ev.type === 'tool_call') {
        calls.push({
          id: ev.id,
          name: ev.name,
          arguments: ev.arguments,
          rawArguments: ev.rawArguments ?? JSON.stringify(ev.arguments),
        });
      } else if (ev.type === 'done') usage = ev.usage;
    }
    totalUsage = addUsage(totalUsage, usage);
    if (text) lastText = text;
    trace.push(`turn ${turn}: 文本 ${text.length} 字，工具调用 ${calls.length} 个`);

    // 2) assistant 消息必须入历史；下一轮 tool 消息要用 tool_call_id 对应它
    const assistant: Record<string, unknown> = { role: 'assistant', content: text || null };
    if (reasoning) assistant.reasoning_content = reasoning;
    if (calls.length > 0) {
      assistant.tool_calls = calls.map((c) => ({
        id: c.id,
        type: 'function',
        function: { name: c.name, arguments: c.rawArguments },
      }));
    }
    messages.push(assistant);

    // 3) 没有工具调用：模型给出最终回答，退出循环
    if (calls.length === 0) {
      trace.push('模型不再请求工具，循环结束');
      return { text: text || lastText, messages, trace, turns: turn, usage: totalUsage };
    }

    // 4) 执行每个工具并回填 role=tool 结果；工具出错也变成字符串交给模型重试
    for (const c of calls) {
      const tool = tools.find((t) => t.name === c.name);
      const args = (c.arguments && typeof c.arguments === 'object' ? c.arguments : {}) as Record<string, unknown>;
      let result: string;
      if (!tool) {
        result = `错误：未知工具 ${c.name}。可用工具：${tools.map((t) => t.name).join(', ')}`;
      } else {
        try {
          result = String(await tool.execute(args));
        } catch (e) {
          result = `错误：工具执行失败 ${(e as Error).message}`;
        }
      }
      messages.push({ role: 'tool', tool_call_id: c.id, content: result });
      trace.push(`turn ${turn}: 执行 ${c.name} -> ${result.slice(0, 50)}`);
    }
  }
  // 超过 maxTurns 仍在请求工具：熔断，避免无限烧钱
  throw new Error(`达到 maxTurns=${maxTurns}，熔断：模型可能在反复调用失败的工具`);
}
