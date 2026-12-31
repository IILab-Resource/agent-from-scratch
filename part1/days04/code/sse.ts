// 正式版 SSE 解析器：处理 UTF-8 跨 chunk 切断、行缓冲不完整、[DONE]
// 对照 Pi packages/ai 的 SSE 处理：字节流 → 文本行 → data: 字段 → 事件。
export interface SSEEvent { event: string; data: string }

export class SSEParser {
  // decoder 必须一直复用并开启 stream:true，才能跨 chunk 还原被切开的 UTF-8 汉字
  private decoder = new TextDecoder();
  // text 保存还没遇到换行符的半行；dataLines 保存一个事件内多行 data: 的内容
  private text = '';
  private eventName = 'message';
  private dataLines: string[] = [];

  /** 喂入任意大小的字节块，返回本次已经完整组成的事件（可能 0 个或多个）。 */
  push(chunk: Uint8Array): SSEEvent[] {
    this.text += this.decoder.decode(chunk, { stream: true });
    const out: SSEEvent[] = [];
    let pos: number;
    while ((pos = this.text.indexOf('\n')) >= 0) {
      let line = this.text.slice(0, pos);
      this.text = this.text.slice(pos + 1);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (line === '') {
        const ev = this.flush();
        if (ev) out.push(ev);
      } else if (line.startsWith(':')) {
        // 心跳注释，忽略
      } else if (line.startsWith('event:')) {
        this.eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        this.dataLines.push(line.slice(5).trimStart());
      }
    }
    return out;
  }

  /** 流结束时调用：flush decoder 并交出不带结尾空行的最后一个事件。 */
  finish(): SSEEvent[] {
    this.text += this.decoder.decode();
    const out: SSEEvent[] = [];
    const ev = this.flush();
    if (ev) out.push(ev);
    return out;
  }

  /** 空行表示一个事件结束：把攒好的 dataLines 用换行连接并重置事件名。 */
  private flush(): SSEEvent | null {
    if (this.dataLines.length === 0) { this.eventName = 'message'; return null; }
    const ev: SSEEvent = { event: this.eventName, data: this.dataLines.join('\n') };
    this.dataLines = [];
    this.eventName = 'message';
    return ev;
  }
}

/** 把事件 data 解析为 JSON；[DONE] 不是 JSON，返回 null 作为结束标记。 */
export function parseJsonEvent(ev: SSEEvent): unknown | null {
  if (ev.data === '[DONE]') return null;
  return JSON.parse(ev.data);
}
