// Kiểm tra bài nháp do AI viết trước khi đưa người duyệt: cấu trúc, SEO, số, link, trùng bài.
// Trả danh sách lỗi (rỗng = đạt). Lỗi viết rõ để gửi lại cho AI sửa.
import { parse as parseYaml } from 'yaml';
import { numbers, fill } from './blog.numbers.js';
import { validate, slugify, TOOLS } from './blog.model.js';
import * as xe from './xe.model.js';
import * as cum from './cum.model.js';

const INTERNAL = [...Object.keys(TOOLS), '/blog', '/gioi-thieu', '/thi-bang-lai-o-to', '/tim-xe'];
// Ảnh minh hoạ: bài mới phải có ít nhất 1 ảnh (ảnh đầu bài), mỗi ảnh có nguồn Wikimedia Commons và mô tả (alt)
export const IMG = { min: 1, max: 4, alt: [15, 125] };
export function checkImages(front, body) {
  const e = [];
  const anh = Array.isArray(front.anh) ? front.anh : [];
  if (anh.length < IMG.min) e.push(`cần ít nhất ${IMG.min} ảnh minh hoạ trong phần đầu (anh:), ảnh 1 là ảnh đầu bài`);
  if (anh.length > IMG.max) e.push(`tối đa ${IMG.max} ảnh`);
  anh.forEach((a, i) => {
    if (a?.commons ? !/^File:.+\.(jpe?g|png)$/i.test(String(a.commons)) : !String(a?.tim || '').trim()) e.push(`ảnh ${i + 1}: cần commons: "File:Ten_anh.jpg" (tệp Wikimedia Commons) hoặc tim: "từ tìm ảnh trên Commons"`);
    const alt = String(a?.alt || '');
    if (alt.length < IMG.alt[0] || alt.length > IMG.alt[1]) e.push(`ảnh ${i + 1}: alt dài ${alt.length} ký tự, cần ${IMG.alt[0]}–${IMG.alt[1]} (tả đúng nội dung ảnh, tiếng Việt)`);
  });
  for (const [, n] of body.matchAll(/^!\[[^\]]*\]\(anh-(\d+)\)/gm)) if (!anh[Number(n) - 1]) e.push(`![…](anh-${n}) không có ảnh ${n} trong phần đầu`);
  if (/!\[[^\]]*\]\((?!anh-\d+\))/.test(body)) e.push('chỉ chèn ảnh bằng dòng riêng ![mô tả](anh-N), không dùng link ảnh ngoài');
  return e;
}
// Số được viết thẳng: giả định đầu vào của các ô số (km/ngày, ngày/tháng, %, kỳ hạn), số nhỏ, năm
const ALLOWED = new Set([15, 25, 26, 30, 50, 24, 36, 100, 1.5]);
const isYear = (v) => Number.isInteger(v) && v >= 1990 && v <= 2035;
// Số hiệu văn bản và điều khoản (Nghị định 168/2024/NĐ-CP, Điều 7, khoản 4) không phải số liệu
const LEGAL_REF = /(nghị định|thông tư|quyết định|nghị quyết|luật số)\s+(số\s+)?\d+(\/\d{4})?(\/[a-zđA-ZĐ-]+)?|(điều|khoản|chương)\s+\d{1,3}(?![\d.,])/gi;
const fold = (s) => String(s || '').normalize('NFC').toLowerCase();
const words = (s) => slugify(String(s || '')).split('-').filter(Boolean);
const toNum = (t) => Number(t.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));

export const LIMITS = { title: [30, 60], description: [140, 155], words: [1000, 2000], blogLinks: 2, placeholders: 3, faq: 2, h2: 3 };

