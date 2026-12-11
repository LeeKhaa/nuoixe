// Gọi AI: Gemini trước, lỗi thì Groq, lỗi nữa thì ném lỗi (controller trả lời "trợ lý đang nghỉ").
// Chỉ file này được gọi AI. Đổi nhà cung cấp chỉ sửa ở đây.
// Mỗi nhà cung cấp tự chạy vòng "AI chọn công cụ → code tính → AI viết câu trả lời" theo định dạng riêng.

import { withFallback, groqModels, geminiModels, groqTextOrder, geminiOrder } from './ai.models.js';

const MAX_ROUNDS = 2;
const TIMEOUT = 15000;

async function post(url, headers, body, fetchFn, timeout = TIMEOUT) {
  const res = await fetchFn(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
  if (!res.ok) {
    // Lấy câu báo lỗi ngắn của nhà cung cấp (không chứa khóa) để ghi log
    const why = await res.text().then((t) => { try { return JSON.parse(t).error?.message || t; } catch (e) { return t; } }).catch(() => '');
    throw new Error(`HTTP ${res.status} ${String(why).replace(/\s+/g, ' ').slice(0, 160)}`.trim());
  }
  return res.json();
}

export async function gemini({ key, model, system, history, question, tools, execute, fetchFn = fetch }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const contents = [...history.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), { role: 'user', parts: [{ text: question }] }];
  const decl = tools.map((t) => (Object.keys(t.parameters.properties || {}).length ? { name: t.name, description: t.description, parameters: t.parameters } : { name: t.name, description: t.description }));
  const calls = [];
  for (let round = 0; round <= MAX_ROUNDS; round++) {
    const data = await post(url, { 'x-goog-api-key': key }, {
      systemInstruction: { parts: [{ text: system }] }, contents,
      tools: [{ functionDeclarations: decl }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 600 },
    }, fetchFn);
    const content = data.candidates?.[0]?.content;
    const parts = content?.parts || [];
    const fcs = parts.filter((p) => p.functionCall);
    if (!fcs.length || round === MAX_ROUNDS) {
      const text = parts.map((p) => p.text || '').join('').trim();
      if (!text && !calls.length) throw new Error('Gemini trả rỗng');
      return { text, calls, provider: 'gemini' };
    }
    contents.push(content); // giữ nguyên phần AI trả (kể cả chữ ký suy luận) để gửi lại
    const responses = fcs.map((p) => {
      const result = execute(p.functionCall.name, p.functionCall.args || {});
      calls.push({ name: p.functionCall.name, args: p.functionCall.args || {}, result });
      return { functionResponse: { name: p.functionCall.name, response: { result: result.error ? { loi: result.error } : result.data } } };
    });
    contents.push({ role: 'user', parts: responses });
  }
}

export async function groq({ key, model, system, history, question, tools, execute, fetchFn = fetch }) {
  const url = 'https://api.groq.com/openai/v1/chat/completions';
  const messages = [{ role: 'system', content: system }, ...history.map((m) => ({ role: m.role, content: m.content })), { role: 'user', content: question }];
  const defs = tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
  const extra = model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {};
  const calls = [];
  for (let round = 0; round <= MAX_ROUNDS; round++) {
    const data = await post(url, { authorization: `Bearer ${key}` }, {
      model, messages, temperature: 0.2, max_completion_tokens: 800,
      ...(round < MAX_ROUNDS ? { tools: defs, tool_choice: 'auto' } : {}), ...extra,
    }, fetchFn);
    const msg = data.choices?.[0]?.message || {};
    const tcs = msg.tool_calls || [];
    if (!tcs.length) {
      const text = (msg.content || '').trim();
      if (!text && !calls.length) throw new Error('Groq trả rỗng');
      return { text, calls, provider: 'groq' };
    }
    messages.push({ role: 'assistant', content: msg.content || null, tool_calls: tcs });
    for (const tc of tcs) {
      let args = {};
      try { args = JSON.parse(tc.function.arguments || '{}'); } catch (e) { /* tham số hỏng: để trống */ }
      const result = execute(tc.function.name, args);
      calls.push({ name: tc.function.name, args, result });
      messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(result.error ? { loi: result.error } : result.data) });
    }
  }
}

// Thử lần lượt các nhà cung cấp có khóa. Không có khóa nào hoặc tất cả lỗi → ném lỗi.
export async function ask(env, input) {
  const chain = [
    // Mô hình đã tắt hoặc quá tải: tự sang mô hình khác còn chạy (tối đa 2 mô hình mỗi nhà để trợ lý không chậm)
    env.GEMINI_API_KEY && ['gemini', (i) => withFallback([env.GEMINI_MODEL || 'gemini-flash-lite-latest', 'gemini-flash-latest'],
      () => geminiModels(env.GEMINI_API_KEY, i.fetchFn), geminiOrder, (model) => gemini({ ...i, key: env.GEMINI_API_KEY, model }), 2)],
    env.GROQ_API_KEY && ['groq', (i) => withFallback([env.GROQ_MODEL || 'openai/gpt-oss-20b', 'openai/gpt-oss-120b'],
      () => groqModels(env.GROQ_API_KEY, i.fetchFn), groqTextOrder, (model) => groq({ ...i, key: env.GROQ_API_KEY, model }), 2)],
  ].filter(Boolean);
  const errors = [];
  for (const [name, run] of chain) {
    try { return { ...(await run(input)), errors }; } catch (e) { errors.push(`${name}: ${e.message}`); }
  }
  throw new Error(`Không gọi được AI: ${errors.join('; ') || 'chưa có khóa'}`);
}

// Viết văn bản dài (bài nháp blog), không dùng công cụ. Gemini trước, lỗi thì Groq.
// messages: [{ role: 'user'|'assistant', content }] để gửi lại lỗi cho AI sửa.
const WRITE_TIMEOUT = 180000;
export async function write(env, { system, messages, fetchFn = fetch }) {
  const chain = [
    env.GEMINI_API_KEY && ['gemini', () => withFallback([env.BLOG_GEMINI_MODEL || 'gemini-flash-latest', 'gemini-flash-lite-latest'],
      () => geminiModels(env.GEMINI_API_KEY, fetchFn), geminiOrder, async (model) => {
      const data = await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { 'x-goog-api-key': env.GEMINI_API_KEY }, {
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { temperature: 0.6, maxOutputTokens: 12000 },
      }, fetchFn, WRITE_TIMEOUT);
      return (data.candidates?.[0]?.content?.parts || []).map((p) => (p.thought ? '' : p.text || '')).join('').trim();
    })],
    env.GROQ_API_KEY && ['groq', () => withFallback([env.BLOG_GROQ_MODEL || 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
      () => groqModels(env.GROQ_API_KEY, fetchFn), groqTextOrder, async (model) => {
      const data = await post('https://api.groq.com/openai/v1/chat/completions', { authorization: `Bearer ${env.GROQ_API_KEY}` }, {
        model, temperature: 0.6, max_completion_tokens: 12000,
        messages: [{ role: 'system', content: system }, ...messages],
        ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'medium' } : {}),
      }, fetchFn, WRITE_TIMEOUT);
      return (data.choices?.[0]?.message?.content || '').trim();
    })],
  ].filter(Boolean);
  const errors = [];
  for (const [name, run] of chain) {
    try {
      const text = await run();
      if (text) return { text, provider: name, errors };
      errors.push(`${name}: trả rỗng`);
    } catch (e) { errors.push(`${name}: ${e.message}`); }
  }
  throw new Error(`Không gọi được AI: ${errors.join('; ') || 'chưa có khóa'}`);
}
