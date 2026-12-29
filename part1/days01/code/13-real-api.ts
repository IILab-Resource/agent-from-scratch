// 第 13 节：把本周学的 env / fetch / Promise / JSON 串起来，真实调用一次 DeepSeek
// 独立运行：cd 00-TypeScript与Node基础/code && node 13-real-api.ts
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function loadDotEnv(): void {
  let dir = dirname(fileURLToPath(import.meta.url));
  while (true) {
    const file = resolve(dir, '.env');
    if (existsSync(file)) {
      for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq < 0) continue;
        const key = line.slice(0, eq).trim();
        const value = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        if (key && !(key in process.env)) process.env[key] = value;
      }
      return;
    }
    const parent = dirname(dir);
    if (parent === dir) return;
    dir = parent;
  }
}

loadDotEnv();

export async function runRealApiDemo(): Promise<string> {
  const key = process.env.DEEPSEEK_API_KEY;
  const model = process.env.DEEPSEEK_MODEL;
  if (!key) throw new Error('未设置 DEEPSEEK_API_KEY：请在项目根目录 .env 中配置');
  if (!model) throw new Error('未设置 DEEPSEEK_MODEL：请在项目根目录 .env 中配置');

  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      stream: false,
      temperature: 0,
      max_tokens: 100,
      messages: [
        { role: 'system', content: '你是一个简洁的助手，用一句中文回答。' },
        { role: 'user', content: '用一句话解释什么是 Agent' },
      ],
    }),
  });
  if (!res.ok) throw new Error(`DeepSeek ${res.status}：${(await res.text()).slice(0, 200)}`);

  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };
  const answer = json.choices?.[0]?.message?.content?.trim() ?? '';
  if (!answer) throw new Error('模型返回了空内容');
  console.log('真实模型回复：', answer);
  console.log('usage：', json.usage);
  return answer;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runRealApiDemo();
}
