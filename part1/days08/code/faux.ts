// FauxProvider：按脚本逐轮产出固定事件，用于不联网也不花钱的事件流测试。
import type { ChatRequest, Provider, ProviderEvent } from './provider.ts';
/** 按脚本逐轮返回事件：每次调用 stream() 消费掉一轮响应，适合确定性测试。 */
export class FauxProvider implements Provider {
  readonly name = 'faux';
  // script 是“每一轮的响应事件列表”，按顺序被 shift 消费
  private script: ProviderEvent[][];
  constructor(script: ProviderEvent[][]) { this.script = script; }
  async *stream(_req: ChatRequest, signal?: AbortSignal): AsyncGenerator<ProviderEvent> {
    for (const ev of this.script.shift() ?? []) {
      if (signal?.aborted) return;
      yield ev;
    }
  }
}
