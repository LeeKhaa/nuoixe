// Gom từ khóa người Việt đang gõ về xe máy (gợi ý tìm kiếm Google + xu hướng tìm kiếm Google Trends VN)
// → data/tu-khoa-goi-y.json. Chạy trong GitHub Actions (workflow "Từ khóa hot") mỗi tuần; Claude đọc file này để chọn chủ đề bài.
// Gợi ý tìm kiếm xếp theo mức phổ biến (Google tự xếp), nên cụm hiện nhiều lần, đứng đầu là cụm nhiều người tìm.
import fs from 'node:fs';

const OUT = new URL('../data/tu-khoa-goi-y.json', import.meta.url);
export const SEEDS = [
  'xe máy', 'giá xe', 'giá xe máy', 'xe tay ga', 'xe số', 'xe côn tay', 'xe máy điện', 'xe điện vinfast',
  'honda vision', 'air blade', 'honda sh', 'sh mode', 'honda lead', 'winner x', 'exciter', 'yamaha janus', 'yamaha grande', 'wave alpha', 'future 125', 'vario 160', 'nvx',
  'trả góp xe máy', 'mua xe máy', 'xe máy cũ', 'thay nhớt xe', 'bảo dưỡng xe máy', 'xe máy hao xăng', 'xăng e10', 'giá xăng',
  'phạt xe máy', 'mức phạt', 'bằng lái xe máy', 'thi bằng lái a1', 'kiểm định khí thải xe máy', 'đăng ký xe máy', 'biển số xe máy', 'sang tên xe máy', 'bảo hiểm xe máy',
  // Mở rộng chủ đề (chủ web 19/12: bớt bài quanh xăng): xe điện, chính sách mới, ô tô, an toàn, sửa chữa, đi lại
  'cấm xe máy xăng', 'đổi xe xăng sang xe điện', 'pin xe máy điện', 'trạm sạc xe máy điện', 'thuê pin vinfast', 'xe máy điện học sinh',
  'honda icon e', 'yamaha neo', 'evo200', 'vinfast feliz', 'yadea',
  'phạt nguội', 'camera phạt nguội', 'định danh biển số', 'vneid xe', 'đăng ký xe online', 'giấy phép lái xe tích hợp',
  'mũ bảo hiểm', 'trẻ em đi xe máy', 'nồng độ cồn', 'trừ điểm bằng lái',
  'xe máy bị ngập nước', 'xe máy không nổ máy', 'ắc quy xe máy', 'lốp xe máy', 'phanh abs', 'bugi xe máy', 'dầu phanh',
  'đi phượt bằng xe máy', 'gửi xe máy về quê tết', 'xe máy đi tết',
  'giá xe ô tô', 'thi bằng lái b', 'đăng kiểm ô tô', 'ô tô điện vinfast', 'phí trước bạ',
];
const SUFFIX = ['', ' nào', ' bao nhiêu', ' có nên', ' 2026', ' cho nữ', ' hay', ' giá'];
const MOTO = /xe|honda|yamaha|suzuki|vinfast|piaggio|vespa|sh\b|vision|lead|winner|exciter|janus|xăng|bằng lái|phạt|biển số|đăng kiểm|khí thải|mô tô|giao thông/i;

async function suggest(q) {
  const u = `https://suggestqueries.google.com/complete/search?client=firefox&hl=vi&gl=vn&q=${encodeURIComponent(q)}`;
  const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!r.ok) return [];
  const buf = Buffer.from(await r.arrayBuffer());
  const text = new TextDecoder(/charset=([\w-]+)/i.exec(r.headers.get('content-type') || '')?.[1] || 'utf-8').decode(buf);
  try { return JSON.parse(text)[1] || []; } catch { return []; }
}

