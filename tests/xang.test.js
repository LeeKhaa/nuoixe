import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groqRead, addHistory, aiRead, latestNotice, notices, previousOf, priceImage, parseOcr, verify, record, get, geminiRead } from '../scripts/cap-nhat-xang.js';

const LIST = `<a href="/ndi/thong-cao-bao-chi/petrolimex-dieu-chinh-gia-xang-dau-tu-15-gio-00-phut-ngay-26-11-2026.html">a</a>
<a href="/ndi/thong-cao-bao-chi/petrolimex-dieu-chinh-gia-xang-dau-tu-15-gio-00-phut-ngay-3-12-2026.html">b</a>
<a href="/ndi/thong-cao-bao-chi/petrolimex-dieu-chinh-gia-xang-dau-tu-15-gio-00-phut-ngay-19-11-2026.html">c</a>`;

test('xăng: chọn thông cáo mới nhất', () => {
  const n = latestNotice(LIST);
  assert.equal(n.effective, '2026-12-03T15:00');
  assert.match(n.url, /^https:\/\/www\.petrolimex\.com\.vn\/ndi\/.*3-12-2026\.html$/);
  assert.equal(latestNotice('<p>không có</p>'), null);
});

test('xăng: lấy ảnh bảng giá sau "mức giá mới như sau"', () => {
  const html = '<img src="//x/logo.jpg"><p>Petrolimex điều chỉnh mức giá mới như sau:</p><p><img alt="" src="//files.petrolimex.com.vn/jpgs/a/b/2026-12-03.jpg"></p>';
  assert.equal(priceImage(html), 'https://files.petrolimex.com.vn/jpgs/a/b/2026-12-03.jpg');
  assert.equal(priceImage('<img src="/a.jpg">'), null);
  // 24/12/2026: logo nhỏ chen trước bảng giá
  const moi = '<head><meta name="description" content="… mức giá mới như sau:"></head><body><header><img src="//files.petrolimex.com.vn/images/x/y/petrolimex-s256.png.webp"></header><p>mức giá mới như sau:</p><img src="https://files.petrolimex.com.vn/images/x/y/petrolimex-s256.png.webp"><img src="https://files.petrolimex.com.vn/images/x/y/bang-gia-24-12.jpg.webp">';
  assert.equal(priceImage(moi), 'https://files.petrolimex.com.vn/images/x/y/bang-gia-24-12.jpg.webp');
});

test('xăng: đọc chữ OCR, bỏ RON 95-V', () => {
  const ocr = 'Mặt hàng Vùng 1 Vùng 2\nXăng RON 95-V 22.180 22.620\nXăng E10 RON 95-Ill 21.050 21.470\nXăng E5 RON 92-II 20.310 20.710';
  assert.deepEqual({ ...parseOcr(ocr), line: undefined }, { v1: 21050, v2: 21470, line: undefined });
  assert.equal(parseOcr('Xăng RON 95-V 22.180 22.620'), null);
  assert.equal(parseOcr('Xăng E10 RON 95-III 21.050'), null);
});

test('xăng: chỉ đạt khi hai cách đọc khớp và số hợp lý', () => {
  const ok = { v1: 21050, v2: 21470 };
  assert.deepEqual(verify({ ocr: ok, ai: { ...ok }, previous: { price: 20000, example: true } }), []);
  assert.deepEqual(verify({ ocr: ok, ai: { ...ok }, previous: { price: 20800, example: false } }), []);
  assert.match(verify({ ocr: ok, ai: { v1: 21500, v2: 21470 }, previous: null }).join(), /không khớp/);
  assert.match(verify({ ocr: null, ai: ok, previous: null }).join(), /OCR/);
  assert.match(verify({ ocr: ok, ai: null, previous: null }).join(), /Gemini, Groq/);
  assert.match(verify({ ocr: { v1: 2105, v2: 2147 }, ai: { v1: 2105, v2: 2147 } }).join(), /ngoài khoảng/);
  assert.match(verify({ ocr: { v1: 21050, v2: 20000 }, ai: { v1: 21050, v2: 20000 } }).join(), /vùng 2/);
  assert.match(verify({ ocr: ok, ai: { ...ok }, previous: { price: 17000, example: false } }).join(), /đổi quá/);
});