export function checkDraft(raw, { keyword = '', existing = [], nums = numbers(), images = true } = {}) {
  const e = [];
  const m = String(raw).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return ['Thiếu phần đầu YAML nằm giữa hai dòng ---'];
  const keys = [...new Set([...raw.matchAll(/\{\{\s*([\w.-]+)\s*\}\}/g)].map((x) => x[1]))];
  const unknown = keys.filter((k) => !(k in nums));
  if (unknown.length) return [`Khóa số không tồn tại: ${unknown.join(', ')}. Chỉ dùng khóa trong danh sách được cho.`];
  let front;
  try { front = parseYaml(fill(m[1], nums)); } catch (err) { return [`Phần đầu YAML sai cú pháp: ${err.message.split('\n')[0]}`]; }
  if (!front || typeof front !== 'object') return ['Phần đầu YAML rỗng'];
  const bodyRaw = m[2];
  const body = fill(bodyRaw, nums);
  e.push(...validate(front, '').map((x) => x.replace(/^: /, '')));

  // SEO
  const [tMin, tMax] = LIMITS.title, [dMin, dMax] = LIMITS.description;
  const title = String(front.title || ''), desc = String(front.description || '');
  if (title.length < tMin || title.length > tMax) e.push(`title dài ${title.length} ký tự, cần ${tMin}–${tMax}`);
  if (desc.length < dMin || desc.length > dMax) e.push(`description dài ${desc.length} ký tự (sau khi điền số), cần ${dMin}–${dMax}`);
  const kw = words(keyword);
  const has = (text) => kw.every((w) => words(text).includes(w));
  if (kw.length) {
    if (!has(title)) e.push(`title phải chứa từ khóa "${keyword}"`);
    const first = body.split(/\n\s*\n/).find((p) => p.trim() && !p.startsWith('#')) || '';
    if (!has(first)) e.push(`đoạn mở đầu phải chứa từ khóa "${keyword}"`);
  }
  if (/^# /m.test(body)) e.push('không dùng tiêu đề cấp 1 (#) trong bài, chỉ dùng ## và ###');
  const h2 = (body.match(/^## /gm) || []).length;
  if (h2 < LIMITS.h2) e.push(`cần ít nhất ${LIMITS.h2} mục ## (đang có ${h2})`);
  const n = body.replace(/[#*|`>\-[\]()]/g, ' ').split(/\s+/).filter(Boolean).length;
  if (n < LIMITS.words[0] || n > LIMITS.words[1]) e.push(`bài dài ${n} chữ, cần ${LIMITS.words[0]}–${LIMITS.words[1]}`);
  const faq = Array.isArray(front.faq) ? front.faq : [];
  if (faq.length < LIMITS.faq || faq.some((f) => !f?.q || !f?.a)) e.push(`faq cần ít nhất ${LIMITS.faq} câu, mỗi câu có q và a`);
  if (!front.summary) e.push('thiếu summary (tóm tắt 1–2 câu)');

  // Số: phải lấy từ ô {{khóa}}
  const bodyKeys = keys.filter((k) => bodyRaw.includes(k));
  if (bodyKeys.length < LIMITS.placeholders) e.push(`cần ít nhất ${LIMITS.placeholders} số lấy từ ô {{khóa}} trong thân bài (đang có ${bodyKeys.length})`);
  const carNums = new Set(xe.all().flatMap((c) => (c.name.match(/\d+/g) || []).map(Number)));
  const plain = raw.replace(LEGAL_REF, ' ').replace(/^\s*-?\s*(commons|tim|chon|cat):.*$/gm, '').replace(/\{\{[^}]*\}\}/g, ' ').replace(/^(date|reviewed|updated):.*$/gm, '').replace(/\]\([^)]*\)/g, ']').replace(/^(tool|cars):.*$/gm, '');
  const bad = [...new Set((plain.match(/\d[\d.,]*\d|\d/g) || []).filter((t) => {
    const v = toNum(t);
    return !(Number.isInteger(v) && v <= 12) && !ALLOWED.has(v) && !carNums.has(v) && !isYear(v);
  }))];
  if (bad.length) e.push(`có số tự viết không qua ô {{khóa}}: ${bad.slice(0, 8).join(', ')}. Thay bằng khóa phù hợp hoặc bỏ đi.`);
  // Số viết bằng chữ ("vài triệu đồng", "cả trăm nghìn") cũng là số tự viết
  const wordNums = [...new Set((plain.match(/(?:vài|mấy|hàng|cả|một|hai|ba|năm|chục|trăm)\s+(?:chục\s+|trăm\s+)?(?:nghìn|ngàn|triệu|tỷ)(?:\s+đồng)?/gi) || []).map((x) => x.toLowerCase()))];
  if (wordNums.length) e.push(`có số tiền viết bằng chữ: "${wordNums.slice(0, 4).join('", "')}". Dùng ô {{khóa}} hoặc bỏ câu đó.`);
  // Thuật ngữ dễ sai: xe phân khối lớn ở Việt Nam thường là từ 175cc trở lên; site chưa có xe nào như vậy
  if (/phân khối lớn|\bPKL\b/i.test(plain)) e.push('không gọi xe trên site là "phân khối lớn" (thường chỉ xe từ 175cc). Viết "xe dung tích lớn hơn" hoặc nêu tên xe.');

  // Link: chỉ link nội bộ có thật
  const slugs = new Set(xe.withPage().map((c) => c.slug));
  const links = [...body.matchAll(/(?<!!\[[^\]]*)\]\(([^)\s]+)\)/g)].map((x) => x[1]).filter((h) => !/^anh-\d+$/.test(h));
  const badLinks = links.filter((h) => {
    if (!h.startsWith('/')) return true;
    const p = h.split(/[?#]/)[0];
    if (INTERNAL.includes(p) || cum.all().some((h) => h.path === p)) return false;
    if (p.startsWith('/xe/')) return !slugs.has(p.slice(4));
    if (p.startsWith('/blog/')) return !existing.some((x) => x.slug === p.slice(6));
    return true;
  });
  if (badLinks.length) e.push(`link không hợp lệ (chỉ dùng link nội bộ có thật): ${badLinks.join(', ')}`);
  if (!links.some((h) => TOOLS[h.split(/[?#]/)[0]])) e.push(`cần ít nhất 1 link tới một công cụ trong thân bài (${Object.keys(TOOLS).join(', ')})`);
  // Link nội bộ tới bài/trang khác (không tính công cụ): bài blog, trang trụ cột, trang xe
  const pages = new Set(links.map((h) => h.split(/[?#]/)[0]).filter((p) => !TOOLS[p] && !badLinks.includes(p) && (p.startsWith('/blog/') || p.startsWith('/xe/') || cum.all().some((h) => h.path === p))));
  if (pages.size < LIMITS.blogLinks) e.push(`cần ít nhất ${LIMITS.blogLinks} link nội bộ tới bài blog, trang trụ cột (${cum.all().map((h) => h.path).join(', ')}) hoặc trang xe /xe/... (đang có ${pages.size})`);
  if (images) e.push(...checkImages(front, bodyRaw));
  for (const c of front.cars || []) if (!slugs.has(c)) e.push(`cars có xe không tồn tại: ${c}`);

  // Trùng bài cũ
  const tw = new Set(words(title));
  for (const x of existing) {
    const xw = new Set(words(x.title));
    const inter = [...tw].filter((w) => xw.has(w)).length;
    const jac = inter / (new Set([...tw, ...xw]).size || 1);
    if (jac >= 0.6) e.push(`title quá giống bài đã có: "${x.title}"`);
  }
  return e;
}

// Kiểm tra bài đã đăng (người viết qua trang soạn bài): chạy mỗi lần build, sai thì build dừng, bài không lên web.
// Nhẹ hơn checkDraft: cho phép gõ số tay và link ra ngoài (https://), nhưng link nội bộ phải trỏ tới trang có thật.
export const POST_LIMITS = { title: [20, 70], description: [80, 170] };
export function checkPost(post, { paths, carSlugs = new Set(xe.all().map((c) => c.slug)) }) {
  const e = [];
  const [tMin, tMax] = POST_LIMITS.title, [dMin, dMax] = POST_LIMITS.description;
  const title = String(post.title || ''), desc = String(post.description || '');
  if (title.length < tMin || title.length > tMax) e.push(`Tiêu đề dài ${title.length} ký tự, cần từ ${tMin} đến ${tMax} ký tự để Google hiện đủ.`);
  if (post.descriptionAuto) { if (desc.length < dMin) e.push(`Đoạn mở đầu bài mới có ${desc.length} ký tự, cần ít nhất ${dMin} ký tự (dùng làm mô tả trên Google). Viết thêm 1–2 câu trước tiêu đề mục đầu tiên.`); }
  else if (desc.length < dMin || desc.length > dMax) e.push(`Mô tả dài ${desc.length} ký tự, cần từ ${dMin} đến ${dMax} ký tự.`);
  if (/<h1[ >]/.test(post.html)) e.push('Trong bài không dùng tiêu đề cấp 1 (#). Dùng ## cho mục lớn, ### cho mục nhỏ.');
  if (!/<h2[ >]/.test(post.html)) e.push('Bài cần ít nhất 1 mục lớn (dòng bắt đầu bằng ##).');
  if (post.imagesMissing) e.push('Bài có ảnh (anh:) nhưng chưa tải ảnh: chạy workflow "Ảnh bài viết" cho bài này rồi build lại.');
  if (/CẦN KIỂM TRA/i.test(`${title} ${post.html}`)) e.push('Bài còn chữ [CẦN KIỂM TRA]: kiểm tra số đó (hoặc thay bằng ô số ở /bang-so-lieu) rồi xoá chữ này.');
  for (const c of post.cars || []) if (!carSlugs.has(c)) e.push(`Xe liên quan "${c}" không có trong danh sách xe.`);
  for (const [, h] of String(post.html).matchAll(/<a href="([^"]+)"/g)) {
    if (/^https:\/\//.test(h)) continue;
    if (!h.startsWith('/')) { e.push(`Link "${h}" không hợp lệ: link trong web bắt đầu bằng /, link ra ngoài bắt đầu bằng https://`); continue; }
    const p = h.split(/[?#]/)[0].replace(/\/$/, '') || '/';
    if (!paths.has(p)) e.push(`Link "${h}" trỏ tới trang không có trên web.`);
  }
  return e;
}
