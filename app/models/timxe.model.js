// Tìm xe hợp với người dùng: lọc theo ngân sách (giá đề xuất bản rẻ nhất) và loại xe,
// xếp theo tổng chi phí N năm = giá lăn bánh bản rẻ nhất + tiền xăng.
// Chạy được cả lúc build lẫn trên trình duyệt (build chép sang /js/models/).
import { rollOn } from './lanbanh.model.js';

export const BUDGETS = [
  { value: 'duoi-25', label: 'Dưới 25 tr', min: 0, max: 25e6 },
  { value: '25-40', label: '25–40 tr', min: 25e6, max: 40e6 },
  { value: '40-60', label: '40–60 tr', min: 40e6, max: 60e6 },
  { value: '60-100', label: '60–100 tr', min: 60e6, max: 100e6 },
  { value: 'tren-100', label: 'Trên 100 tr', min: 100e6, max: Infinity },
];
export const KMS = [10, 20, 30, 50];
export const DAYS = 26; // ngày đi mỗi tháng, giống các công cụ khác
export const YEARS = 3;

// cars: [{ slug, name, type, price, l100, method }] (price = giá đề xuất bản rẻ nhất)
export function rank(cars, { budget, km, type = '', area }, { fuelPrice, fees, years = YEARS, top = 5 }) {
  const b = BUDGETS.find((x) => x.value === budget) || BUDGETS[1];
  return cars
    .filter((c) => c.price >= b.min && c.price < b.max && (!type || c.type === type))
    .map((c) => {
      const rollon = rollOn(c.price, area, fees).total;
      const fuelMonth = km * DAYS * c.l100 / 100 * fuelPrice;
      return { ...c, rollon, fuelMonth, total: rollon + fuelMonth * 12 * years };
    })
    .sort((a, z) => a.total - z.total || a.name.localeCompare(z.name))
    .slice(0, top);
}
