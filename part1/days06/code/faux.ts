// FauxProvider：按脚本逐轮返回固定事件，不花钱、不 flaky、可重放。
// 它是后面自动评分/确定性回归测试的地基：逻辑测试用 faux，端到端才用真实 provider。
import type { ChatRequest, Provider, ProviderEvent } from './provider.ts';

export class FauxProvider implements Provider {
  readonly name = 'faux';
  // script 是“每一轮模型返回的事件数组”；每次 stream() 消费（shift）掉一轮
  private script: ProviderEvent[][];
  constructor(script: ProviderEvent[][]) { this.script = script; }

  async *stream(_req: ChatRequest, signal?: AbortSignal): AsyncGenerator<ProviderEvent> {
    for (const ev of this.script.shift() ?? []) {
      if (signal?.aborted) return; // 支持中断：每产出一个事件前检查 abort
      yield ev;
    }
  }
}

/** 语法糖：把一组事件脚本包成数组，适合单轮响应。 */
export function scripted(...events: ProviderEvent[]): ProviderEvent[][] {
  return [events];
}
