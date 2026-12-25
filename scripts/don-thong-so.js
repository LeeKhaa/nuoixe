// Dọn giá trị thông số ô tô chép từ trang nguồn: ô "0", "-", "n/a" là ô trống; số kiểu "1,987" (phẩy hàng nghìn) → "1.987";
// kích thước viết đủ 3 chiều một kiểu; số ngoài khoảng có thật (nguồn gõ thiếu) thì bỏ trống, không đoán.
// hệ dẫn động, hộp số, nhiên liệu mỗi trang gõ một kiểu ("FWD", "Cầu trước / FWD") → một cách viết.
// Dùng trong cap-nhat-thong-so-o-to.js; chạy riêng để dọn tệp đang có: node scripts/don-thong-so.js
import fs from 'node:fs';

const EMPTY = /^(0|-|–|null|n\/a|không rõ)$/i;
const vn = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const int = (s) => { const d = String(s).replace(/[^\d]/g, ''); return d ? Number(d) : null; };

// Nhãn chứa số nguyên (số lẻ thật như gầm 166,3 mm thì để nguyên): [mẫu nhãn, nhỏ nhất, lớn nhất]
const INTS = [
  [/^Dung tích \(cc\)/, 600, 7000],
  [/^Chiều dài cơ sở \(mm\)/, 1500, 4500],
  [/^Khoảng sáng gầm.*\(mm\)/, 80, 400],
  [/^Bán kính vòng quay \(mm\)/, 3500, 8000],
  [/^(Trọng lượng|Khối lượng) (bản thân|toàn).*\(kg\)/, 500, 6000],
];

// Một cách viết cho mỗi loại; không nhận ra thì giữ nguyên chữ của nguồn
const DRIVE = [
  [/quattro/i, '4 bánh (quattro)'], [/4matic\+/i, '4 bánh (4MATIC+)'], [/4matic/i, '4 bánh (4MATIC)'],
  [/bán thời gian|gài cầu/i, '2 cầu bán thời gian (4x4)'], [/^4x4|\b4WD\b|^hai cầu( chủ động)?$|^2 cầu$/i, '2 cầu (4x4)'],
  [/\bAWD\b|^bốn bánh$|4 bánh toàn/i, '4 bánh (AWD)'],
  [/cầu trước|\bFWD\b|\bFDW\b|front-wheel/i, 'Cầu trước (FWD)'], [/^(cầu|bánh) sau|\bRWD\b|4x2 \(cầu sau\)/i, 'Cầu sau (RWD)'],
  [/^4x2|^2WD$|^hai bánh$/i, '1 cầu (4x2)'],
];
const GEAR = [
  [/^e-?cvt$/i, () => 'e-CVT'], [/^(số tự động vô cấp\/ ?|smartstream )?cvt( - tự động vô cấp)?$/i, () => 'CVT'],
  [/^(1 ?AT|AT 1 cấp|đơn cấp)$/i, () => '1 cấp'],
  [/^(?:tự động |AT )?(\d+) ?(?:cấp|AT)(?:\/6AT)?$/i, (m) => (Number(m[1]) > 2 ? `Tự động ${m[1]} cấp` : `${m[1]} cấp`)],
  [/^(\d+) ?MT$|^(?:số )?sàn (\d+) cấp$|^MT (\d+) cấp$/i, (m) => `Số sàn ${m[1] || m[2] || m[3]} cấp`], [/^MT$/, () => 'Số sàn'],
  [/^(?:hộp số ly hợp kép )?(\d+)[ -]?DCT$|^DCT (\d+) cấp$/i, (m) => `Ly hợp kép ${m[1] || m[2]} cấp (DCT)`],
  [/^(\d+) cấp S[ -]tronic$/i, (m) => `S tronic ${m[1]} cấp`],
];
const FUEL = [[/51/, null], [/diesel/i, 'Dầu'], [/hybrid|xăng ?\+ ?điện/i, 'Hybrid']];
const first = (list, v) => list.find(([re]) => re.test(v));
const engine = (v) => v.replace(/Skactiv/g, 'Skyactiv').replace(/Smart[Ss]tream ?/g, 'Smartstream ').replace(/^-hybrid /, '').replace(/^3I6/, 'I6')
  .replace(/mô-?tơ/g, 'mô-tơ').replace(/Mô-?tơ/g, 'Mô-tơ').replace(/\.$/, '');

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
  if (/^Hệ dẫn động/.test(label)) return first(DRIVE, v)?.[1] ?? v;
  if (/^Loại năng lượng/.test(label)) { const f = first(FUEL, v); return f ? f[1] : v; }
  if (/^Kiểu động cơ/.test(label)) return engine(v);
  if (/^Hộp số/.test(label)) { const g = first(GEAR, v); return g ? g[1](v.match(g[0])) : v; }
  if (/^Số chỗ/.test(label)) return v.replace(/^(\d) chỗ$/, '$1');
  const rule = INTS.find(([re]) => re.test(label));
  if (rule && !/^\d{2,3},\d{1,2}$/.test(v) && /^\d[\d.,]*\s*(mm|kg|cc)?$/i.test(v)) {
    const n = int(v);
    return n >= rule[1] && n <= rule[2] ? vn(n) : null;
  }
  if (/^Dung tích bình.*\(lít\)/.test(label)) return v.replace(/\s*L$/i, '');
  if (/^Dung lượng pin/.test(label)) return /^[\d.,]+\s*(\(?kWh\)?)?$/i.test(v) ? `${v.replace(/\s*\(?kWh\)?$/i, '').replace(/\.(?=\d{1,2}$)/, ',')} kWh` : v;
  if (/^Mức tiêu thụ/.test(label)) return v.replace(/(\d)\.(\d{1,2})(?!\d)/g, '$1,$2');
  return v;
}

