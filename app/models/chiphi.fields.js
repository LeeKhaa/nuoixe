// Các ô nhập của công cụ chi phí: nhãn, đơn vị, giới hạn, tên trên URL.
// Dùng chung cho controller (vẽ form) và trình duyệt (kiểm lỗi từng ô).
import { parseSo } from './so.js';

// group: 'chung' (nhập 1 lần, áp dụng cho mọi xe) hoặc 'xe' (mỗi xe một ô; xe thứ i > 1 thêm hậu tố i vào id và param).
// Nhớt dùng chung, nhưng mỗi xe có thể sửa riêng trong bảng (param ntr, nkr + hậu tố).
export const FIELDS = [
  { id: 'km', group: 'chung', label: 'Quãng đường mỗi ngày', unit: 'km/ngày', min: 0.1, max: 500, required: true, decimal: true, hint: 'Tính cả đi và về.' },
  { id: 'days', param: 'ng', group: 'chung', label: 'Số ngày đi mỗi tháng', unit: 'ngày', min: 1, max: 31, required: true },
  { id: 'weekend', param: 'ck', group: 'chung', label: 'Đi thêm mỗi cuối tuần', unit: 'km/tuần', min: 0, max: 2000, decimal: true, hint: 'Không bắt buộc. Tính 4,33 tuần mỗi tháng.' },
  { id: 'price', param: 'gx', group: 'chung', label: 'Giá xăng', unit: 'đ/lít', min: 1000, max: 100000, required: true },
  { id: 'parking', param: 'gui', group: 'chung', label: 'Gửi xe', unit: 'đ/tháng', min: 0, max: 10000000 },
  { id: 'wash', param: 'rua', group: 'chung', label: 'Rửa xe', unit: 'đ/tháng', min: 0, max: 10000000 },
  { id: 'l100', param: 'l', group: 'xe', label: 'Mức ăn xăng', unit: 'L/100 km', min: 0.5, max: 10, required: true, decimal: true },
  { id: 'oilCost', param: 'nt', group: 'chung', label: 'Thay nhớt, mỗi lần', unit: 'đ', min: 0, max: 5000000 },
  { id: 'oilKm', param: 'nk', group: 'chung', label: 'Thay nhớt sau mỗi', unit: 'km', min: 300, max: 20000, hint: 'Xem sổ bảo hành xe.' },
  { id: 'service', param: 'bd', group: 'chung', label: 'Bảo dưỡng khác', unit: 'đ/năm', min: 0, max: 50000000 },
  { id: 'insurance', param: 'bh', group: 'chung', label: 'Bảo hiểm', unit: 'đ/năm', min: 0, max: 10000000 },
];

export const MAX_CARS = 4;
export const suffix = (i) => (i > 0 ? String(i + 1) : ''); // xe 1: '', xe 2: '2'…
export const paramOf = (f, i = 0) => (f.param || f.id) + (f.group === 'xe' ? suffix(i) : '');
// Nhớt sửa riêng cho 1 xe: dùng lại giới hạn của ô nhớt chung
export const OWN_OIL = [
  { id: 'oilCost', param: 'ntr', label: 'Tiền mỗi lần thay nhớt', unit: 'đ', min: 0, max: 5000000 },
  { id: 'oilKm', param: 'nkr', label: 'Thay nhớt sau mỗi', unit: 'km', min: 300, max: 20000 },
];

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
