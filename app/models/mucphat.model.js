// Mức phạt xe máy: định dạng số tiền và tìm lỗi (bỏ dấu để gõ "den do" cũng ra "đèn đỏ").
import { formatSo } from './so.js';

const tr = (n) => formatSo(n / 1e6, 1).replace(/,0$/, '');
export function money(i) {
  if (i.warning) return 'Cảnh cáo';
  if (i.min >= 1e6) return `${tr(i.min)}–${tr(i.max)} triệu`;
  if (i.max >= 1e6) return `${formatSo(i.min)} đ–${tr(i.max)} triệu`;
  return `${formatSo(i.min)}–${formatSo(i.max)} đ`;
}

export const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

// Lọc theo nhóm (rỗng = tất cả) và chữ tìm; mọi từ gõ vào đều phải có trong tên lỗi.
export function match(item, group, q) {
  if (group && item.group !== group) return false;
  const words = fold(q).split(/\s+/).filter(Boolean);
  const hay = fold(item.name);
  return words.every((w) => hay.includes(w));
}
