// Cập nhật giá xăng E10 RON 95-III và dầu DO 0,05S-II từ thông cáo báo chí của Petrolimex vào data/xang.json.
//   node scripts/cap-nhat-xang.js          kiểm tra kỳ điều chỉnh mới nhất; có giá mới đã kiểm tra → ghi file
//   node scripts/cap-nhat-xang.js --do     chỉ dò (in nội dung nguồn), không ghi gì
//   node scripts/cap-nhat-xang.js --lich-su   đọc các kỳ cũ còn trên trang Petrolimex mà lịch sử chưa có (cùng cách kiểm tra OCR + AI)
//   node scripts/cap-nhat-xang.js --ky-truoc  đọc thêm kỳ liền trước kỳ đang dùng (để hiện mức tăng/giảm), chạy 1 lần khi file chưa có "previous"
//
// Bảng giá trong thông cáo là ẢNH, nên đọc bằng 2 cách độc lập: OCR Tesseract và Gemini (đọc ảnh).
// Chỉ ghi khi hai cách ra CÙNG số và số qua kiểm tra (khoảng hợp lý, vùng 2 ≥ vùng 1, không đổi quá 15%).
// Không chắc → không ghi, thoát mã 2 kèm lý do (Action mở Issue báo chủ web). Web không bao giờ hiện số chưa kiểm tra.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { groqModels, geminiModels, groqVisionOrder, geminiOrder, tryNext } from '../app/services/ai.models.js';

const SITE = 'https://www.petrolimex.com.vn';
const LIST = `${SITE}/ndi/thong-cao-bao-chi.html`;
const FILE = new URL('../data/xang.json', import.meta.url);
const UA = 'Mozilla/5.0 (compatible; CamNangXeVietBot/1.0; +https://camnangxeviet.com/gioi-thieu)';
export const LIMITS = { min: 15000, max: 40000, maxChange: 0.15, maxGap: 3000 };

// Thử lại 4 lần (chờ 5, 15, 30 giây): trang Petrolimex đôi khi không phản hồi
export async function get(url, { tries = 4, fetchFn = fetch, binary = false, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetchFn(url, { headers: { 'user-agent': UA, 'accept-language': 'vi' }, signal: AbortSignal.timeout(30000) });
      if (r.status >= 500) throw new Error(`HTTP ${r.status}`);
      if (r.status !== 200) return { status: r.status, body: '' };
      return { status: r.status, body: binary ? Buffer.from(await r.arrayBuffer()) : await r.text() };
    } catch (e) { last = e; if (i < tries - 1) await wait([5000, 15000, 30000][i]); }
  }
  throw new Error(`Không tải được ${url}: ${last?.cause?.code || last?.message}`);
}

// Link thông cáo "…dieu-chinh-gia-xang-dau-tu-15-gio-00-phut-ngay-03-12-2026.html" → kỳ mới nhất + thời điểm áp dụng
export function latestNotice(html) { return notices(html)[0] || null; }

