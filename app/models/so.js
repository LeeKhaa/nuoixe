// Đọc và viết số kiểu Việt Nam: "20.000" = hai mươi nghìn, "2,23" = hai phẩy hai ba.
// Dùng chung cho build (Node) và trình duyệt (bản React import thẳng).

// Trả { value, error }: ô trống → value null; chữ/không hợp lệ → error.
export function parseSo(input) {
  const s = String(input ?? '').trim().replace(/\s+/g, '').replace(/đ$/i, '');
  if (s === '') return { value: null, error: null };
  let t;
  if (s.includes(',')) t = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) t = s.replace(/\./g, '');
  else t = s;
  if (!/^-?\d+(\.\d+)?$/.test(t)) return { value: null, error: 'Chỉ nhập số, ví dụ 20.000 hoặc 2,23.' };
  return { value: Number(t), error: null };
}

const nf = (d) => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });

export function formatSo(n, digits = 0) {
  return Number.isFinite(n) ? nf(digits).format(n) : '–';
}

export function formatVND(n) {
  return Number.isFinite(n) ? `${nf(0).format(Math.round(n))} đ` : '–';
}

// Số cho ô nhập: 20000 → "20.000", 2.23 → "2,23"
export function toInput(n) {
  if (!Number.isFinite(n)) return '';
  return Number.isInteger(n) ? nf(0).format(n) : String(n).replace('.', ',');
}

// Số triệu gọn: 57090000 → "57,09" · 48200000 → "48,2"
export function formatTr(n) {
  return formatSo(Math.round(n / 10000) / 100, 2).replace(/,?0+$/, '');
}

// Khoảng giá: "57,09–58,79 tr" hoặc "56,69 tr"
export function formatTrRange(min, max) {
  return min === max || !max ? `${formatTr(min)} tr` : `${formatTr(min)}–${formatTr(max)} tr`;
}

// Giá ô tô gọn: 569900000 → "569,9 triệu" · 1250000000 → "1,25 tỷ"
export function formatGia(n) {
  if (!Number.isFinite(n)) return '–';
  const trim = (s) => s.replace(/(,\d*?)0+$/, '$1').replace(/,$/, '');
  return n >= 1e9 ? `${trim(formatSo(n / 1e9, 3))} tỷ` : `${trim(formatSo(n / 1e6, 2))} triệu`;
}

// Khoảng giá ô tô: "569–705 triệu", "1,039–1,25 tỷ", "899 triệu – 1,149 tỷ"
export function formatGiaRange(min, max) {
  if (min === max || !max) return formatGia(min);
  const a = formatGia(min), b = formatGia(max), unit = (s) => s.split(' ').pop();
  return unit(a) === unit(b) ? `${a.replace(/ \S+$/, '')}–${b}` : `${a} – ${b}`;
}
