// 真实 Provider：DeepSeek。SSE 解析与聚合在本文件内自带，保证文件夹独立。
// 对照 Pi packages/ai 的 provider 层：把网络/厂商细节挡在 Provider 接口后面。
import type { ChatRequest, Provider, ProviderEvent } from './provider.ts';

export class DeepSeekProvider implements Provider {
  readonly name = 'deepseek';
  private key: string;
  private model: string;
  private base: string;

  constructor(key: string, model: string, base = 'https://api.deepseek.com') {
    this.key = key;
    this.model = model;
    this.base = base;
  }

  /**
   * 发流式请求并产出 ProviderEvent：
   * - 文本 delta 立即 yield text
   * - tool_calls 按 index 累加 arguments，流结束后统一 yield tool_call
   * - 最后 yield done（附 usage）
   */
  async *stream(req: ChatRequest, signal?: AbortSignal): AsyncGenerator<ProviderEvent> {
    const res = await fetch(`${this.base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.key}` },
      body: JSON.stringify({
        model: this.model,
        stream: true,
        stream_options: { include_usage: true },
        messages: [{ role: 'system', content: req.system }, ...req.messages],
        ...(req.tools?.length ? { tools: req.tools } : {}),
      }),
      signal,
    });
    if (!res.ok) throw new Error(`DeepSeek ${res.status}: ${(await res.text()).slice(0, 200)}`);
    if (!res.body) throw new Error('响应没有 body');

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    let dataLines: string[] = [];
    // 流式 tool_call 累加器：按 index 存 id/name/arguments 字符串
    let buf: { index: number; id: string; name: string; args: string }[] = [];
    let usage: ProviderEvent & { type: 'done' } = { type: 'done' };

    // 处理一个完整 SSE 事件块（多行 data: 用 \n 拼接）
    const handle = (block: string): ProviderEvent[] => {
      const out: ProviderEvent[] = [];
      if (dataLines.length === 0) return out;
      const raw = dataLines.join('\n');
      dataLines = [];
      if (raw === '[DONE]') return out;
      const json = JSON.parse(raw);
      const delta = json.choices?.[0]?.delta;
      if (delta?.content) out.push({ type: 'text', text: delta.content });
      if (Array.isArray(delta?.tool_calls)) {
        for (const d of delta.tool_calls) {
          const idx = d.index ?? 0;
          const acc = buf[idx] ?? { index: idx, id: '', name: '', args: '' };
          if (d.id) acc.id = d.id;
          if (d.function?.name) acc.name += d.function.name;
          if (d.function?.arguments) acc.args += d.function.arguments;
          buf[idx] = acc;
        }
      }
      if (json.usage) usage = { type: 'done', usage: { prompt_tokens: json.usage.prompt_tokens ?? 0, completion_tokens: json.usage.completion_tokens ?? 0 } };
      return out;
    };

    // 流结束：把每个工具调用的 arguments 字符串 JSON.parse 后产出 tool_call
    const emitCalls = (): ProviderEvent[] => {
      const out: ProviderEvent[] = [];
      for (const a of buf) {
        if (!a || !a.name) continue;
        out.push({ type: 'tool_call', id: a.id, name: a.name, arguments: JSON.parse(a.args || '{}') });
      }
      buf = [];
      return out;
    };

    // 按行缓冲读取字节流；decoder 开启 stream 防止 UTF-8 被切断
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      let pos: number;
      while ((pos = text.indexOf('\n')) >= 0) {
        let line = text.slice(0, pos);
        text = text.slice(pos + 1);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
        else if (line === '') for (const ev of handle('')) yield ev;
      }
    }
    text += decoder.decode();
    if (dataLines.length) for (const ev of handle('')) yield ev;
    for (const ev of emitCalls()) yield ev;
    yield usage;
  }
}
