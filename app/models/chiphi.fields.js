// Các ô nhập của công cụ chi phí: nhãn, đơn vị, giới hạn, tên trên URL.
// Dùng chung cho controller (vẽ form) và trình duyệt (kiểm lỗi từng ô).
import { parseSo } from './so.js';

// group: 'chung' (dùng cho cả 2 xe) hoặc 'xe' (mỗi xe một bộ; xe B thêm hậu tố 2 vào id và param)
export const FIELDS = [
  { id: 'km', group: 'chung', label: 'Quãng đường mỗi ngày', unit: 'km/ngày', min: 0.1, max: 500, required: true, decimal: true, hint: 'Tính cả đi và về.' },
  { id: 'days', param: 'ng', group: 'chung', label: 'Số ngày đi mỗi tháng', unit: 'ngày', min: 1, max: 31, required: true },
  { id: 'weekend', param: 'ck', group: 'chung', label: 'Đi thêm mỗi cuối tuần', unit: 'km/tuần', min: 0, max: 2000, decimal: true, hint: 'Không bắt buộc. Tính 4,33 tuần mỗi tháng.' },
  { id: 'price', param: 'gx', group: 'chung', label: 'Giá xăng', unit: 'đ/lít', min: 1000, max: 100000, required: true },
  { id: 'parking', param: 'gui', group: 'chung', label: 'Gửi xe', unit: 'đ/tháng', min: 0, max: 10000000 },
  { id: 'wash', param: 'rua', group: 'chung', label: 'Rửa xe', unit: 'đ/tháng', min: 0, max: 10000000 },
  { id: 'l100', param: 'l', group: 'xe', label: 'Mức ăn xăng', unit: 'L/100 km', min: 0.5, max: 10, required: true, decimal: true },
  { id: 'oilCost', param: 'nt', group: 'xe', label: 'Thay nhớt, mỗi lần', unit: 'đ', min: 0, max: 5000000 },
  { id: 'oilKm', param: 'nk', group: 'xe', label: 'Thay nhớt sau mỗi', unit: 'km', min: 300, max: 20000, hint: 'Chu kỳ ghi trong sổ bảo hành xe.' },
  { id: 'service', param: 'bd', group: 'xe', label: 'Bảo dưỡng khác', unit: 'đ/năm', min: 0, max: 50000000 },
  { id: 'insurance', param: 'bh', group: 'xe', label: 'Bảo hiểm', unit: 'đ/năm', min: 0, max: 10000000 },
];

export const paramOf = (f, car = 'a') => (f.param || f.id) + (car === 'b' && f.group === 'xe' ? '2' : '');

// Kiểm 1 ô. Trả { value, error }: value null = ô trống (hợp lệ nếu không bắt buộc).
export function checkField(f, raw) {
  const { value, error } = parseSo(raw);
  if (error) return { value: null, error };
  if (value === null) return { value: null, error: f.required ? 'Ô này cần có số.' : null };
  if (value < f.min || value > f.max) {
    const fmt = (n) => String(n).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return { value: null, error: `Nhập từ ${fmt(f.min)} đến ${fmt(f.max)} ${f.unit}.` };
  }
  return { value, error: null };
}

// Ràng buộc giữa các ô: có giá thay nhớt thì phải có chu kỳ, và ngược lại.
export function crossCheck(v) {
  const errors = {};
  if (v.oilCost && !v.oilKm) errors.oilKm = 'Nhập cả số km mỗi lần thay nhớt.';
  if (v.oilKm && !v.oilCost) errors.oilCost = 'Nhập cả tiền mỗi lần thay nhớt.';
  return errors;
}
