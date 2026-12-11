// Tự chọn mô hình AI còn chạy khi Groq/Gemini tắt mô hình cũ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { order, groqVisionOrder, groqTextOrder, geminiOrder, groqModels, geminiModels, withFallback, tryNext } from '../app/services/ai.models.js';
import { groqRead, geminiRead } from '../scripts/cap-nhat-xang.js';

const res = (body, ok = true, status = 200) => ({ ok, status, json: async () => body, text: async () => JSON.stringify(body) });

test('thứ tự mô hình: ưu tiên còn bật trước, rồi mô hình cùng loại mới', () => {
  assert.deepEqual(order(['a', 'b'], [], () => true), ['a', 'b']); // không lấy được danh sách: thử như cũ
  const ids = ['qwen/qwen3.8-27b', 'meta-llama/llama-4-maverick-17b-128e-instruct', 'meta-llama/llama-5-vision-90b', 'whisper-large-v3', 'openai/gpt-oss-20b'];
  assert.deepEqual(groqVisionOrder(['cu/da-tat', 'qwen/qwen3.8-27b'], ids), ['qwen/qwen3.8-27b', 'meta-llama/llama-5-vision-90b', 'meta-llama/llama-4-maverick-17b-128e-instruct']);
  assert.ok(!groqTextOrder(['x'], ids).includes('whisper-large-v3'));
  assert.deepEqual(geminiOrder(['gemini-flash-latest'], ['gemini-flash-latest', 'gemini-3.0-flash', 'gemini-2.5-flash-preview-tts', 'gemini-pro-latest']), ['gemini-flash-latest', 'gemini-3.0-flash']);
});

test('đọc danh sách mô hình từ API, lỗi thì trả rỗng', async () => {
  assert.deepEqual(await groqModels('k', async () => res({ data: [{ id: 'a' }, { id: 'b', active: false }] })), ['a']);
  assert.deepEqual(await geminiModels('k', async () => res({ models: [{ name: 'models/gemini-x-flash', supportedGenerationMethods: ['generateContent'] }, { name: 'models/embed', supportedGenerationMethods: ['embedContent'] }] })), ['gemini-x-flash']);
  assert.deepEqual(await groqModels('k', async () => res({}, false, 401)), []);
});

test('withFallback: mô hình đầu chạy được thì không hỏi danh sách; tắt thì sang mô hình khác', async () => {
  let listed = 0;
  assert.equal(await withFallback(['a'], async () => { listed++; return []; }, order, async (m) => m), 'a');
  assert.equal(listed, 0);
  const out = await withFallback(['cu'], async () => ['cu', 'moi'], (p, ids) => order(p, ids, () => true), async (m) => { if (m === 'cu') throw new Error('HTTP 404 model decommissioned'); return m; });
  assert.equal(out, 'moi');
  await assert.rejects(withFallback(['a', 'b'], async () => [], order, async () => { throw new Error('JSON hỏng'); }), /JSON hỏng/); // lỗi khác: dừng ngay
  assert.ok(tryNext('HTTP 503') && tryNext('HTTP 400 model_decommissioned') && !tryNext('Unexpected token'));
});

test('xăng: Groq tắt hết mô hình viết sẵn thì tự dùng mô hình xem ảnh mới có', async () => {
  const calls = [];
  const fetchFn = async (url, o = {}) => {
    if (url.endsWith('/models')) return res({ data: [{ id: 'meta-llama/llama-5-vision-90b' }, { id: 'openai/gpt-oss-20b' }] });
    const model = JSON.parse(o.body).model; calls.push(model);
    if (model !== 'meta-llama/llama-5-vision-90b') return res({}, false, 404);
    return res({ choices: [{ message: { content: '{"vung1":18580,"vung2":18950,"ten_dong":"Xăng E10 RON 95 Mức 3"}' } }] });
  };
  const r = await groqRead(Buffer.from('x'), { key: 'k', fetchFn });
  assert.equal(r.v1, 18580);
  assert.deepEqual(calls, ['meta-llama/llama-5-vision-90b']); // mô hình viết sẵn đã tắt nên không có trong danh sách
});

test('xăng: Gemini quá tải mãi thì sang mô hình flash khác', async () => {
  const fetchFn = async (url) => {
    if (url.includes('/models?')) return res({ models: [{ name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-flash-lite-latest', supportedGenerationMethods: ['generateContent'] }] });
    if (url.includes('gemini-flash-latest:')) return res({}, false, 503);
    return res({ candidates: [{ content: { parts: [{ text: '{"vung1":18580,"vung2":18950,"ten_dong":"Xăng E10 RON 95 Mức 3"}' }] } }] });
  };
  const r = await geminiRead(Buffer.from('x'), { key: 'k', fetchFn, wait: async () => {} });
  assert.equal(r.v2, 18950);
});
