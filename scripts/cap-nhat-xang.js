// Cập nhật giá xăng E10 RON 95-III (vùng 1) từ thông cáo báo chí của Petrolimex vào data/xang.json.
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

// Từ chữ OCR: dòng "Xăng E10 RON 95 Mức 3" (= RON 95-III). Bảng có cả "E10 RON 95 Mức 5" giá cao hơn,
// nên bắt buộc thấy rõ "Mức 3" hoặc "-III"; không chắc thì trả null (thà không cập nhật còn hơn lấy nhầm dòng).
// → 2 số đầu tiên dạng 23.450 / 23450 = vùng 1, vùng 2
export function parseOcr(ocr) {
  const lines = String(ocr).split(/\r?\n/).map((l) => l.replace(/\s+/g, ' '));
  const LEVEL = /95\s*(M[ứưu]c\s*3\b|[-–]\s*(III|Ill|lll|IIl|lIl)\b)/i;
  const found = lines.filter((l) => /E\s?1\s?0/i.test(l) && LEVEL.test(l));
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

async function geminiOnce(buf, { key, model, fetchFn }) {
  const prompt = 'Ảnh là bảng giá bán lẻ xăng dầu của Petrolimex. Đọc đúng dòng "Xăng E10 RON 95 Mức 3" (còn gọi RON 95-III). KHÔNG lấy dòng "E10 RON 95 Mức 5", không lấy RON 92. Trả JSON {"vung1": số nguyên đồng/lít, "vung2": số nguyên đồng/lít, "ten_dong": "tên dòng đúng như trong ảnh"}. Không đoán; không đọc được thì trả {"vung1": null, "vung2": null}.';
  const r = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(120000),
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/jpeg', data: buf.toString('base64') } }, { text: prompt }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
  });
  if (!r.ok) throw new Error(`Gemini HTTP ${r.status}`);
  const data = await r.json();
  const raw = (data.candidates?.[0]?.content?.parts || []).map((p) => (p.thought ? '' : p.text || '')).join('');
  const j = JSON.parse(raw.replace(/^```(?:json)?|```$/g, '').trim());
  return { v1: j.vung1 == null ? null : toNum(j.vung1), v2: j.vung2 == null ? null : toNum(j.vung2), row: j.ten_dong || '' };
}

