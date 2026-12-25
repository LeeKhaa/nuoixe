// Chi phí nuôi ô tô mỗi tháng = nhiên liệu (hoặc tiền sạc) + phí đường bộ + bảo hiểm bắt buộc + đăng kiểm (chia tháng)
// + các khoản người dùng tự nhập (gửi xe, bảo dưỡng, bảo hiểm thân vỏ, rửa xe, cầu đường).
// Dùng chung cho build và trình duyệt; biểu phí, giá điện truyền vào (có nguồn trong data/).
import { chargeCost } from './dien.model.js';

export const FIELDS = [
  { id: 'km', param: 'km', label: 'Quãng đường mỗi tháng', unit: 'km', min: 1, max: 30000, required: true },
  { id: 'use', param: 'l', label: 'Mức ăn xăng', unit: 'lít/100 km', min: 1, max: 40, required: true, decimal: true },
  { id: 'fuel', param: 'gx', label: 'Giá xăng', unit: 'đ/lít', min: 1000, max: 100000, required: true },
  { id: 'home', param: 'dn', label: 'Điện nhà dùng mỗi tháng (chưa sạc xe)', unit: 'kWh', min: 0, max: 5000, required: true },
  { id: 'parking', param: 'gui', label: 'Gửi xe', unit: 'đ/tháng', min: 0, max: 50e6 },
  { id: 'toll', param: 'cd', label: 'Cầu đường (BOT)', unit: 'đ/tháng', min: 0, max: 50e6 },
  { id: 'wash', param: 'rua', label: 'Rửa xe, chăm sóc', unit: 'đ/tháng', min: 0, max: 50e6 },
  { id: 'service', param: 'bd', label: 'Bảo dưỡng, lốp, ắc quy', unit: 'đ/năm', min: 0, max: 500e6 },
  { id: 'hull', param: 'tv', label: 'Bảo hiểm thân vỏ', unit: 'đ/năm', min: 0, max: 500e6 },
];

// v: giá trị các ô (null = chưa nhập); car: { dien, cho }; fees: phi-lan-banh-o-to.json; power: dien.json
export function carCost(v, car, fees, power) {
  const used = (v.km * v.use) / 100; // lít hoặc kWh mỗi tháng
  const bh = fees.baoHiem;
  const items = [
    car.dien ? { key: 'charge', label: 'Tiền sạc ở nhà', cost: chargeCost(v.home, used, power).withVat, note: `${Math.round(used)} kWh` }
      : { key: 'fuel', label: 'Tiền xăng, dầu', cost: used * v.fuel, note: `${String(Math.round(used * 10) / 10).replace('.', ',')} lít` },
    { key: 'road', label: 'Phí đường bộ', cost: fees.duongBo.monthly },
    { key: 'tnds', label: 'Bảo hiểm bắt buộc', cost: ((car.cho === 'tu6' ? bh.tu6 : bh.duoi6) * (1 + bh.vat)) / 12 },
    { key: 'parking', label: 'Gửi xe', cost: v.parking },
    { key: 'toll', label: 'Cầu đường', cost: v.toll },
    { key: 'wash', label: 'Rửa xe, chăm sóc', cost: v.wash },
    { key: 'service', label: 'Bảo dưỡng, lốp, ắc quy', cost: v.service == null ? null : v.service / 12 },
    { key: 'hull', label: 'Bảo hiểm thân vỏ', cost: v.hull == null ? null : v.hull / 12 },
  ].map((i) => ({ ...i, cost: i.cost == null ? null : Math.round(i.cost) }));
  const month = items.reduce((s, i) => s + (i.cost ?? 0), 0);
  return { items, month, year: month * 12, perKm: Math.round(month / v.km) };
}
