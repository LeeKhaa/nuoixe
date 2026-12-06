// Các ô nhập của công cụ trả góp + chữ hiển thị kết quả.
// Dùng chung cho controller (vẽ trang lúc build) và trình duyệt (kiểm lỗi, vẽ lại kết quả).
import { parseSo, formatSo, formatVND } from './so.js';

// group 'chung': 1 ô cho cả trang · group 'goi': mỗi gói một bộ (gói thứ i > 1 thêm hậu tố i vào id và param: down2, tt2…)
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

export const MAX_PLANS = 3;
export const LETTERS = 'ABC';
// Gói thứ i (0, 1, 2) → hậu tố '', '2', '3'. Nhận cả 'a' / 'b' như bản 2 gói trước đây.
export const suffix = (i) => { const n = i === 'a' ? 0 : i === 'b' ? 1 : i; return n > 0 ? String(n + 1) : ''; };
export const idOf = (f, i = 0) => f.id + (f.group === 'goi' ? suffix(i) : '');
export const paramOf = (f, i = 0) => (f.param || f.id) + (f.group === 'goi' ? suffix(i) : '');
export const planLabel = (i, name) => `Gói ${LETTERS[i]}${name ? ` · ${name}` : ''}`;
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

// Bảng so các gói (mỗi gói 1 cột), đã định dạng. Dùng chung cho HTML dựng lúc build và trình duyệt.
// plans[i]: kết quả plan() hoặc null nếu ô của gói đó đang lỗi. Gói rẻ nhất = tổng phải trả ít nhất.
const NONE = '–';
export function cheapestOf(plans) {
  const t = plans.map((p) => (p ? p.totalPaid : null)).filter((x) => x !== null);
  if (t.length < 2) return null;
  return plans.findIndex((p) => p && p.totalPaid === Math.min(...t));
}
export function planTable(plans, labels) {
  const many = plans.length > 1;
  const cheapest = cheapestOf(plans);
  const valid = plans.filter(Boolean);
  const minMonthly = Math.min(...valid.map((p) => p.monthly));
  // "thấp nhất" chỉ ghi khi gói trả tháng ít nhất KHÔNG phải gói rẻ nhất cả kỳ (cái bẫy cần thấy)
  const lowIdx = many && valid.length > 1 ? plans.findIndex((p) => p && p.monthly === minMonthly) : -1;
  const best = (i) => cheapest === i;
  const max = Math.max(0, ...valid.map((p) => p.totalPaid));
  const row = (key, label, fn, extra = {}) => ({ key, label, ...extra, cells: plans.map((p, i) => ({ text: p ? fn(p, i) : NONE, best: best(i) })) });
  const rows = [
    { ...row('monthly', 'Trả mỗi tháng', (p) => formatVND(p.monthly), { big: true }),
      cells: plans.map((p, i) => ({ text: p ? formatVND(p.monthly) : NONE, best: best(i), low: lowIdx === i && lowIdx !== cheapest })) },
    row('down', 'Trả trước', (p) => formatVND(p.down)),
    row('loan', 'Số tiền vay', (p) => formatVND(p.loan)),
    row('upfront', 'Trả thêm lúc ký', (p) => formatVND(p.upfront)),
    row('interest', 'Tổng tiền lãi', (p) => formatVND(p.interest)),
    row('fees', 'Tổng các loại phí', (p) => formatVND(p.fees)),
    { ...row('total', 'Tổng phải trả', (p) => formatVND(p.totalPaid), { total: true }),
      cells: plans.map((p, i) => ({ text: p ? formatVND(p.totalPaid) : NONE, best: best(i), share: p && max ? `${((p.totalPaid / max) * 100).toFixed(1)}%` : '0%' })) },
  ];
  if (many) {
    const min = cheapest === null ? null : plans[cheapest].totalPaid;
    rows.push(row('diff', 'Đắt hơn gói rẻ nhất', (p, i) => (min === null ? NONE : i === cheapest ? '—' : Math.round(p.totalPaid - min) === 0 ? 'Bằng nhau' : `+${formatVND(p.totalPaid - min)}`), { diff: true }));
  }
  rows.push(row('extra', 'Đắt hơn mua thẳng', (p) => formatVND(p.totalExtra)));
  rows.push(row('apr', 'Lãi suất thật', (p) => `${pct(p.realYearly)}/năm`, { strong: true }));
  return { head: labels.map((label, i) => ({ label, best: best(i), tag: best(i) ? 'Rẻ nhất' : '' })), rows };
}

// Câu kết luận dưới bảng: gói nào rẻ nhất cả kỳ, và cảnh báo khi gói trả tháng ít nhất lại tốn hơn.
// inputs[i]: { months, method } của gói i (để nói lý do), letters: 'A', 'B'…
export function verdict(plans, inputs) {
  const c = cheapestOf(plans);
  if (c === null) return '';
  const L = (i) => `Gói ${LETTERS[i]}`;
  const others = plans.map((p, i) => i).filter((i) => i !== c && plans[i]);
  if (others.every((i) => Math.round(plans[i].totalPaid - plans[c].totalPaid) === 0)) return 'Các gói tốn bằng nhau cả kỳ.';
  let s = `${L(c)} rẻ nhất cả kỳ.`;
  const minM = Math.min(...plans.filter(Boolean).map((p) => p.monthly));
  const low = plans.findIndex((p) => p && p.monthly === minM);
  if (low !== c && plans[low].monthly < plans[c].monthly) {
    const why = [];
    if (inputs[low].months > inputs[c].months) why.push('kỳ hạn dài hơn');
    if (inputs[low].method === 'phang' && inputs[c].method !== 'phang') why.push('tính lãi phẳng');
    s += ` ${L(low)} trả mỗi tháng ít nhất nhưng tổng phải trả nhiều hơn ${L(c)} ${formatVND(plans[low].totalPaid - plans[c].totalPaid)}${why.length ? ` vì ${why.join(' và ')}` : ''}.`;
  }
  return s;
}
