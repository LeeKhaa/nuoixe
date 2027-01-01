// Kiểm tra bài nháp do AI viết trước khi đưa người duyệt: cấu trúc, SEO, số, link, trùng bài.
// Trả danh sách lỗi (rỗng = đạt). Lỗi viết rõ để gửi lại cho AI sửa.
import { parse as parseYaml } from 'yaml';
import { numbers, fill } from './blog.numbers.js';
import { validate, slugify, TOOLS } from './blog.model.js';
import { checkPost as rulesCheckPost, checkAlt, checkImageLayout } from './blog.rules.js';
import * as xe from './xe.model.js';
import * as cum from './cum.model.js';

const INTERNAL = [...Object.keys(TOOLS), '/blog', '/gioi-thieu', '/thi-bang-lai-o-to', '/tim-xe'];
// Nguồn một ảnh (scripts/anh-nguon.js): tim: (tìm Pexels/Pixabay/Commons), pexels:/pixabay: (id ảnh), commons: (tệp), url: + ghi_cong: (ảnh báo chí của hãng), ai: (ảnh AI)
const NGUON = ['pexels', 'pixabay', 'commons'];
export function imageSourceErrors(a, n) {
  const has = (k) => String(a?.[k] ?? '').trim() !== '';
  const kinds = ['tim', 'pexels', 'pixabay', 'commons', 'url', 'ai'].filter(has);
  if (kinds.length !== 1) return [`ảnh ${n}: cần đúng một trong tim:, pexels:, pixabay:, commons:, url:, ai: (đang có ${kinds.length ? kinds.join(', ') : 'không có'})`];
  const k = kinds[0], v = String(a[k]).trim();
  if (k === 'commons' && !/^File:.+\.(jpe?g|png)$/i.test(v)) return [`ảnh ${n}: commons: phải là "File:Ten_anh.jpg"`];
  if ((k === 'pexels' || k === 'pixabay') && !/^\d+$/.test(v)) return [`ảnh ${n}: ${k}: là số id ảnh`];
  if (k === 'url' && (!/^https:\/\//.test(v) || !has('ghi_cong'))) return [`ảnh ${n}: url: cần link https và ghi_cong: (tên hãng/tác giả để ghi nguồn)`];
  if (k === 'tim' && has('nguon') && !NGUON.includes(String(a.nguon))) return [`ảnh ${n}: nguon: chỉ nhận ${NGUON.join(', ')}`];
  if (k === 'ai' && v.length < 20) return [`ảnh ${n}: ai: cần lời tả cảnh cụ thể (tiếng Anh, ≥ 20 ký tự)`];
  return [];
}
// Ảnh (chủ web 18/12, bắt buộc): đúng 4 ảnh = 1 thumbnail đúng từ khóa (không hiện trong bài) + 3 ảnh trong bài, mỗi ảnh
// chèn đúng 1 lần bằng ![mô tả](anh-N) trong một mục ## cần minh họa, mỗi mục ## tối đa 1 ảnh, không trùng thumbnail.
// Bài tải ảnh tay ở /admin không bắt đủ số.
export const IMG = { min: 4, max: 4, alt: [15, 125] };
export function checkImages(front, body) {
  const e = [];
  const anh = Array.isArray(front.anh) ? front.anh : [];
  const own = anh.some((a) => a?.tai_len);
  if (!own && anh.length < IMG.min) e.push(`cần đúng ${IMG.max} ảnh trong phần đầu (anh:): ảnh 1 là thumbnail, thêm 3 ảnh chụp ở Việt Nam đúng nội dung, mỗi ảnh trong một mục ## cần minh họa (đang có ${anh.length})`);
  if (anh.length > IMG.max) e.push(`tối đa ${IMG.max} ảnh (1 thumbnail + ${IMG.max - 1} ảnh trong bài)`);
  anh.forEach((a, i) => {
    if (a?.tai_len) { if (!/^tai-[a-z0-9]+\.jpg$/.test(String(a.tai_len))) e.push(`ảnh ${i + 1}: tai_len phải là tên tệp tải lên từ trang quản trị (tai-….jpg)`); }
    else e.push(...imageSourceErrors(a, i + 1));
    const alt = String(a?.alt || '');
    if (alt.length < IMG.alt[0] || alt.length > IMG.alt[1]) e.push(`ảnh ${i + 1}: alt dài ${alt.length} ký tự, cần ${IMG.alt[0]}–${IMG.alt[1]} (tả đúng nội dung ảnh, tiếng Việt)`);
  });
  const placed = [...body.matchAll(/^!\[[^\]]*\]\(anh-(\d+)\)/gm)].map((x) => Number(x[1]));
  for (const n of placed) if (!anh[n - 1]) e.push(`![…](anh-${n}) không có ảnh ${n} trong phần đầu`);
  if (!own) for (let n = 2; n <= anh.length; n++) {
    const k = placed.filter((x) => x === n).length;
    if (k !== 1) e.push(`ảnh ${n} cần chèn đúng 1 lần trong bài bằng dòng ![mô tả](anh-${n}) (đang ${k} lần)`);
  }
  e.push(...checkImageLayout(body));
  if (/!\[[^\]]*\]\((?!anh-\d+\))/.test(body)) e.push('chỉ chèn ảnh bằng dòng riêng ![mô tả](anh-N), không dùng link ảnh ngoài');
  return e;
}
// Số được viết thẳng: giả định đầu vào của các ô số (km/ngày, ngày/tháng, %, kỳ hạn), số nhỏ, năm
const ALLOWED = new Set([15, 25, 26, 30, 50, 24, 36, 100, 1.5]);
const isYear = (v) => Number.isInteger(v) && v >= 1990 && v <= 2035;
// Số hiệu văn bản và điều khoản (Nghị định 168/2024/NĐ-CP, Điều 7, khoản 4, Công văn 20931/BTC-CST) không phải số liệu
const LEGAL_REF = /(nghị định|thông tư|quyết định|nghị quyết|luật số)\s+(số\s+)?\d+(\/\d{4})?(\/[a-zđA-ZĐ-]+)?|công văn\s+(số\s+)?\d+\/[a-zđA-ZĐ-]+|(điều|khoản|chương)\s+\d{1,3}(?![\d.,])/gi;
// Ngày, giờ và số hiệu tiêu chuẩn (31/12/2026, 18h30, 7:00, QCVN 14:2024/BGTVT, TCVN 7362:2003) cũng không phải số liệu
const DATE_REF = /\b\d{1,2}\/\d{1,2}(\/\d{4})?\b|\b\d{1,2}h(\d{2})?\b|\b\d{1,2}:\d{2}\b|\b(qcvn|tcvn|iso)\s+[\d:.-]+(\/[a-zđA-ZĐ-]+)?/gi;
// Số hiệu biển báo theo QCVN 41 (P.117, W.218, R.303, I.434a, S.501); phân biệt hoa thường để không bỏ sót số khác
const SIGN_REF = /\b[PWRIS]\.\d{3}[a-z]?\b/g;
// Số tổng đài của hãng: chỉ nhận đúng số chép từ trang chính thức, số lạ vẫn bị bắt. Thêm hãng: 1 dòng, ghi trang nguồn + ngày tra
const HOTLINES = [
  '1800 8001', // Honda Việt Nam, honda.com.vn/xe-may/trieu-hoi, tra 1/1/2027
  '1800 1588', // Yamaha Motor Việt Nam, yamaha-motor.com.vn/dich-vu/chuong-trinh-thu-hoi, tra 1/1/2027
];
const HOTLINE_REF = new RegExp(`(?<![\\d.,])(?:${HOTLINES.join('|')})(?![\\d.,]*\\d)`, 'g');
const fold = (s) => String(s || '').normalize('NFC').toLowerCase();
const words = (s) => slugify(String(s || '')).split('-').filter(Boolean);
const toNum = (t) => Number(t.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));