// Dòng không phải thông số: phí lăn bánh nằm cuối trang nguồn, dòng không có nhãn
const JUNK = /^(Giá niêm yết:|Bảo hiểm trách nhiệm dân sự|Phí đăng k[íý] biển|Phí đăng kiểm|Phí trước bạ)|^\s*$/;
// Mỗi trang hãng đặt tên một kiểu → tên chung, để so 2 xe thì cùng một dòng
const LABELS = {
  'Công suất máy xăng/dầu (Mã lực)/vòng tua (vòng/phút)': 'Công suất (mã lực/vòng phút)',
  'Công suất (hp/ rpm)': 'Công suất (mã lực/vòng phút)',
  'Mô-men xoắn máy xăng/dầu (Nm)/vòng tua (vòng/phút)': 'Mô-men xoắn (Nm/vòng phút)',
  'Mô-men xoắn (Nm/ rpm)': 'Mô-men xoắn (Nm/vòng phút)',
  'Công suất kết hợp (Xăng+Điện) (hp/rpm)': 'Công suất kết hợp (mã lực/vòng phút)',
  'Công suất kết hợp (hp)': 'Công suất kết hợp (mã lực/vòng phút)',
  'Mô-men xoắn kết hợp (Xăng+Điện) (Nm/rpm)': 'Mô-men xoắn kết hợp (Nm/vòng phút)',
  'Mô-men xoắn kết hợp (Nm)': 'Mô-men xoắn kết hợp (Nm/vòng phút)',
  'Công suất động cơ điện (hp/ rpm)': 'Công suất môtơ điện (mã lực)',
  'Mô-men xoắn động cơ điện (Nm/ rpm)': 'Mô-men xoắn môtơ điện (Nm)',
  'Dung tích xi-lanh (cc)': 'Dung tích (cc)',
  'Khoảng sáng gầm xe (mm)': 'Khoảng sáng gầm (mm)',
  'Dung tích thùng nhiên liệu (L)': 'Dung tích bình nhiên liệu (lít)',
  'Dung tích bình xăng': 'Dung tích bình nhiên liệu (lít)',
  'Thể tích khoang hành lý (L)': 'Dung tích khoang hành lý (lít)',
  'Hệ thống treo trước': 'Treo trước', 'Hệ thống treo sau/ Rear Suspension': 'Treo sau',
  'Hệ thống phanh trước': 'Phanh trước', 'Hệ thống phanh sau': 'Phanh sau',
  'Thông số lốp xe': 'Lốp, la-zăng', 'Cụm đèn sau': 'Đèn hậu', 'Đèn định vị ban ngày': 'Đèn ban ngày', 'Chất liệu ghế': 'Chất liệu bọc ghế',
  'Đèn pha tự động': 'Đèn pha tự động bật/tắt', 'Màn hình giải trí trung tâm AVN': 'Màn hình giải trí', 'Hệ thống âm thanh': 'Hệ thống loa', 'Hệ thống điều hòa': 'Điều hoà',
  'Cửa gió điều hòa hàng ghế sau': 'Cửa gió hàng ghế sau', 'Màn hình đa thông tin': 'Bảng đồng hồ tài xế', 'Tính năng khởi động từ xa': 'Khởi động từ xa', 'Lẫy chuyển số': 'Lẫy chuyển số trên vô-lăng',
  'Hệ thống chống bó cứng phanh ABS': 'Chống bó cứng phanh (ABS)', 'Hệ thống cân bằng điện tử ESC': 'Cân bằng điện tử (VSC, ESP)',
  'Hệ thống hỗ trợ khởi hành ngang dốc HAC': 'Hỗ trợ khởi hành ngang dốc', 'Cảnh báo áp suất lốp TPMS/ Tyre Pressure Monitoring System': 'Cảm biến áp suất lốp',
  'Kiểm soát lực kéo (chống trượt, kiểm soát độ bám đường TCS)': 'Kiểm soát lực kéo (TCS)',
  'Cảnh báo & hỗ trợ tránh va chạm phía trước FCA/ Forward Collision-avoidance Assist': 'Cảnh báo & hỗ trợ tránh va chạm phía trước FCA',
  'Thông báo xe trước khởi hành': 'Thông báo xe phía trước khởi hành', 'Tốc độ tối đa': 'Tốc độ tối đa (km/h)', 'Vận tốc tối đa': 'Tốc độ tối đa (km/h)',
};
// Ô nguồn ghi sai, đã đối chiếu: BMW 3 Series là sedan 5 chỗ nhưng nguồn ghi 4 (chưa có trang khác đọc được → bỏ trống);
// mức ăn xăng theo giấy chứng nhận BMW Việt Nam đăng ở bmw.vn/vi/models/bmw-3-series (tra 25/12/2026)
const FIX = { 'bmw-3-series': {
  'Số chỗ': () => null,
  'Mức tiêu thụ nhiên liệu đường hỗn hợp (lít/100 km)': (name) => (/^330i/.test(name) ? '8,04' : '7,05'),
} };
// Dòng nguồn bỏ sót, lấy ở trang hãng: toyota.com.vn/raize (tra 25/12/2026)
const ADD = { 'toyota-raize': [['Kích thước/trọng lượng', 'Số chỗ', '5']] };
// Bỏ dòng rác, đổi tên nhãn, 2 nhãn về cùng tên thì giữ ô có giá trị
function tidyRows(rows, slug, name) {
  const out = new Map();
  for (const [label, value] of rows) {
    if (JUNK.test(label)) continue;
    const l = LABELS[label] || label, fix = FIX[slug]?.[l];
    const x = fix ? fix(name) : cleanValue(l, value);
    if (out.get(l) == null) out.set(l, x);
  }
  return [...out];
}

export function tidyVersions(versions, slug) {
  return versions.filter((v) => !/\(clone\)/i.test(v.name)).map((v) => ({
    ...v,
    name: v.name.replace(/Carerra/g, 'Carrera').replace(/Ð/g, 'Đ'),
    groups: v.groups.map(([g, rows]) => [g, tidyRows([...rows, ...(ADD[slug] || []).filter((a) => a[0] === g).map(([, l, x]) => [l, x])], slug, v.name)]).filter(([, rows]) => rows.length),
  }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = new URL('../data/o-to-thong-so.json', import.meta.url).pathname;
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [slug, m] of Object.entries(data.models)) m.versions = tidyVersions(m.versions, slug);
  fs.writeFileSync(file, JSON.stringify(data) + '\n');
}