// Mọi kỳ điều chỉnh có trên trang danh sách, mới nhất trước
export function notices(html) {
  const links = [...new Set(html.match(/\/ndi\/thong-cao-bao-chi\/petrolimex-dieu-chinh-gia-xang-dau-tu-\d{1,2}-gio-\d{1,2}-phut-ngay-\d{1,2}-\d{1,2}-\d{4}[^"'\s]*?\.html/g) || [])];
  const parsed = links.map((url) => {
    const [, h, mi, d, mo, y] = url.match(/tu-(\d{1,2})-gio-(\d{1,2})-phut-ngay-(\d{1,2})-(\d{1,2})-(\d{4})/);
    const p = (n) => String(n).padStart(2, '0');
    return { url: SITE + url, effective: `${y}-${p(mo)}-${p(d)}T${p(h)}:${p(mi)}` };
  });
  return parsed.sort((a, b) => b.effective.localeCompare(a.effective));
}

// Ảnh bảng giá: các ảnh sau câu "mức giá mới như sau" trong thân bài, bỏ logo/biểu tượng
const LOGO = /logo|icon|avatar|sprite|banner|[-_]s\d{2,3}\.(?:png|jpe?g|webp)/i;
// Chỉ tìm trong <body>: 24/12/2026 mô tả trang (meta trong <head>) cũng chứa câu "mức giá mới như sau"
export function priceImages(html) {
  const b = Math.max(0, html.search(/<body[\s>]/i));
  const k = html.slice(b).search(/mức giá mới như sau/i);
  const i = k < 0 ? -1 : b + k;
  if (i < 0) return [];
  const abs = (u) => (u.startsWith('//') ? `https:${u}` : u.startsWith('/') ? SITE + u : u);
  const all = [...html.slice(i, i + 12000).matchAll(/<img[^>]+src="([^"]+\.(?:jpe?g|png|webp))"/gi)].map((m) => abs(m[1]));
  return [...new Set(all.filter((u) => !LOGO.test(u.split('/').pop())))];
}
export const priceImage = (html) => priceImages(html)[0] || null;

const toNum = (s) => Number(String(s).replace(/[.,\s]/g, ''));

// Hai dòng cần đọc trong bảng giá. Bảng có cả "E10 RON 95 Mức 5" và "Điêzen 0,001S Mức 5" giá cao hơn,
// nên bắt buộc thấy rõ mức (Mức 3 / -III, 0,05S Mức 2 / -II); không chắc thì trả null (thà không cập nhật còn hơn lấy nhầm dòng).
export const LOAI = {
  ron95: {
    ten: 'RON 95-III', product: 'Xăng E10 RON 95 Mức 3 (RON 95-III)',
    dong: /E\s?1\s?0/i, muc: /95\s*(M[ứưu]c\s*3\b|[-–]\s*(III|Ill|lll|IIl|lIl)\b)/i,
  },
  dau: { // OCR hay đọc "0,05S" thành "0,058", "0/058", "0,055"
    ten: 'DO 0,05S-II', product: 'Dầu điêzen 0,05S Mức 2 (DO 0,05S-II)',
    dong: /[ĐD]i[êeéèẽ]\s?[zs]en|\bDO\b/i, muc: /0[.,/]\s?05\s?[S85]\s*(M[ứưu]c\s*2\b|[-–]\s*(II|ll|Il|lI)\b)/i,
  },
};
const PROMPT = Object.fromEntries(Object.entries({
  ron95: '"Xăng E10 RON 95 Mức 3" (còn gọi RON 95-III). KHÔNG lấy dòng "E10 RON 95 Mức 5", không lấy RON 92',
  dau: '"Điêzen 0,05S Mức 2" (còn gọi DO 0,05S-II). KHÔNG lấy dòng "Điêzen 0,001S Mức 5", không lấy dầu hỏa, mazut',
}).map(([k, dong]) => [k, `Ảnh là bảng giá bán lẻ xăng dầu của Petrolimex. Đọc đúng dòng ${dong}. Trả JSON {"vung1": số nguyên đồng/lít, "vung2": số nguyên đồng/lít, "ten_dong": "tên dòng đúng như trong ảnh"}. Không đoán; không đọc được thì trả {"vung1": null, "vung2": null}.`]));

// Từ chữ OCR → 2 số đầu tiên dạng 23.450 / 23450 sau tên dòng = vùng 1, vùng 2
export function parseOcr(ocr, loai = 'ron95') {
  const lines = String(ocr).split(/\r?\n/).map((l) => l.replace(/\s+/g, ' '));
  const { dong, muc: LEVEL } = LOAI[loai];
  const found = lines.filter((l) => dong.test(l) && LEVEL.test(l));
  if (found.length !== 1) return null;
  const line = found[0];
  const rest = line.slice(line.search(LEVEL)).replace(LEVEL, ' ');
  const nums = (rest.match(/(?<![\d.,])\d{2}[.,]?\s?\d{3}(?![\d.,])/g) || []).map(toNum);
  return nums.length >= 2 ? { v1: nums[0], v2: nums[1], line: line.trim() } : null;
}

// Phóng to 3 lần, chuyển xám rồi mới OCR: ảnh gốc nhỏ, chữ dính nhau thì Tesseract đọc sót dòng
function ocrImage(buf, psm = '6') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xang-'));
  const file = path.join(dir, 'bang-gia.jpg'), big = path.join(dir, 'bang-gia.png');
  fs.writeFileSync(file, buf);
  let src = file;
  try { execFileSync('convert', [file, '-resize', '300%', '-colorspace', 'Gray', '-sharpen', '0x1', big], { timeout: 60000 }); src = big; } catch { /* không có ImageMagick: OCR ảnh gốc */ }
  return execFileSync('tesseract', [src, 'stdout', '-l', 'vie+eng', '--psm', psm], { encoding: 'utf8', timeout: 60000 });
}

// Gemini đọc ảnh, trả JSON. Chỉ là một trong hai cách đọc: số phải khớp OCR mới được dùng.
// Mô hình bận (429/5xx) thì chờ rồi thử lại; vẫn bận hoặc đã tắt (404) thì sang mô hình flash khác còn chạy.
export const GEMINI_VISION = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
export async function geminiRead(buf, opts = {}) {
  const { tries = 3, wait = (ms) => new Promise((r) => setTimeout(r, ms)), key = process.env.GEMINI_API_KEY, fetchFn = fetch } = opts;
  if (!key) throw new Error('chưa có GEMINI_API_KEY');
  const models = opts.models || (process.env.GEMINI_VISION_MODEL ? [process.env.GEMINI_VISION_MODEL]
    : geminiOrder(GEMINI_VISION, await geminiModels(key, fetchFn)).slice(0, 4));
  let last;
  for (const model of models) {
    for (let i = 1; ; i++) {
      try { return await geminiOnce(buf, { ...opts, key, fetchFn, model }); } catch (e) {
        last = e;
        if (!tryNext(e.message)) throw e; // lỗi khác (khóa sai, JSON hỏng): dừng
        if (/HTTP (429|5\d\d)|timeout|aborted/i.test(e.message) && i < tries) { await wait(20000 * i); continue; } // bận: chờ rồi thử lại
        console.log(`Gemini ${model}: ${e.message}, thử mô hình khác`);
        break;
      }
    }
  }
  throw last;
}

async function geminiOnce(buf, { key, model, fetchFn, loai = 'ron95' }) {
  const r = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(120000),
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/jpeg', data: buf.toString('base64') } }, { text: PROMPT[loai] }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
  });
  if (!r.ok) throw new Error(`Gemini HTTP ${r.status}`);
  const data = await r.json();
  const raw = (data.candidates?.[0]?.content?.parts || []).map((p) => (p.thought ? '' : p.text || '')).join('');
  const j = JSON.parse(raw.replace(/^```(?:json)?|```$/g, '').trim());
  return { v1: j.vung1 == null ? null : toNum(j.vung1), v2: j.vung2 == null ? null : toNum(j.vung2), row: j.ten_dong || '' };
}

// Gemini bận hoặc lỗi thì đọc ảnh bằng Groq (mô hình xem được ảnh). Vẫn chỉ là cách đọc thứ hai, phải khớp OCR.
// Groq hay bỏ mô hình cũ (llama-4-scout tắt 17/07/2026, qwen3.6 tắt 14/09/2026): hỏi Groq danh sách mô hình đang bật,
// thử mô hình ưu tiên còn bật rồi tới mô hình xem ảnh mới có; mô hình nào báo lỗi (tắt, không nhận ảnh, bận) thì sang mô hình sau.
export const GROQ_VISION = ['qwen/qwen3.8-27b', 'meta-llama/llama-4-maverick-17b-128e-instruct'];
export async function groqRead(buf, { models, key = process.env.GROQ_API_KEY, fetchFn = fetch, ...o } = {}) {
  if (!key) throw new Error('chưa có GROQ_API_KEY');
  const list = models || (process.env.GROQ_VISION_MODEL ? [process.env.GROQ_VISION_MODEL]
    : groqVisionOrder(GROQ_VISION, await groqModels(key, fetchFn)).slice(0, 5));
  if (!list.length) throw new Error('Groq không còn mô hình xem ảnh');
  let last;
  for (const model of list) {
    try { return await groqOnce(buf, { ...o, key, fetchFn, model }); } catch (e) { last = e; if (!tryNext(e.message)) throw e; console.log(`Groq ${model}: ${e.message}, thử mô hình khác`); }
  }
  throw last;
}
async function groqOnce(buf, { key, model, fetchFn, loai = 'ron95' }) {
  const r = await fetchFn('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(90000),
    body: JSON.stringify({ model, temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT[loai] }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${buf.toString('base64')}` } }] }] }),
  });
  if (!r.ok) throw new Error(`Groq HTTP ${r.status}`);
  const j = JSON.parse((await r.json()).choices?.[0]?.message?.content || '{}');
  return { v1: j.vung1 == null ? null : toNum(j.vung1), v2: j.vung2 == null ? null : toNum(j.vung2), row: j.ten_dong || '' };
}

export async function aiRead(buf, { gemini = geminiRead, groq = groqRead, log = console.log, loai = 'ron95' } = {}) {
  try { return { ...(await gemini(buf, { loai })), by: 'Gemini' }; } catch (e) { log('Gemini lỗi:', e.message); }
  try { return { ...(await groq(buf, { loai })), by: 'Groq' }; } catch (e) { log('Groq lỗi:', e.message); }
  return null;
}

// Kiểm tra số trước khi ghi. Trả danh sách lý do không đạt (rỗng = đạt).
export function verify({ ocr, ai, previous, loai = 'ron95' }) {
  const e = [];
  if (!ocr) e.push(`OCR không tìm thấy dòng ${LOAI[loai].ten} có đủ 2 giá`);
  if (!ai || ai.v1 == null) e.push('AI (Gemini, Groq) không đọc được giá');
  if (ocr && ai && ai.v1 != null && (ocr.v1 !== ai.v1 || ocr.v2 !== ai.v2)) e.push(`hai cách đọc không khớp: OCR ${ocr.v1}/${ocr.v2}, ${ai.by || 'AI'} ${ai.v1}/${ai.v2}`);
  const v = ocr || ai;
  if (v && v.v1 != null) {
    if (v.v1 < LIMITS.min || v.v1 > LIMITS.max) e.push(`giá vùng 1 ${v.v1} ngoài khoảng ${LIMITS.min}–${LIMITS.max}`);
    if (!(v.v2 >= v.v1 && v.v2 - v.v1 <= LIMITS.maxGap)) e.push(`giá vùng 2 ${v.v2} bất thường so với vùng 1 ${v.v1}`);
    if (previous && !previous.example && previous.price && Math.abs(v.v1 / previous.price - 1) > LIMITS.maxChange) e.push(`giá đổi quá ${LIMITS.maxChange * 100}% so với ${previous.price}`);
  }
  return e;
}

// Kỳ trước để web hiện mức tăng/giảm. Chỉ giữ khi là giá thật đã kiểm tra.
export function previousOf(ron95) {
  if (!ron95 || ron95.example || !ron95.price || !ron95.effective) return null;
  return { price: ron95.price, priceRegion2: ron95.priceRegion2, effective: ron95.effective, url: ron95.source?.url };
}

// Lịch sử giá: mỗi kỳ điều chỉnh 1 dòng (price = xăng, dau = dầu DO 0,05S-II), mới nhất trước, không trùng kỳ.
// Kỳ đã có thì gộp thêm, để ghi giá xăng không làm mất giá dầu và ngược lại.
export const HISTORY = 'data/lich-su-xang.json';
export function addHistory(hist, item) {
  const cu = hist?.items || [];
  const items = cu.filter((x) => x.effective !== item.effective);
  items.push({ ...cu.find((x) => x.effective === item.effective), ...item });
  items.sort((a, b) => b.effective.localeCompare(a.effective));
  return {
    note: 'Lịch sử giá xăng E10 RON 95-III và dầu DO 0,05S-II (dau) theo từng kỳ điều chỉnh, ghi tự động bởi scripts/cap-nhat-xang.js từ thông cáo Petrolimex. Bắt đầu lưu từ kỳ 26/11/2026.',
    items,
  };
}
function saveHistory(item) {
  const hist = fs.existsSync(HISTORY) ? JSON.parse(fs.readFileSync(HISTORY, 'utf8')) : null;
  fs.writeFileSync(HISTORY, JSON.stringify(addHistory(hist, item), null, 2) + '\n');
}

const NOTE = 'Cập nhật tự động mỗi ngày bởi scripts/cap-nhat-xang.js (GitHub Actions) từ thông cáo báo chí Petrolimex. Không sửa tay trừ khi tắt cập nhật tự động.';
const banGhi = (loai, { v1, v2, notice, today, previous }) => ({
  price: v1, example: false, product: LOAI[loai].product, region: 'Vùng 1', priceRegion2: v2,
  effective: notice.effective,
  source: { name: 'Petrolimex', url: notice.url, accessed: today },
  ...(previous ? { previous } : {}),
});
// Ghi giá mới của một loại (ron95 | dau), giữ nguyên loại kia
export const record = ({ data = {}, loai = 'ron95', ...r }) => ({ ...data, note: NOTE, [loai]: banGhi(loai, r) });

async function probe() {
  const n = latestNotice((await get(LIST)).body);
  console.log('Kỳ mới nhất:', n);
  if (!n) return;
  const page = (await get(n.url)).body;
  const bd = Math.max(0, page.search(/<body[\s>]/i)), k = page.slice(bd).search(/mức giá mới như sau/i), at = k < 0 ? -1 : bd + k;
  // In đoạn thông cáo quanh bảng giá (thẻ img/table giữ nguyên, bỏ script/style) để xem trang đổi cách trình bày ra sao
  console.log('--- Đoạn sau "mức giá mới như sau" ---\n' + (at < 0 ? '(không thấy câu này)' : page.slice(at, at + 6000).replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/\s+/g, ' ')));
  const imgs = priceImages(page);
  console.log('Ảnh sau câu "mức giá mới như sau" (đã bỏ logo):', imgs);
  const img = imgs[0];
  if (!img) return;
  const buf = (await get(img, { binary: true })).body;
  fs.writeFileSync('bang-gia.jpg', buf); // Action tải lên làm artifact để người xem đối chiếu
  for (const psm of ['4', '6']) {
    try { const o = ocrImage(buf, psm); console.log(`--- OCR psm ${psm} ---\n${o}\n--- đọc được:`, parseOcr(o), parseOcr(o, 'dau')); } catch (e) { console.log('OCR lỗi:', e.message); }
  }
  const gk = process.env.GEMINI_API_KEY, qk = process.env.GROQ_API_KEY;
  if (gk) for (const model of geminiOrder(GEMINI_VISION, await geminiModels(gk)).slice(0, 4)) { try { console.log(`Gemini ${model}:`, await geminiOnce(buf, { key: gk, model, fetchFn: fetch })); } catch (e) { console.log(`Gemini ${model} lỗi:`, e.message); } }
  if (qk) for (const model of groqVisionOrder(GROQ_VISION, await groqModels(qk)).slice(0, 5)) { try { console.log(`Groq ${model}:`, await groqOnce(buf, { key: qk, model, fetchFn: fetch })); } catch (e) { console.log(`Groq ${model} lỗi:`, e.message); } }
}

// Đọc giá trong ảnh bảng giá của một kỳ bằng 2 cách; không khớp hoặc bất thường thì ném lỗi
async function readNotice(notice, prev, loai = 'ron95', aiOpts = {}) {
  const imgs = priceImages((await get(notice.url)).body);
  if (!imgs.length) throw Object.assign(new Error(`Không thấy ảnh bảng giá trong ${notice.url}`), { code: 2 });
  // Thử từng ảnh (tối đa 3): ảnh nào OCR thấy dòng cần đọc thì dùng; không ảnh nào thấy thì để AI đọc ảnh đầu
  let img = imgs[0], buf = null, ocr = null, ai = null;
  for (const u of imgs.slice(0, 3)) {
    const b = (await get(u, { binary: true })).body;
    buf ||= b;
    for (const psm of ['4', '6']) {
      try { const o = ocrImage(b, psm); ocr = parseOcr(o, loai); console.log(`OCR ${u.split('/').pop()} psm ${psm}:`, ocr || o.slice(0, 800)); } catch (e) { console.log('OCR lỗi:', e.message); }
      if (ocr) break;
    }
    if (ocr) { img = u; buf = b; break; }
  }
  ai = await aiRead(buf, { loai, ...aiOpts });
  console.log('AI đọc ảnh:', ai);
  const errors = verify({ ocr, ai, previous: prev, loai });
  if (errors.length) throw Object.assign(new Error(`Kỳ ${notice.effective}: chưa cập nhật giá ${LOAI[loai].ten} vì ${errors.join('; ')}. Ảnh: ${img} · Thông cáo: ${notice.url}`), { code: 2 });
  return ocr;
}

// Bổ sung kỳ liền trước kỳ đang dùng (một lần), cùng cách kiểm tra như kỳ mới
async function fillPrevious() {
  const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
  const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const cur = data.ron95;
  if (cur.example) throw new Error('Giá đang dùng là số ví dụ, chưa có kỳ trước để so.');
  if (cur.previous) { console.log('Đã có kỳ trước:', cur.previous); out('changed', 'false'); return; }
  const before = notices((await get(LIST)).body).find((n) => n.effective < cur.effective);
  if (!before) throw Object.assign(new Error(`Không thấy kỳ nào trước ${cur.effective} trên trang Petrolimex.`), { code: 2 });
  console.log(`Kỳ trước: ${before.effective} ${before.url}`);
  const r = await readNotice(before, cur);
  data.ron95.previous = { price: r.v1, priceRegion2: r.v2, effective: before.effective, url: before.url };
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
  saveHistory({ effective: before.effective, price: r.v1, priceRegion2: r.v2, url: before.url });
  console.log(`Đã thêm kỳ trước: ${r.v1} đ/lít từ ${before.effective}.`);
  out('changed', 'true');
  out('summary', `thêm kỳ trước ${r.v1.toLocaleString('vi-VN')} đ/lít (${before.effective.replace('T', ' ')})`);
}

// Đọc bù các kỳ cũ còn trên trang danh sách của Petrolimex. Kỳ nào không qua kiểm tra thì bỏ qua (không ghi số chưa chắc).
async function fillHistory() {
  const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
  const hist = fs.existsSync(HISTORY) ? JSON.parse(fs.readFileSync(HISTORY, 'utf8')) : { items: [] };
  const have = new Set(hist.items.map((i) => i.effective));
  const list = notices((await get(LIST)).body).filter((n) => !have.has(n.effective));
  let added = 0;
  for (const n of list) {
    // Kỳ đã biết gần nhất để kiểm tra mức đổi không quá ngưỡng
    const near = hist.items.slice().sort((a, b) => Math.abs(Date.parse(a.effective) - Date.parse(n.effective)) - Math.abs(Date.parse(b.effective) - Date.parse(n.effective)))[0];
    if (added || list.indexOf(n)) await new Promise((r) => setTimeout(r, 30000)); // nghỉ 30 giây giữa các kỳ: AI miễn phí giới hạn lượt/phút
    try {
      const r = await readNotice(n, near ? { price: near.price } : null);
      saveHistory({ effective: n.effective, price: r.v1, priceRegion2: r.v2, url: n.url });
      hist.items.push({ effective: n.effective, price: r.v1 });
      added++;
      console.log(`Thêm kỳ ${n.effective}: ${r.v1}/${r.v2}`);
    } catch (e) { console.log(`Bỏ qua kỳ ${n.effective}: ${e.message}`); }
  }
  console.log(`Đã thêm ${added} kỳ.`);
  out('changed', String(added > 0));
  if (added) out('summary', `thêm ${added} kỳ cũ vào lịch sử`);
}

// Đọc bù giá dầu cho các kỳ đã có giá xăng. Đi từ mới về cũ để luôn có kỳ sát bên mà so mức đổi.
// Quá 10 phút thì dừng, ghi những kỳ đã đọc (việc bị huỷ ở phút 20 là mất hết); chạy lại sẽ đọc tiếp phần còn thiếu.
const HET_GIO = 10 * 60e3;
const nhanh = { gemini: (buf, o) => geminiRead(buf, { ...o, tries: 1 }) }; // Gemini bận thì sang Groq ngay, không chờ
async function fillDau() {
  const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
  const { items } = JSON.parse(fs.readFileSync(HISTORY, 'utf8'));
  const het = Date.now() + HET_GIO;
  let added = 0, near = null, lan = 0;
  for (const i of items) {
    if (i.dau) { near = { price: i.dau }; continue; }
    if (Date.now() > het) { console.log('Hết giờ, các kỳ còn lại để lượt sau.'); break; }
    if (lan++) await new Promise((r) => setTimeout(r, 15000)); // AI miễn phí giới hạn lượt/phút
    try {
      const r = await readNotice(i, near, 'dau', nhanh);
      saveHistory({ effective: i.effective, dau: r.v1, dauRegion2: r.v2 });
      near = { price: r.v1 };
      added++;
      console.log(`Thêm giá dầu kỳ ${i.effective}: ${r.v1}/${r.v2}`);
    } catch (e) { console.log(`Bỏ qua kỳ ${i.effective}: ${e.message}`); }
  }
  console.log(`Đã thêm giá dầu ${added} kỳ.`);
  out('changed', String(added > 0));
  if (added) out('summary', `thêm giá dầu ${added} kỳ cũ vào lịch sử`);
}

const vnd = (n) => n.toLocaleString('vi-VN');
const save = (data) => fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');

async function main() {
  const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
  let data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const list = notices((await get(LIST)).body), notice = list[0];
  if (!notice) throw Object.assign(new Error('Không tìm thấy thông cáo điều chỉnh giá nào trên trang Petrolimex (có thể trang đã đổi cấu trúc).'), { code: 2 });
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const done = [];
  const { ron95 } = data;
  if (ron95.example || ron95.effective !== notice.effective) {
    console.log(`Kỳ mới: ${notice.effective} ${notice.url}`);
    const r = await readNotice(notice, ron95);
    data = record({ data, ...r, notice, today, previous: previousOf(ron95) });
    save(data);
    saveHistory({ effective: notice.effective, price: r.v1, priceRegion2: r.v2, url: notice.url });
    done.push(`xăng ${vnd(r.v1)} đ/lít`);
  }
  // Giá dầu đọc riêng: chưa đọc được thì giữ giá dầu cũ, không cản giá xăng; lượt sau đọc lại
  if (data.dau?.effective !== notice.effective) {
    try {
      let previous = previousOf(data.dau);
      if (!previous && list[1]) { // lần đầu: đọc cả kỳ trước để có mức tăng/giảm
        const p = await readNotice(list[1], null, 'dau');
        previous = { price: p.v1, priceRegion2: p.v2, effective: list[1].effective, url: list[1].url };
      }
      const r = await readNotice(notice, previous, 'dau');
      data = record({ data, loai: 'dau', ...r, notice, today, previous });
      save(data);
      saveHistory({ effective: notice.effective, dau: r.v1, dauRegion2: r.v2 });
      done.push(`dầu ${vnd(r.v1)} đ/lít`);
    } catch (e) {
      if (!done.length) throw e;
      console.log(e.message);
    }
  }
  if (!done.length) console.log(`Giá không đổi (kỳ ${notice.effective}).`);
  else { console.log(`Đã cập nhật ${done.join(', ')} (vùng 1), từ ${notice.effective}.`); out('summary', `${done.join(', ')} từ ${notice.effective.replace('T', ' ')}`); }
  out('changed', String(done.length > 0));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  (process.argv.includes('--do') ? probe() : process.argv.includes('--ky-truoc') ? fillPrevious() : process.argv.includes('--lich-su') ? fillHistory() : process.argv.includes('--lich-su-dau') ? fillDau() : main()).catch((e) => {
    console.error(`Lỗi: ${e.message}`);
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `error<<EOF\n${e.message}\nEOF\n`);
    process.exit(e.code === 2 ? 2 : 1);
  });
}