async function trends() {
  try {
    const r = await fetch('https://trends.google.com/trending/rss?geo=VN', { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!r.ok) return [];
    const xml = await r.text();
    return [...xml.matchAll(/<item>[\s\S]*?<title>([^<]+)<\/title>[\s\S]*?<ht:approx_traffic>([^<]+)<\/ht:approx_traffic>/g)].map((m) => ({ q: m[1].trim(), traffic: m[2].trim() }));
  } catch { return []; }
}

// Tin xe mới nhất từ chuyên mục xe của báo lớn (RSS), để chọn chủ đề thời sự đa dạng ngoài xăng
export const RSS = [
  'https://vnexpress.net/rss/oto-xe-may.rss',
  'https://tuoitre.vn/rss/xe.rss',
  'https://thanhnien.vn/rss/xe.rss',
  'https://dantri.com.vn/rss/o-to-xe-may.rss',
  'https://vietnamnet.vn/rss/oto-xe-may.rss',
];
// Dấu kiểu &ocirc; &aacute; (Thanh Niên) → ký tự có dấu
const DAU = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303' };
const unxml = (t) => t.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&([a-zA-Z])(acute|grave|circ|tilde);/g, (_, c, d) => (c + DAU[d]).normalize('NFC')).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/<[^>]+>/g, '').trim();
export function parseRss(xml, nguon) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => ({
    tieuDe: unxml(/<title>([\s\S]*?)<\/title>/.exec(it)?.[1] || ''),
    link: unxml(/<link>([\s\S]*?)<\/link>/.exec(it)?.[1] || ''),
    ngay: (() => { const d = new Date(unxml(/<pubDate>([\s\S]*?)<\/pubDate>/.exec(it)?.[1] || '')); return Number.isNaN(+d) ? '' : d.toISOString().slice(0, 10); })(),
    nguon,
  })).filter((x) => x.tieuDe && x.link);
}
async function tinMoi(days = 7) {
  const tu = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const out = [];
  for (const u of RSS) {
    try {
      const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' } });
      if (r.ok) out.push(...parseRss(await r.text(), new URL(u).hostname.replace(/^www\./, '')));
    } catch { /* báo nào lỗi thì bỏ qua */ }
  }
  const seen = new Set();
  return out.filter((x) => (!x.ngay || x.ngay >= tu) && !seen.has(x.tieuDe) && seen.add(x.tieuDe)).sort((a, b) => b.ngay.localeCompare(a.ngay));
}

// Nhóm chủ đề, để thấy ngay nhóm nào đang được tìm nhiều mà site chưa viết
export const NHOM = [
  ['xe-dien', /điện|pin|sạc|vinfast|yadea|icon e|evo|feliz|neo/],
  ['luat-giay-to', /phạt|luật|bằng lái|gplx|đăng ký|biển số|định danh|vneid|sang tên|trước bạ|cấm|nồng độ cồn|trừ điểm|đăng kiểm|camera/],
  ['xang-chi-phi', /xăng|e10|hao|tiết kiệm|nhiên liệu/],
  ['sua-chua-bao-duong', /nhớt|bảo dưỡng|ắc quy|lốp|bugi|phanh|ngập|không nổ|chết máy|sửa/],
  ['an-toan-di-lai', /mũ bảo hiểm|trẻ em|phượt|tết|mưa|an toàn|gửi xe/],
  ['o-to', /ô tô|oto|hạng b\b|bằng lái b|đăng kiểm/],
  ['mua-ban-gia-xe', /giá|mua|trả góp|cũ|ra mắt|bao nhiêu tiền/],
];
export const nhom = (q) => NHOM.find(([, re]) => re.test(q))?.[0] || 'khac';

export function rank(lists) {
  // Điểm: mỗi lần xuất hiện cộng (10 - vị trí) → cụm hay hiện và đứng đầu được điểm cao
  const score = new Map();
  for (const list of lists) list.forEach((s, i) => { const k = s.toLowerCase().trim(); score.set(k, (score.get(k) || 0) + Math.max(1, 10 - i)); });
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([q, diem]) => ({ q, diem }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const lists = [];
  for (const seed of SEEDS) for (const suf of SUFFIX) {
    lists.push(await suggest(seed + suf));
    await new Promise((s) => setTimeout(s, 300));
  }
  const all = rank(lists);
  const hot = (await trends());
  const tin = await tinMoi();
  const goiY = all.slice(0, 600).map((x) => ({ ...x, nhom: nhom(x.q) }));
  const out = {
    note: 'Gợi ý tìm kiếm Google (hl=vi, gl=vn) cho các từ khóa gốc về xe, xếp theo điểm phổ biến, gắn nhóm chủ đề (theoNhom); xu hướng Google Trends VN liên quan xe; tinMoi = tin xe 7 ngày qua từ RSS báo lớn. Tạo bởi scripts/tu-khoa-hot.js.',
    updated: new Date().toISOString().slice(0, 10),
    xuHuong: hot.filter((t) => MOTO.test(t.q)),
    xuHuongTatCa: hot.slice(0, 30),
    tinMoi: tin.slice(0, 80),
    theoNhom: Object.fromEntries([...NHOM.map(([k]) => k), 'khac'].map((k) => [k, goiY.filter((x) => x.nhom === k).slice(0, 25).map((x) => x.q)])),
    goiY,
  };
  fs.writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
  console.log(`Đã ghi ${out.goiY.length} gợi ý, ${out.xuHuong.length} xu hướng liên quan xe, ${out.tinMoi.length} tin mới.`);
}
