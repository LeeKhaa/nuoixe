// Dọn giá trị thông số ô tô chép từ trang nguồn: ô "0", "-", "n/a" là ô trống; số kiểu "1,987" (phẩy hàng nghìn) → "1.987";
// kích thước viết đủ 3 chiều một kiểu; số ngoài khoảng có thật (nguồn gõ thiếu) thì bỏ trống, không đoán.
// Dùng trong cap-nhat-thong-so-o-to.js; chạy riêng để dọn tệp đang có: node scripts/don-thong-so.js
import fs from 'node:fs';

const EMPTY = /^(0|-|–|null|n\/a|không rõ)$/i;
const vn = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const int = (s) => { const d = String(s).replace(/[^\d]/g, ''); return d ? Number(d) : null; };

// Nhãn chứa số nguyên: [mẫu nhãn, nhỏ nhất, lớn nhất]
const INTS = [
  [/^Dung tích \(cc\)/, 600, 7000],
  [/^Chiều dài cơ sở \(mm\)/, 1500, 4500],
  [/^Khoảng sáng gầm.*\(mm\)/, 80, 400],
  [/^Bán kính vòng quay \(mm\)/, 3500, 8000],
  [/^(Trọng lượng|Khối lượng) (bản thân|toàn).*\(kg\)/, 500, 6000],
];

export function size(text) {
  const parts = String(text).replace(/mm/gi, '').split(/\s*[x×]\s*/i).map((s) => s.trim());
  if (parts.length !== 3 || parts.some((p) => !/^\d{4}$|^\d[.,]\d{3}$/.test(p))) return null;
  const [l, w, h] = parts.map(int);
  if (l < 2300 || l > 7500 || w < 1300 || w > 2400 || h < 1000 || h > 3000) return null;
  return [l, w, h].map(vn).join(' x ');
}

export function cleanValue(label, value) {
  if (typeof value !== 'string') return value;
  const v = value.trim();
  if (!v || EMPTY.test(v)) return null;
  if (/^Kích thước dài x rộng/.test(label)) return size(v);
  if (/^Bán kính vòng quay \(mm\)/.test(label) && /^\d,\d{1,2}$/.test(v)) return vn(Math.round(parseFloat(v.replace(',', '.')) * 1000)); // nguồn ghi mét
  if (/^\d{2,3},\d{1,2}$/.test(v)) return v; // số lẻ thật, vd. gầm 166,3 mm
  const rule = INTS.find(([re]) => re.test(label));
  if (rule && /^\d[\d.,]*\s*(mm|kg|cc)?$/i.test(v)) {
    const n = int(v);
    return n >= rule[1] && n <= rule[2] ? vn(n) : null;
  }
  if (/^Dung tích bình.*\(lít\)/.test(label)) return v.replace(/\s*L$/i, '');
  if (/^Dung lượng pin/.test(label)) return /^[\d.,]+\s*(\(?kWh\)?)?$/i.test(v) ? `${v.replace(/\s*\(?kWh\)?$/i, '').replace(/\.(?=\d{1,2}$)/, ',')} kWh` : v;
  if (/^Mức tiêu thụ/.test(label)) return v.replace(/(\d)\.(\d{1,2})(?!\d)/g, '$1,$2');
  return v;
}

export function tidyVersions(versions) {
  return versions.filter((v) => !/\(clone\)/i.test(v.name)).map((v) => ({
    ...v,
    name: v.name.replace(/Carerra/g, 'Carrera').replace(/Ð/g, 'Đ'),
    groups: v.groups.map(([g, rows]) => [g, rows.map(([l, x]) => [l, cleanValue(l, x)])]),
  }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = new URL('../data/o-to-thong-so.json', import.meta.url).pathname;
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const m of Object.values(data.models)) m.versions = tidyVersions(m.versions);
  fs.writeFileSync(file, JSON.stringify(data) + '\n');
}