test('xăng: bản ghi có nguồn và ngày', () => {
  const r = record({ v1: 21050, v2: 21470, notice: { url: 'https://x', effective: '2026-12-03T15:00' }, today: '2026-12-06' });
  assert.equal(r.ron95.price, 21050);
  assert.equal(r.ron95.example, false);
  assert.deepEqual(r.ron95.source, { name: 'Petrolimex', url: 'https://x', accessed: '2026-12-06' });
});

test('xăng: giữ kỳ trước khi có kỳ mới, bỏ qua số ví dụ', () => {
  assert.deepEqual(notices(LIST).map((n) => n.effective), ['2026-12-03T15:00', '2026-11-26T15:00', '2026-11-19T15:00']);
  const old = { price: 19050, priceRegion2: 19430, effective: '2026-11-26T15:00', example: false, source: { url: 'https://y' } };
  const prev = previousOf(old);
  assert.deepEqual(prev, { price: 19050, priceRegion2: 19430, effective: '2026-11-26T15:00', url: 'https://y' });
  const r = record({ v1: 18580, v2: 18950, notice: { url: 'https://x', effective: '2026-12-03T15:00' }, today: '2026-12-06', previous: prev });
  assert.equal(r.ron95.previous.price, 19050);
  assert.equal(previousOf({ ...old, example: true }), null);
  assert.equal('previous' in record({ v1: 1, v2: 1, notice: { url: '', effective: '' }, today: '' }).ron95, false);
});

test('xăng: tải lại khi lỗi mạng', async () => {
  let n = 0;
  const fetchFn = async () => { if (++n < 3) throw new Error('timeout'); return { status: 200, text: async () => 'ok' }; };
  assert.equal((await get('u', { fetchFn, wait: async () => {} })).body, 'ok');
  await assert.rejects(get('u', { tries: 2, fetchFn: async () => { throw new Error('x'); }, wait: async () => {} }), /Không tải được/);
});

test('xăng: đọc JSON từ Gemini', async () => {
  const fetchFn = async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"vung1": "21.050", "vung2": 21470, "ten_dong": "Xăng E10 RON 95-III"}' }] } }] }) });
  assert.deepEqual(await geminiRead(Buffer.from('x'), { key: 'k', fetchFn }), { v1: 21050, v2: 21470, row: 'Xăng E10 RON 95-III' });
  await assert.rejects(geminiRead(Buffer.from('x'), { key: '' }), /GEMINI_API_KEY/);
});

test('xăng: bảng thật 03/12/2026 (OCR psm 4) → dòng Mức 3, không lấy Mức 5', () => {
  const ocr = `Mặt hàng (Đã bao gồm thué| Vùng 1 Vùng 2
Xăng E10 RON 95 Mức 5 Déngllit 20.880 21.290
Xăng E10 RON 95 Mức 3 Déngllit 18.580 18.950
Xăng E5 RON 92 Mức 2 Déngllit 17.840 18.190
Điêzen 0,001S Mức 5 Déng/lit 26.880 27.410`;
  const r = parseOcr(ocr);
  assert.deepEqual([r.v1, r.v2], [18580, 18950]);
  // Nhãn mức bị OCR đọc sai (psm 6: "MứcSB") → không đoán
  assert.equal(parseOcr('|XăngE10RON95MứcSB | Đồnglit | 20880 | 21290 |'), null);
});