const PROMPT = 'Ảnh là bảng giá bán lẻ xăng dầu của Petrolimex. Đọc đúng dòng "Xăng E10 RON 95 Mức 3" (còn gọi RON 95-III). KHÔNG lấy dòng "E10 RON 95 Mức 5", không lấy RON 92. Trả JSON {"vung1": số nguyên đồng/lít, "vung2": số nguyên đồng/lít, "ten_dong": "tên dòng đúng như trong ảnh"}. Không đoán; không đọc được thì trả {"vung1": null, "vung2": null}.';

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
async function groqOnce(buf, { key, model, fetchFn }) {
  const r = await fetchFn('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(90000),
    body: JSON.stringify({ model, temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${buf.toString('base64')}` } }] }] }),
  });
  if (!r.ok) throw new Error(`Groq HTTP ${r.status}`);
  const j = JSON.parse((await r.json()).choices?.[0]?.message?.content || '{}');
  return { v1: j.vung1 == null ? null : toNum(j.vung1), v2: j.vung2 == null ? null : toNum(j.vung2), row: j.ten_dong || '' };
}

export async function aiRead(buf, { gemini = geminiRead, groq = groqRead, log = console.log } = {}) {
  try { return { ...(await gemini(buf)), by: 'Gemini' }; } catch (e) { log('Gemini lỗi:', e.message); }
  try { return { ...(await groq(buf)), by: 'Groq' }; } catch (e) { log('Groq lỗi:', e.message); }
  return null;
}

// Kiểm tra số trước khi ghi. Trả danh sách lý do không đạt (rỗng = đạt).
export function verify({ ocr, ai, previous }) {
  const e = [];
  if (!ocr) e.push('OCR không tìm thấy dòng RON 95-III có đủ 2 giá');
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

// Lịch sử giá xăng: mỗi kỳ điều chỉnh 1 dòng, mới nhất trước, không trùng kỳ.
export const HISTORY = 'data/lich-su-xang.json';
export function addHistory(hist, item) {
  const items = (hist?.items || []).filter((x) => x.effective !== item.effective);
  items.push(item);
  items.sort((a, b) => b.effective.localeCompare(a.effective));
  return {
    note: 'Lịch sử giá xăng E10 RON 95-III theo từng kỳ điều chỉnh, ghi tự động bởi scripts/cap-nhat-xang.js từ thông cáo Petrolimex. Bắt đầu lưu từ kỳ 26/11/2026.',
    items,
  };
}
function saveHistory(item) {
  const hist = fs.existsSync(HISTORY) ? JSON.parse(fs.readFileSync(HISTORY, 'utf8')) : null;
  fs.writeFileSync(HISTORY, JSON.stringify(addHistory(hist, item), null, 2) + '\n');
}

export function record({ v1, v2, notice, today, previous = null }) {
  return {
    note: 'Cập nhật tự động mỗi ngày bởi scripts/cap-nhat-xang.js (GitHub Actions) từ thông cáo báo chí Petrolimex. Không sửa tay trừ khi tắt cập nhật tự động.',
    ron95: {
      price: v1, example: false, product: 'Xăng E10 RON 95 Mức 3 (RON 95-III)', region: 'Vùng 1', priceRegion2: v2,
      effective: notice.effective,
      source: { name: 'Petrolimex', url: notice.url, accessed: today },
      ...(previous ? { previous } : {}),
    },
  };
}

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
    try { const o = ocrImage(buf, psm); console.log(`--- OCR psm ${psm} ---\n${o}\n--- đọc được:`, parseOcr(o)); } catch (e) { console.log('OCR lỗi:', e.message); }
  }
  const gk = process.env.GEMINI_API_KEY, qk = process.env.GROQ_API_KEY;
  if (gk) for (const model of geminiOrder(GEMINI_VISION, await geminiModels(gk)).slice(0, 4)) { try { console.log(`Gemini ${model}:`, await geminiOnce(buf, { key: gk, model, fetchFn: fetch })); } catch (e) { console.log(`Gemini ${model} lỗi:`, e.message); } }
  if (qk) for (const model of groqVisionOrder(GROQ_VISION, await groqModels(qk)).slice(0, 5)) { try { console.log(`Groq ${model}:`, await groqOnce(buf, { key: qk, model, fetchFn: fetch })); } catch (e) { console.log(`Groq ${model} lỗi:`, e.message); } }
}

// Đọc giá trong ảnh bảng giá của một kỳ bằng 2 cách; không khớp hoặc bất thường thì ném lỗi
async function readNotice(notice, prev) {
  const imgs = priceImages((await get(notice.url)).body);
  if (!imgs.length) throw Object.assign(new Error(`Không thấy ảnh bảng giá trong ${notice.url}`), { code: 2 });
  // Thử từng ảnh (tối đa 3): ảnh nào OCR thấy dòng RON 95-III thì dùng; không ảnh nào thấy thì để AI đọc ảnh đầu
  let img = imgs[0], buf = null, ocr = null, ai = null;
  for (const u of imgs.slice(0, 3)) {
    const b = (await get(u, { binary: true })).body;
    buf ||= b;
    for (const psm of ['4', '6']) {
      try { const o = ocrImage(b, psm); ocr = parseOcr(o); console.log(`OCR ${u.split('/').pop()} psm ${psm}:`, ocr || o.slice(0, 800)); } catch (e) { console.log('OCR lỗi:', e.message); }
      if (ocr) break;
    }
    if (ocr) { img = u; buf = b; break; }
  }
  ai = await aiRead(buf);
  console.log('AI đọc ảnh:', ai);
  const errors = verify({ ocr, ai, previous: prev });
  if (errors.length) throw Object.assign(new Error(`Kỳ ${notice.effective}: chưa cập nhật vì ${errors.join('; ')}. Ảnh: ${img} · Thông cáo: ${notice.url}`), { code: 2 });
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

async function main() {
  const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
  const prev = JSON.parse(fs.readFileSync(FILE, 'utf8')).ron95;
  const notice = latestNotice((await get(LIST)).body);
  if (!notice) throw Object.assign(new Error('Không tìm thấy thông cáo điều chỉnh giá nào trên trang Petrolimex (có thể trang đã đổi cấu trúc).'), { code: 2 });
  if (prev.effective === notice.effective && !prev.example) { console.log(`Giá không đổi (kỳ ${notice.effective}).`); out('changed', 'false'); return; }
  console.log(`Kỳ mới: ${notice.effective} ${notice.url}`);
  const ocr = await readNotice(notice, prev);
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  fs.writeFileSync(FILE, JSON.stringify(record({ v1: ocr.v1, v2: ocr.v2, notice, today, previous: previousOf(prev) }), null, 2) + '\n');
  saveHistory({ effective: notice.effective, price: ocr.v1, priceRegion2: ocr.v2, url: notice.url });
  console.log(`Đã cập nhật: ${ocr.v1} đ/lít (vùng 1), ${ocr.v2} đ/lít (vùng 2), từ ${notice.effective}.`);
  out('changed', 'true');
  out('summary', `${ocr.v1.toLocaleString('vi-VN')} đ/lít từ ${notice.effective.replace('T', ' ')}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  (process.argv.includes('--do') ? probe() : process.argv.includes('--ky-truoc') ? fillPrevious() : process.argv.includes('--lich-su') ? fillHistory() : main()).catch((e) => {
    console.error(`Lỗi: ${e.message}`);
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `error<<EOF\n${e.message}\nEOF\n`);
    process.exit(e.code === 2 ? 2 : 1);
  });
}
