// Mức phạt xe máy, ô tô: định dạng số tiền và tìm lỗi (bỏ dấu để gõ "den do" cũng ra "đèn đỏ").
import { formatSo } from './so.js';

const tr = (n) => formatSo(n / 1e6, 1).replace(/,0$/, '');
function range(i) {
  if (i.min >= 1e6) return `${tr(i.min)}–${tr(i.max)} triệu`;
  if (i.max >= 1e6) return `${formatSo(i.min)} đ–${tr(i.max)} triệu`;
  return `${formatSo(i.min)}–${formatSo(i.max)} đ`;
}
// per: phạt theo đầu người ("người vượt"); không có max: chỉ tịch thu, tước bằng (không phạt tiền)
export function money(i) {
  if (i.warning) return 'Cảnh cáo';
  if (!i.max) return 'Không phạt tiền';
  return i.per ? `${range(i)} / ${i.per}` : range(i);
}

export const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

// Lọc theo nhóm (rỗng = tất cả), loại xe và chữ tìm; mọi từ gõ vào đều phải có trong tên lỗi.
// Loại xe (ô tô): lỗi không ghi xe là lỗi chung mọi ô tô; "con" chỉ lấy lỗi chung,
// "khach"/"tai" lấy lỗi chung cộng lỗi riêng của loại đó.
export function match(item, group, q, xe = '') {
  if (group && item.group !== group) return false;
  if (xe && item.xe && item.xe !== xe) return false;
  const words = fold(q).split(/\s+/).filter(Boolean);
  const hay = fold(item.name);
  return words.every((w) => hay.includes(w));
}