export const LIMITS = { title: [30, 60], description: [140, 155], sapo: [140, 320], words: [1000, 2000], blogLinks: 2, placeholders: 3, faq: 2, h2: 3 };

// "mình" chỉ tính khi làm chủ ngữ đầu câu/vế ("xe mình đã chạy" là nói người đọc).
// E-E-A-T (chủ web 23/12): bài phải nêu tên nguồn, không nguồn mơ hồ, không giả trải nghiệm, số research có ngày.
// Chỉ xét bài nháp do bot viết; bài chủ web tự viết đi qua checkPost nên không bị luật này.
const NAMED_SOURCE = /(?:[Tt]heo|[Dd]ẫn|[Nn]guồn:?)\s+(?:(?:báo|trang|sách|bảng giá|số liệu|hãng|điểm|khoản|điều|của|từ)\s+)*\p{Lu}|(?:hãng|nhà sản xuất)\s+(?:công bố|đề xuất)|sách hướng dẫn|\p{Lu}[\p{L}\d]*\*{0,2}\s+(?:\([^)]*\)\s+)?(?:viết|công bố|niêm yết|cho biết|khuyên|khuyến nghị|quảng cáo)(?!\p{L})|(?:Nghị định|Thông tư|Quyết định|Luật)\s+(?:số\s+)?[\d\p{Lu}]|Petrolimex/u;
const VAGUE_SOURCE = /(?:theo|dẫn lời)\s+(?:(?:các|một số|nhiều|giới)\s+)?(?:chuyên gia|nghiên cứu|nguồn tin|khảo sát|thống kê)(?=\s*(?:[,.:;]|cho|thì|nên|khuyên|$))|(?:các|nhiều|một số)?\s*(?:nghiên cứu|chuyên gia|thống kê)\s+(?:cho thấy|chỉ ra|cho rằng|khuyên)/giu;
const FAKE_EXP = /(?<=^|[\n.!?:;,(*]\s*|\b(?:và|nhưng|khi)\s)(?:tôi|mình|chúng tôi|chúng mình)\s+(?:đã\s+|từng\s+|vừa\s+|có\s+)+(?:tự\s+|trực tiếp\s+)?(?:đi|chạy|lái|thử|dùng|mua|đo|thi|thay|sửa|khảo sát|phỏng vấn|trải nghiệm|kiểm nghiệm)(?![\p{L}])/giu;
const HAS_DATE = /\.ngay\s*\}\}|\b\d{1,2}\/\d{4}\b/;
export function checkTrust(front, bodyRaw) {
  const e = [];
  const text = [bodyRaw, ...(Array.isArray(front.faq) ? front.faq.map((f) => f?.a || '') : [])].join('\n').normalize('NFC');
  const hits = (re) => [...new Set((text.match(re) || []).map((x) => x.trim()))].slice(0, 3).join('", "');
  const noAlt = bodyRaw.replace(/^!\[.*$/gm, '').normalize('NFC'); // tên trong chú thích ảnh không phải nguồn
  if (!NAMED_SOURCE.test(noAlt)) e.push('thân bài chưa nêu tên nguồn nào: ghi bằng chữ ngay chỗ có số, vd "theo Thanh Niên ngày 22/12/2026", "số hãng công bố", "theo Nghị định …"');
  const vague = hits(VAGUE_SOURCE);
  if (vague) e.push(`nguồn mơ hồ: "${vague}". Ghi tên người hoặc đơn vị cụ thể, không có thì bỏ câu đó.`);
  const fake = hits(FAKE_EXP);
  if (fake) e.push(`câu tự nhận trải nghiệm: "${fake}". Bot không có trải nghiệm thật; dẫn lời người có tên trong nguồn hoặc bỏ câu đó.`);
  if (String(front.trai_nghiem || '').trim()) e.push('không tự điền trai_nghiem: khung "Trải nghiệm của mình" chỉ chủ web viết ở /admin');
  if (/\{\{\s*sl\./.test(bodyRaw) && !HAS_DATE.test(bodyRaw)) e.push('bài dùng số research {{sl.…}} nhưng chưa ghi thời điểm: thêm "tra ngày {{sl.<key>.ngay}}" hoặc tháng/năm của nguồn');
  return e;
}

// paths: tập đường dẫn route thật của web (kiem-bai.js truyền vào); có thì link tới mọi trang con có thật (vd /thi-bang-lai-xe-may/bien-bao) đều hợp lệ
export function checkDraft(raw, { keyword = '', existing = [], nums = numbers(), images = true, paths = null } = {}) {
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
  // Alt ảnh: chỉ mô tả nội dung, ngắn, không nguồn/link (cả anh[].alt và dòng ![mô tả](anh-N))
  const alts = [...(Array.isArray(front.anh) ? front.anh.map((a) => a?.alt) : []), ...[...body.matchAll(/^!\[([^\]]*)\]\(anh-\d+\)/gm)].map((x) => x[1])];
  for (const a of new Set(alts)) { const x = checkAlt(a); if (x) e.push(x); }

  // SEO
  const [tMin, tMax] = LIMITS.title, [dMin, dMax] = LIMITS.description;
  const title = String(front.title || ''), desc = String(front.description || '');
  if (title.length < tMin || title.length > tMax) e.push(`title dài ${title.length} ký tự, cần ${tMin}–${tMax}`);
  if (desc.length < dMin || desc.length > dMax) e.push(`description dài ${desc.length} ký tự (sau khi điền số), cần ${dMin}–${dMax}`);
  const kw = words(keyword);
  const has = (text) => kw.every((w) => words(text).includes(w));
  if (kw.length) {
    if (!has(title)) e.push(`title phải chứa từ khóa "${keyword}"`);
    if (!has(String(front.summary || ''))) e.push(`sapo (summary) phải chứa từ khóa "${keyword}"`);
  }
  if (/^# /m.test(body)) e.push('không dùng tiêu đề cấp 1 (#) trong bài, chỉ dùng ## và ###');
  const h2 = (body.match(/^## /gm) || []).length;
  if (h2 < LIMITS.h2) e.push(`cần ít nhất ${LIMITS.h2} mục ## (đang có ${h2})`);
  const n = body.replace(/[#*|`>\-[\]()]/g, ' ').split(/\s+/).filter(Boolean).length;
  if (n < LIMITS.words[0] || n > LIMITS.words[1]) e.push(`bài dài ${n} chữ, cần ${LIMITS.words[0]}–${LIMITS.words[1]}`);
  const faq = Array.isArray(front.faq) ? front.faq : [];
  if (faq.length < LIMITS.faq || faq.some((f) => !f?.q || !f?.a)) e.push(`faq cần ít nhất ${LIMITS.faq} câu, mỗi câu có q và a`);
  // Sapo (summary): dẫn dắt + lời mời đọc, chưa trả lời thẳng; không in đậm, không ô số (số để dành cho thân bài)
  const sapo = String(front.summary || '').trim();
  if (!sapo) e.push('thiếu summary (sapo 2–3 câu: nêu điều người đọc băn khoăn, kết bằng lời mời đọc tiếp)');
  else {
    if (sapo.length < LIMITS.sapo[0] || sapo.length > LIMITS.sapo[1]) e.push(`sapo (summary) dài ${sapo.length} ký tự, cần ${LIMITS.sapo[0]}–${LIMITS.sapo[1]}`);
    let rawSapo = '';
    try { rawSapo = String(parseYaml(m[1])?.summary || ''); } catch { /* lỗi YAML đã báo ở trên */ }
    if (/\{\{|\*\*/.test(rawSapo)) e.push('sapo không chứa ô số {{…}} hay chữ in đậm: sapo dẫn dắt, chưa đưa đáp án; số để trong thân bài');
  }

  // Số: phải lấy từ ô {{khóa}}
  const bodyKeys = keys.filter((k) => bodyRaw.includes(k));
  if (bodyKeys.length < LIMITS.placeholders) e.push(`cần ít nhất ${LIMITS.placeholders} số lấy từ ô {{khóa}} trong thân bài (đang có ${bodyKeys.length})`);
  const carNums = new Set(xe.all().flatMap((c) => (c.name.match(/\d+/g) || []).map(Number)));
  const plain = raw.replace(LEGAL_REF, ' ').replace(DATE_REF, ' ').replace(SIGN_REF, ' ').replace(HOTLINE_REF, ' ').replace(/^\s*-?\s*(commons|tim|chon|cat|tai_len|pexels|pixabay|url|ghi_cong|trang|ai|seed|nguon):.*$/gm, '').replace(/\{\{[^}]*\}\}/g, ' ').replace(/^(date|reviewed|updated):.*$/gm, '').replace(/\]\([^)]*\)/g, ']').replace(/^(tool|cars):.*$/gm, '');
  const bad = [...new Set((plain.match(/\d[\d.,]*\d|\d/g) || []).filter((t) => {
    const v = toNum(t);
    return !(Number.isInteger(v) && v <= 12) && !ALLOWED.has(v) && !carNums.has(v) && !isYear(v);
  }))];
  if (bad.length) e.push(`có số tự viết không qua ô {{khóa}}: ${bad.slice(0, 8).join(', ')}. Thay bằng khóa phù hợp hoặc bỏ đi.`);
  // Số viết bằng chữ ("vài triệu đồng", "cả trăm nghìn") cũng là số tự viết
  const wordNums = [...new Set((plain.match(/(?:vài|mấy|hàng|cả|một|hai|ba|năm|chục|trăm)\s+(?:chục\s+|trăm\s+)?(?:nghìn|ngàn|triệu|tỷ)(?:\s+đồng)?/gi) || []).map((x) => x.toLowerCase()))];
  if (wordNums.length) e.push(`có số tiền viết bằng chữ: "${wordNums.slice(0, 4).join('", "')}". Dùng ô {{khóa}} hoặc bỏ câu đó.`);
  // Thuật ngữ dễ sai: xe phân khối lớn ở Việt Nam thường là từ 175cc trở lên; site chỉ có SH350i thuộc nhóm này
  if (/phân khối lớn|\bPKL\b/i.test(plain)) e.push('không gọi xe trên site là "phân khối lớn" (thường chỉ xe từ 175cc). Viết "xe dung tích lớn hơn" hoặc nêu tên xe.');

  // Link: chỉ link nội bộ có thật
  const slugs = new Set(xe.withPage().map((c) => c.slug));
  const links = [...body.matchAll(/(?<!!\[[^\]]*)\]\(([^)\s]+)\)/g)].map((x) => x[1]).filter((h) => !/^anh-\d+$/.test(h));
  const badLinks = links.filter((h) => {
    if (!h.startsWith('/')) return true;
    const p = h.split(/[?#]/)[0];
    if (INTERNAL.includes(p) || cum.all().some((h) => h.path === p)) return false;
    if (paths?.has(p.replace(/\/$/, '') || '/')) return false;
    if (p.startsWith('/xe/')) return !slugs.has(p.slice(4));
    if (p.startsWith('/blog/')) return !existing.some((x) => x.slug === p.slice(6));
    return true;
  });
  if (badLinks.length) e.push(`link không hợp lệ (chỉ dùng link nội bộ có thật): ${badLinks.join(', ')}`);
  if (!links.some((h) => TOOLS[h.split(/[?#]/)[0]])) e.push(`cần ít nhất 1 link tới một công cụ trong thân bài (${Object.keys(TOOLS).join(', ')})`);
  // Link nội bộ tới bài/trang khác (không tính công cụ): bài blog, trang trụ cột, trang xe
  const pages = new Set(links.map((h) => h.split(/[?#]/)[0]).filter((p) => !TOOLS[p] && !badLinks.includes(p) && (p.startsWith('/blog/') || p.startsWith('/xe/') || cum.all().some((h) => h.path === p))));
  if (pages.size < LIMITS.blogLinks) e.push(`cần ít nhất ${LIMITS.blogLinks} link nội bộ tới bài blog, trang trụ cột (${cum.all().map((h) => h.path).join(', ')}) hoặc trang xe /xe/... (đang có ${pages.size})`);
  e.push(...checkTrust(front, bodyRaw));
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

// Kiểm tra bài đã đăng: luật nằm ở blog.rules.js (dùng chung với trang quản trị), mặc định lấy danh sách xe của site.
export { POST_LIMITS } from './blog.rules.js';
export const checkPost = (post, { paths, carSlugs = new Set(xe.all().map((c) => c.slug)) }) => rulesCheckPost(post, { paths, carSlugs });
