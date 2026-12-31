// 流式 tool_call 聚合：模型给的是片段，不是完整 JSON。
// 对照 Pi packages/ai：流式响应里的 tool_calls 按 index 聚合 arguments 字符串，
// 全部收完后再统一 JSON.parse 成对象。
export interface Acc { index: number; id: string; name: string; argsText: string }

export class ToolCallAggregator {
  // key 必须用 index（服务端给的调用编号），不能用 push 顺序：多个工具调用可能交错到达
  private map = new Map<number, Acc>();

  /** 喂入一个 delta.tool_calls 数组里的分片；只累加，不解析。 */
  push(deltas: unknown): void {
    if (!Array.isArray(deltas)) return;
    for (const d of deltas as Record<string, unknown>[]) {
      const index = (d.index as number | undefined) ?? 0;
      const acc = this.map.get(index) ?? { index, id: '', name: '', argsText: '' };
      // id/name 通常第一片带全；arguments 是逐片字符串，必须 += 拼接
      if (typeof d.id === 'string' && d.id) acc.id = d.id;
      const fn = d.function as Record<string, unknown> | undefined;
      if (fn) {
        if (typeof fn.name === 'string' && fn.name) acc.name += fn.name;
        if (typeof fn.arguments === 'string') acc.argsText += fn.arguments;
      }
      this.map.set(index, acc);
    }
  }

  /**
   * 流结束后调用：按 index 排序，把完整 arguments 字符串解析为对象。
   * 解析失败时把已收到的片段放进错误信息，方便模型/开发者定位截断问题。
   */
  finish(): { id: string; name: string; arguments: unknown }[] {
    const out = [];
    for (const acc of [...this.map.values()].sort((a, b) => a.index - b.index)) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(acc.argsText || '{}');
      } catch (e) {
        throw new Error(`工具 ${acc.name} 的参数不是合法 JSON。已收到片段：${acc.argsText}\n${(e as Error).message}`);
      }
      out.push({ id: acc.id, name: acc.name, arguments: parsed });
    }
    return out;
  }
}
