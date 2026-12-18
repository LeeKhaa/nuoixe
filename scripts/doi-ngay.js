// Trang web là trang tĩnh, dựng khi có commit. Chữ phụ thuộc ngày (đề thi bằng lái đổi quy định, mốc quy định
// "Sắp tới" thành "Đã áp dụng") chỉ đổi khi web được dựng lại. Script này chạy mỗi đêm (.github/workflows/doi-ngay.yml):
// hôm nay là ngày đổi thì ghi data/ngay-doi.json → commit → Cloudflare dựng lại web với chữ mới.
// Chạy: node scripts/doi-ngay.js [YYYY-MM-DD]   (bỏ trống = hôm nay giờ Việt Nam)
import fs from 'node:fs';
import { vnToday } from '../app/models/moc.model.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const nextDay = (iso) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86400e3).toISOString().slice(0, 10);

// Mọi ngày làm chữ trên web đổi: ngày quy định thi mới áp dụng, ngày sau hạn quy định cũ, ngày của mốc quy định
export function switchDates() {
  const out = new Set();
  for (const f of ['thi-bang-lai.json', 'thi-bang-lai-b.json', 'thi-bang-lai-b1.json']) {
    for (const r of read(f).rules) { if (r.from) out.add(r.from); if (r.until) out.add(nextDay(r.until)); }
  }
  for (const m of read('moc-quy-dinh.json').items) if (/^\d{4}-\d{2}-\d{2}$/.test(m.date)) out.add(m.date);
  return [...out].sort();
}

const FILE = new URL('../data/ngay-doi.json', import.meta.url);
if (import.meta.url === `file://${process.argv[1]}`) {
  const today = process.argv[2] || vnToday();
  const dates = switchDates();
  const cur = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
  if (!dates.includes(today) || cur.last === today) {
    console.log(`${today}: không phải ngày đổi (hoặc đã dựng lại). Ngày đổi sắp tới: ${dates.find((d) => d > today) || 'chưa có'}`);
  } else {
    const next = dates.find((d) => d > today) || null;
    fs.writeFileSync(FILE, `${JSON.stringify({ note: 'Do scripts/doi-ngay.js ghi để web dựng lại đúng ngày đổi quy định. Không sửa tay.', last: today, next }, null, 2)}\n`);
    console.log(`${today}: ngày đổi → ghi data/ngay-doi.json để dựng lại web`);
  }
}
