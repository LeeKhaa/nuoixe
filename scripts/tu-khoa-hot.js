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
  const out = {
    note: 'Gợi ý tìm kiếm Google (hl=vi, gl=vn) cho các từ khóa gốc về xe máy, xếp theo điểm phổ biến; và xu hướng tìm kiếm Google Trends VN liên quan xe. Tạo bởi scripts/tu-khoa-hot.js.',
    updated: new Date().toISOString().slice(0, 10),
    xuHuong: hot.filter((t) => MOTO.test(t.q)),
    xuHuongTatCa: hot.slice(0, 30),
    goiY: all.slice(0, 600),
  };
  fs.writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
  console.log(`Đã ghi ${out.goiY.length} gợi ý, ${out.xuHuong.length} xu hướng liên quan xe.`);
}
