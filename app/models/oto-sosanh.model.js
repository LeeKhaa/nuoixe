// Câu tóm tắt khi so sánh 2 ô tô, chỉ từ số có thật của cả hai xe (thiếu số thì bỏ dòng đó).
// Dùng chung cho build và trình duyệt. x, y: { name, num: { min, lb, l100, hp, seats, dai, coSo } }
import { formatGia } from './so.js';

const vn = (n) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 });

export function summary(x, y) {
  const line = (key, more, text) => {
    const a = x.num[key], b = y.num[key];
    if (a == null || b == null || a === b) return null;
    const [w, l] = (more ? a > b : a < b) ? [x, y] : [y, x];
    return text(w, l, Math.abs(a - b), w.num[key], l.num[key]);
  };
  return [
    line('min', false, (w, l, d) => `${w.name} rẻ hơn ${formatGia(d)} (giá bản thấp nhất ${formatGia(w.num.min)} so với ${formatGia(l.num.min)}).`),
    line('lb', false, (w, l, d) => `Lăn bánh ở Hà Nội bản thấp nhất, ${w.name} ít hơn ${formatGia(d)}.`),
    line('l100', false, (w, l, d, a, b) => `${w.name} ăn xăng ít hơn: ${vn(a)} so với ${vn(b)} lít/100 km (đường hỗn hợp, bản tiết kiệm nhất).`),
    line('hp', true, (w, l, d, a, b) => `${w.name} mạnh hơn: ${vn(a)} so với ${vn(b)} mã lực (bản mạnh nhất).`),
    line('seats', true, (w, l, d, a, b) => `${w.name} nhiều chỗ hơn: ${a} so với ${b} chỗ.`),
    line('coSo', true, (w, l, d, a, b) => `${w.name} có trục cơ sở dài hơn ${vn(d)} mm (${vn(a)} so với ${vn(b)} mm).`),
  ].filter(Boolean);
}
