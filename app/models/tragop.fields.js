// Các ô nhập của công cụ trả góp + chữ hiển thị kết quả.
// Dùng chung cho controller (vẽ trang lúc build) và trình duyệt (kiểm lỗi, vẽ lại kết quả).
import { parseSo, formatSo, formatVND } from './so.js';

// group 'chung': 1 ô cho cả trang · group 'goi': mỗi gói một bộ (gói B thêm hậu tố 2 vào id và param)
// units: ô có chọn đơn vị (select tên id + 'U'); giới hạn min/max theo từng đơn vị.
export const FIELDS = [
  { id: 'price', param: 'gia', group: 'chung', label: 'Giá xe', unit: 'đ', min: 1000000, max: 2000000000, required: true, hint: 'Giá bạn được báo ở cửa hàng, gồm cả phí ra biển nếu trả góp cả phần đó.' },
  { id: 'down', param: 'tt', group: 'goi', label: 'Trả trước', required: true, decimal: true,
    units: [{ value: 'pct', label: '%', min: 0, max: 90 }, { value: 'vnd', label: 'đ', min: 0, max: 2000000000 }] },
  { id: 'months', param: 'ky', group: 'goi', label: 'Kỳ hạn', unit: 'tháng', min: 6, max: 36, required: true, integer: true },
  { id: 'rate', param: 'ls', group: 'goi', label: 'Lãi suất', required: true, decimal: true, hint: 'Gói "0%" thì nhập 0.',
    units: [{ value: 'thang', label: '%/tháng', min: 0, max: 10 }, { value: 'nam', label: '%/năm', min: 0, max: 120 }] },
  { id: 'insurance', param: 'bh', group: 'goi', label: 'Bảo hiểm khoản vay', unit: '% khoản vay', min: 0, max: 20, decimal: true, hint: 'Thường trả 1 lần lúc ký. Hỏi rõ cửa hàng có bắt buộc không.' },
  { id: 'processing', param: 'hs', group: 'goi', label: 'Phí hồ sơ', unit: 'đ', min: 0, max: 50000000, hint: 'Trả 1 lần lúc ký.' },
  { id: 'collection', param: 'th', group: 'goi', label: 'Phí thu hộ', unit: 'đ/tháng', min: 0, max: 5000000, hint: 'Cộng vào mỗi kỳ trả.' },
];

export const METHODS = [
  { value: 'giam-dan', label: 'Giảm dần (tính trên dư nợ còn lại)' },
  { value: 'phang', label: 'Phẳng (tính trên số vay ban đầu)' },
];

export const idOf = (f, plan = 'a') => f.id + (plan === 'b' && f.group === 'goi' ? '2' : '');
export const paramOf = (f, plan = 'a') => (f.param || f.id) + (plan === 'b' && f.group === 'goi' ? '2' : '');
const fmt = (n) => String(n).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// Kiểm 1 ô. unit: giá trị đơn vị đang chọn (với ô có units). Trả { value, error }.
export function checkField(f, raw, unit) {
  const { value, error } = parseSo(raw);
  if (error) return { value: null, error };
  if (value === null) return { value: null, error: f.required ? 'Ô này cần có số.' : null };
  const u = f.units ? f.units.find((x) => x.value === unit) || f.units[0] : f;
  const label = f.units ? u.label : f.unit;
  if (value < u.min || value > u.max) return { value: null, error: `Nhập từ ${fmt(u.min)} đến ${fmt(u.max)} ${label}.` };
  if (f.integer && !Number.isInteger(value)) return { value: null, error: `Nhập số ${label} tròn.` };
  return { value, error: null };
}

// Ràng buộc giữa các ô của 1 gói: trả trước phải nhỏ hơn giá xe.
export function crossCheck(v, price) {
  const errors = {};
  if (v.downUnit === 'vnd' && price && v.down !== null && v.down >= price) errors.down = 'Trả trước phải ít hơn giá xe.';
  return errors;
}

// Đổi giá trị đã kiểm sang tham số cho tragop.plan()
export function toPlanInput(price, v) {
  return {
    price,
    ...(v.downUnit === 'vnd' ? { down: v.down } : { downPct: v.down }),
    months: v.months,
    ratePct: v.rate,
    rateUnit: v.rateUnit,
    method: v.method,
    insurancePct: v.insurance || 0,
    processingFee: v.processing || 0,
    feeMonthly: v.collection || 0,
  };
}

const pct = (x, d = 1) => `${formatSo(x * 100, d)}%`;

// Các dòng so sánh trong bảng kết quả
export function summaryRows(p) {
  return [
    { key: 'down', label: 'Trả trước', value: formatVND(p.down) },
    { key: 'loan', label: 'Số tiền vay', value: formatVND(p.loan) },
    { key: 'upfront', label: 'Trả thêm lúc ký', value: formatVND(p.upfront), hint: 'bảo hiểm + phí hồ sơ' },
    { key: 'interest', label: 'Tổng tiền lãi', value: formatVND(p.interest) },
    { key: 'fees', label: 'Tổng các loại phí', value: formatVND(p.fees) },
    { key: 'total', label: 'Tổng phải trả', value: formatVND(p.totalPaid), strong: true },
    { key: 'extra', label: 'Đắt hơn mua thẳng', value: formatVND(p.totalExtra), strong: true },
    { key: 'apr', label: 'Lãi suất thật', value: `${pct(p.realYearly)}/năm`, strong: true },
  ];
}

// Câu giải thích vì sao lãi thật khác lãi quảng cáo.
export function explain(p, name = 'Gói này') {
  if (!p.causes.length) return p.realYearly > 0 ? [] : [`${name} không có lãi hay phí nào: tổng phải trả bằng giá xe.`];
  const lines = [];
  for (const c of p.causes) {
    if (c.key === 'phang') {
      const times = p.rateMonthly > 0 ? p.realMonthly / p.rateMonthly : 0;
      lines.push(`${name} tính lãi phẳng: tháng nào cũng tính lãi trên toàn bộ ${formatVND(p.loan)} dù bạn đã trả bớt nợ, nên lãi thật là ${pct(p.realMonthly, 2)}/tháng (${pct(p.realYearly)}/năm), gấp ${formatSo(times, 1)} lần con số quảng cáo ${pct(p.rateMonthly, 2)}/tháng.`);
    }
    if (c.key === 'bao-hiem') lines.push(`Bảo hiểm khoản vay ${formatVND(c.amount)} trả lúc ký: bạn vay ${formatVND(p.loan)} nhưng thực chất chỉ nhận được ${formatVND(p.loan - p.upfront)}.`);
    if (c.key === 'ho-so') lines.push(`Phí hồ sơ ${formatVND(c.amount)} trả lúc ký cũng làm số tiền thực nhận ít đi.`);
    if (c.key === 'thu-ho') lines.push(`Phí thu hộ cộng thêm ${formatVND(c.amount)} cả kỳ.`);
  }
  if (p.rateMonthly === 0 && p.realYearly > 0) lines.unshift(`${name} quảng cáo 0% nhưng lãi suất thật là ${pct(p.realYearly)}/năm, do các khoản phí dưới đây.`);
  return lines;
}

// Câu so sánh 2 gói (theo tổng phải trả)
export function compareLine(a, b) {
  const d = a.totalPaid - b.totalPaid;
  if (d === 0) return 'Hai gói tốn bằng nhau.';
  return d < 0 ? `Gói A rẻ hơn gói B ${formatVND(-d)} cả kỳ.` : `Gói B rẻ hơn gói A ${formatVND(d)} cả kỳ.`;
}
