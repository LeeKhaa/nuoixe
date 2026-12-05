// Đọc và viết số kiểu Việt Nam: "20.000" = hai mươi nghìn, "2,23" = hai phẩy hai ba.
// Dùng chung cho build (Node) và trình duyệt (chép sang dist/js/models/).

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