test('xăng: Gemini bận thì thử lại', async () => {
  let n = 0;
  const fetchFn = async () => (++n < 2 ? { ok: false, status: 503 } : { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"vung1":18580,"vung2":18950}' }] } }] }) });
  assert.equal((await geminiRead(Buffer.from('x'), { key: 'k', fetchFn, wait: async () => {} })).v1, 18580);
  await assert.rejects(geminiRead(Buffer.from('x'), { key: 'k', fetchFn: async () => ({ ok: false, status: 400 }), wait: async () => {} }), /400/);
});

test('xăng: Gemini lỗi thì đọc ảnh bằng Groq', async () => {
  const log = () => {};
  const ok = { v1: 18580, v2: 18950, row: 'x' };
  assert.equal((await aiRead(Buffer.from('x'), { gemini: async () => { throw new Error('timeout'); }, groq: async () => ok, log })).by, 'Groq');
  assert.equal((await aiRead(Buffer.from('x'), { gemini: async () => ok, groq: async () => { throw new Error('no'); }, log })).by, 'Gemini');
  assert.equal(await aiRead(Buffer.from('x'), { gemini: async () => { throw new Error('a'); }, groq: async () => { throw new Error('b'); }, log }), null);
});

test('lịch sử giá xăng: thêm kỳ mới, không trùng kỳ, mới nhất trước', () => {
  let h = addHistory(null, { effective: '2026-11-26T15:00', price: 19050, priceRegion2: 19430, url: 'a' });
  h = addHistory(h, { effective: '2026-12-03T15:00', price: 18580, priceRegion2: 18950, url: 'b' });
  h = addHistory(h, { effective: '2026-12-03T15:00', dau: 22000, dauRegion2: 22440 }); // ghi giá dầu không làm mất giá xăng
  assert.deepEqual(h.items[0], { effective: '2026-12-03T15:00', price: 18580, priceRegion2: 18950, url: 'b', dau: 22000, dauRegion2: 22440 });
  h = addHistory(h, { effective: '2026-12-03T15:00', price: 18580, priceRegion2: 18950, url: 'b' });
  assert.equal(h.items[0].dau, 22000);
  assert.deepEqual(h.items.map((x) => x.effective), ['2026-12-03T15:00', '2026-11-26T15:00']);
});

test('Groq: mô hình đã tắt (404) thì thử mô hình sau', async () => {
  const seen = [];
  const fetchFn = async (url, init) => {
    const m = JSON.parse(init.body).model; seen.push(m);
    if (m === 'cu') return new Response('{}', { status: 404 });
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"vung1":18580,"vung2":18950,"ten_dong":"x"}' } }] }), { status: 200 });
  };
  const r = await groqRead(Buffer.from('x'), { models: ['cu', 'moi'], key: 'k', fetchFn });
  assert.deepEqual(seen, ['cu', 'moi']);
  assert.equal(r.v1, 18580);
});

test('dầu: đọc đúng dòng DO 0,05S-II, không nhầm 0,001S; ghi dầu không đụng giá xăng', () => {
  const ocr = 'Xăng E10 RON 95 Mức 3 Déngllit 18.630 19.000\nĐiêzen 0,001S Mức 5 Déng/lit 24.450 24.930\nĐiêzen 0,05S Mức 2 Déng/lit 22.350 22.790\nDầu hỏa 2 - K Đồngflít 22.020 22.460';
  assert.deepEqual({ ...parseOcr(ocr, 'dau'), line: undefined }, { v1: 22350, v2: 22790, line: undefined });
  assert.equal(parseOcr(ocr).v1, 18630);
  assert.equal(parseOcr('Điêzen 0,001S Mức 5 Déng/lit 24.450 24.930', 'dau'), null);
  assert.equal(parseOcr('Diézen 0,001S Mức 5 Déngilit 24.280 24.760\nĐiêzen 0,058 Mức 2 Déngilit 22.180 22.620', 'dau').v1, 22180);
  assert.equal(parseOcr('Diézen 0,001 Mức 5 Déngllit 27.060 27.600\nDiézen 0,055 Mức 2 Déngilt 24.960 25.450', 'dau').v1, 24960);
  assert.equal(parseOcr('|Điêzen0/058Mức2 ¡ ĐồngHt | 22180 | 22.620 |', 'dau').v2, 22620);
  assert.equal(parseOcr('Điêzen00588Mức2 | Đồng | 22350 [| 22/790 _', 'dau'), null, 'chữ mờ thì không đoán');
  assert.match(verify({ ocr: null, ai: { v1: 1, v2: 1 }, loai: 'dau' }).join(), /DO 0,05S-II/);
  const notice = { url: 'https://x', effective: '2026-12-24T15:00' };
  const r = record({ data: { ron95: { price: 18630 } }, loai: 'dau', v1: 22350, v2: 22790, notice, today: '2026-12-25' });
  assert.equal(r.ron95.price, 18630);
  assert.equal(r.dau.price, 22350);
  assert.match(r.dau.product, /0,05S/);
});
