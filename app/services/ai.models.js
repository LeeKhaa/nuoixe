// Chọn mô hình AI còn chạy. Groq và Gemini hay tắt mô hình cũ, nên không chỉ dựa vào tên viết sẵn:
// hỏi danh sách mô hình nhà cung cấp đang có, giữ thứ tự ưu tiên, thêm mô hình cùng loại nếu tên cũ đã mất.

const GROQ_LIST = 'https://api.groq.com/openai/v1/models';
const GEMINI_LIST = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000';

// Mô hình Groq xem được ảnh (theo tên): llama-4, qwen bản mới, *vision*, gemma-3...
const GROQ_VISION_LIKE = /llama-4|vision|qwen3\.[5-9]|qwen[4-9]|gemma-?[3-9]|-vl\b|scout|maverick/i;
// Mô hình Groq viết chữ tốt (bỏ mô hình nghe/nói, kiểm duyệt)
const GROQ_TEXT_SKIP = /whisper|tts|playai|orpheus|guard|safeguard|prompt-guard|distil|embed/i;

async function getJson(url, headers, fetchFn) {
  const r = await fetchFn(url, { headers, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// Danh sách id mô hình Groq đang bật. Lỗi → [] (vẫn thử danh sách viết sẵn).
export async function groqModels(key, fetchFn = fetch) {
  try {
    const d = await getJson(GROQ_LIST, { authorization: `Bearer ${key}` }, fetchFn);
    return (d.data || []).filter((m) => m.active !== false).map((m) => m.id);
  } catch { return []; }
}

// Danh sách mô hình Gemini gọi được generateContent (không có tiền tố "models/"). Lỗi → [].
export async function geminiModels(key, fetchFn = fetch) {
  try {
    const d = await getJson(GEMINI_LIST, { 'x-goog-api-key': key }, fetchFn);
    return (d.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''));
  } catch { return []; }
}

// Thứ tự thử: mô hình ưu tiên còn trong danh sách (hoặc mọi mô hình ưu tiên khi không lấy được danh sách),
// rồi các mô hình cùng loại mới phát hiện.
export function order(prefer, available, like) {
  if (!available.length) return [...prefer];
  const have = new Set(available);
  const extra = available.filter((id) => !prefer.includes(id) && like(id)).sort().reverse();
  return [...prefer.filter((id) => have.has(id)), ...extra];
}

export const groqVisionOrder = (prefer, ids) => order(prefer, ids, (id) => GROQ_VISION_LIKE.test(id) && !GROQ_TEXT_SKIP.test(id));
export const groqTextOrder = (prefer, ids) => order(prefer, ids, (id) => !GROQ_TEXT_SKIP.test(id) && /gpt-oss|llama|qwen|kimi|deepseek|mistral|gemma/i.test(id));
// Gemini: chỉ dòng flash (nhanh, gói miễn phí), bỏ bản thử nghiệm đặc biệt (tts, image, live, embedding)
export const geminiOrder = (prefer, ids) => order(prefer, ids, (id) => /^gemini-.*flash/.test(id) && !/tts|image|live|audio|embed|thinking-exp/i.test(id));

// Lỗi nghĩa là "mô hình này không dùng được, thử mô hình khác" (tắt, không có, không nhận ảnh, quá tải)
export const tryNext = (msg) => /HTTP (400|403|404|410|429|5\d\d)|decommission|not found|does not exist|timeout|aborted/i.test(msg);

// Chạy run(model) với mô hình ưu tiên trước; lỗi "thử mô hình khác" thì mới hỏi danh sách và thử tiếp (tối đa max mô hình).
// Không hỏi danh sách khi mô hình đầu chạy được, để trợ lý không chậm thêm.
export async function withFallback(prefer, list, orderFn, run, max = 3) {
  const tried = new Set();
  let last;
  for (const model of prefer) {
    if (tried.size >= max) break;
    tried.add(model);
    try { return await run(model); } catch (e) { last = e; if (!tryNext(e.message)) throw e; }
  }
  for (const model of orderFn(prefer, await list())) {
    if (tried.size >= max) break;
    if (tried.has(model)) continue;
    tried.add(model);
    try { return await run(model); } catch (e) { last = e; if (!tryNext(e.message)) throw e; }
  }
  throw last || new Error('không còn mô hình');
}
