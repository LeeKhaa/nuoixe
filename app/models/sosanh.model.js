// So sánh 2 xe: giá mua + tiền xăng sau N năm. Chạy cả lúc build lẫn trên trình duyệt (build chép sang /js/models/).
// Chỉ tính những khoản có số liệu có nguồn: giá đề xuất của hãng và mức ăn xăng hãng công bố.
// Nhớt, bảo dưỡng, bảo hiểm, đăng ký… KHÔNG tính vì chưa có nguồn đáng tin; trang ghi rõ điều này.
import { fuelMonthly } from './chiphi.model.js';
import { formatVND, formatSo } from './so.js';

// car: { name, priceMin, l100, method, tank }
export function costOf(car, { kmPerDay, daysPerMonth = 26, years = 3, fuelPrice }) {
  const f = fuelMonthly({ kmPerDay, daysPerMonth, l100: car.l100, fuelPrice });
  const months = years * 12;
  const fuelTotal = f.cost * months;
  return {
    price: car.priceMin,
    kmPerLitre: 100 / car.l100,
    fullTank: car.tank * fuelPrice,
    tankRange: car.tank * (100 / car.l100),
    fuelMonth: f.cost,
    litresMonth: f.litres,
    fuelTotal,
    km: f.km * months,
    total: car.priceMin + fuelTotal,
  };
}

// Số tháng để khoản tiết kiệm xăng bù được phần giá mua đắt hơn (null nếu không bao giờ bù được).
export function breakEvenMonths(a, b) {
  const [cheapBuy, dearBuy] = a.price <= b.price ? [a, b] : [b, a];
  const extra = dearBuy.price - cheapBuy.price;
  const saving = cheapBuy.fuelMonth - dearBuy.fuelMonth;
  if (extra === 0 || saving <= 0) return null;
  return extra / saving;
}

export function compare2(carA, carB, input) {
  const a = costOf(carA, input);
  const b = costOf(carB, input);
  const diff = a.total - b.total;
  return {
    a, b,
    cheaper: diff === 0 ? null : diff < 0 ? 'a' : 'b',
    diff: Math.abs(diff),
    fuelDiffMonth: Math.abs(a.fuelMonth - b.fuelMonth),
    breakEven: breakEvenMonths(a, b),
    sameMethod: carA.method === carB.method,
  };
}

// Các dòng của bảng so sánh, đã định dạng. better: 'a' | 'b' | null (ô có số thấp hơn/tốt hơn được tô).
// Dùng chung cho HTML dựng sẵn và JavaScript trên trình duyệt để hai bên luôn giống nhau.

const lower = (x, y) => (Math.round(x) === Math.round(y) ? null : x < y ? 'a' : 'b');
const higher = (x, y) => (Math.round(x * 10) === Math.round(y * 10) ? null : x > y ? 'a' : 'b');

export function rows(r, carA, carB, years) {
  const { a, b } = r;
  return [
    { key: 'price', label: 'Giá đề xuất thấp nhất', a: formatVND(a.price), b: formatVND(b.price), better: lower(a.price, b.price) },
    { key: 'l100', label: 'Ăn xăng (hãng công bố)', a: `${formatSo(carA.l100, 2)} L/100 km`, b: `${formatSo(carB.l100, 2)} L/100 km`, better: r.sameMethod ? lower(carA.l100 * 100, carB.l100 * 100) : null },
    { key: 'kml', label: 'Đi được mỗi lít', a: `${formatSo(a.kmPerLitre, 1)} km`, b: `${formatSo(b.kmPerLitre, 1)} km`, better: r.sameMethod ? higher(a.kmPerLitre, b.kmPerLitre) : null },
    { key: 'tank', label: 'Bình xăng', a: `${formatSo(carA.tank, 1)} lít`, b: `${formatSo(carB.tank, 1)} lít`, better: null },
    { key: 'range', label: 'Một bình đầy đi được', a: `${formatSo(a.tankRange)} km`, b: `${formatSo(b.tankRange)} km`, better: r.sameMethod ? higher(a.tankRange, b.tankRange) : null },
    { key: 'fullTank', label: 'Đổ đầy bình', a: formatVND(a.fullTank), b: formatVND(b.fullTank), better: null },
    { key: 'fuelMonth', label: 'Tiền xăng mỗi tháng', a: formatVND(a.fuelMonth), b: formatVND(b.fuelMonth), better: r.sameMethod ? lower(a.fuelMonth, b.fuelMonth) : null },
    { key: 'fuelTotal', label: `Tiền xăng ${years} năm`, a: formatVND(a.fuelTotal), b: formatVND(b.fuelTotal), better: r.sameMethod ? lower(a.fuelTotal, b.fuelTotal) : null },
    { key: 'total', label: `Giá xe + xăng ${years} năm`, a: formatVND(a.total), b: formatVND(b.total), better: lower(a.total, b.total), strong: true },
  ];
}

// Câu kết luận ngắn, viết bằng code từ số đã tính (không để AI viết số).
export function summary(r, carA, carB, years) {
  if (!r.cheaper) return `Sau ${years} năm, ${carA.name} và ${carB.name} tốn gần như bằng nhau (giá xe + xăng).`;
  const [win, lose] = r.cheaper === 'a' ? [carA, carB] : [carB, carA];
  let s = `Sau ${years} năm, ${win.name} tốn ít hơn ${lose.name} khoảng ${formatVND(r.diff)} (giá xe + xăng).`;
  if (!r.sameMethod) return s + ' Hai xe đo ăn xăng theo cách khác nhau nên phần tiền xăng chỉ để tham khảo.';
  if (r.breakEven !== null) {
    const [dear] = r.a.price > r.b.price ? [carA] : [carB];
    const months = Math.ceil(r.breakEven);
    s += months <= years * 12
      ? ` ${dear.name} đắt hơn lúc mua nhưng tiết kiệm xăng hơn, bù lại sau khoảng ${formatSo(months)} tháng.`
      : ` ${dear.name} tiết kiệm xăng hơn nhưng phải khoảng ${formatSo(months)} tháng (${formatSo(months / 12, 1)} năm) mới bù được phần giá mua đắt hơn.`;
  }
  return s;
}
