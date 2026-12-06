// So sánh 2 xe: thông số hãng công bố, giá lăn bánh ước tính và tiền xăng sau N năm.
// Chạy cả lúc build lẫn trên trình duyệt (build chép sang /js/models/).
// Chỉ dùng số có nguồn: giá đề xuất, thông số trên trang sản phẩm của hãng, biểu thuế phí nhà nước.
// Nhớt, bảo dưỡng, chênh giá đại lý… KHÔNG tính vì chưa có nguồn đáng tin; trang ghi rõ điều này.
import { fuelMonthly } from './chiphi.model.js';
import { rollOn } from './lanbanh.model.js';
import { formatVND, formatSo } from './so.js';

export const HP_PER_KW = 1.341; // mã lực (hp) = kW × 1,341

// car: { name, priceMin, l100, method, tank, cc, specs }
export function costOf(car, { kmPerDay, daysPerMonth = 26, years = 3, fuelPrice, area = 'kv2', fees }) {
  const f = fuelMonthly({ kmPerDay, daysPerMonth, l100: car.l100, fuelPrice });
  const months = years * 12;
  const fuelTotal = f.cost * months;
  const roll = rollOn(car.priceMin, area, fees);
  return {
    price: car.priceMin,
    roll,
    kmPerLitre: 100 / car.l100,
    fullTank: car.tank * fuelPrice,
    tankRange: car.tank * (100 / car.l100),
    fuelMonth: f.cost,
    litresMonth: f.litres,
    fuelTotal,
    km: f.km * months,
    total: roll.total + fuelTotal,
  };
}

// Số tháng để khoản tiết kiệm xăng bù được phần tiền lăn bánh đắt hơn (null nếu không bao giờ bù được).
export function breakEvenMonths(a, b) {
  const [cheapBuy, dearBuy] = a.roll.total <= b.roll.total ? [a, b] : [b, a];
  const extra = dearBuy.roll.total - cheapBuy.roll.total;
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

const NA = 'Hãng chưa công bố';
const lower = (x, y) => (x == null || y == null || Math.round(x) === Math.round(y) ? null : x < y ? 'a' : 'b');
const higher = (x, y) => (x == null || y == null || Math.round(x * 10) === Math.round(y * 10) ? null : x > y ? 'a' : 'b');
const fmt = (v, f) => (v == null ? NA : f(v));
const num = (v) => formatSo(v, (String(v).split('.')[1] || '').length); // giữ đúng số lẻ hãng ghi
export const power = (p) => `${num(p.kw)} kW (≈ ${formatSo(p.kw * HP_PER_KW, 1)} mã lực) tại ${formatSo(p.rpm)} vòng/phút`;
export const torque = (t) => `${num(t.nm)} Nm tại ${formatSo(t.rpm)} vòng/phút`;
export const trunk = (sp) => (sp?.trunk ? (sp.trunk.note ? `${sp.trunk.note[0].toUpperCase()}${sp.trunk.note.slice(1)}` : `${formatSo(sp.trunk.litres, 1)} lít`) : sp?.trunkNote || NA);

// Các dòng của bảng so sánh, chia nhóm, đã định dạng. better: 'a' | 'b' | null (ô tốt hơn được tô).
// Chiều cao yên, khối lượng không tô: thấp/nhẹ hợp người này nhưng không hẳn "tốt hơn" với người khác.
// Dùng chung cho HTML dựng sẵn và JavaScript trên trình duyệt để hai bên luôn giống nhau.
export function rows(r, carA, carB, years, areaLabel = '') {
  const { a, b } = r;
  const sa = carA.specs || {}, sb = carB.specs || {};
  const fuelOk = r.sameMethod;
  return [
    { group: 'Giá' },
    { key: 'price', label: 'Giá đề xuất thấp nhất', a: formatVND(a.price), b: formatVND(b.price), better: lower(a.price, b.price) },
    { key: 'roll', label: `Giá lăn bánh ước tính${areaLabel ? ` (${areaLabel})` : ''}`, a: formatVND(a.roll.total), b: formatVND(b.roll.total), better: lower(a.roll.total, b.roll.total), strong: true,
      hint: `Gồm trước bạ ${formatVND(a.roll.items[0].cost)} / ${formatVND(b.roll.items[0].cost)}, biển số ${formatVND(a.roll.items[1].cost)} / ${formatVND(b.roll.items[1].cost)}, bảo hiểm ${formatVND(a.roll.items[2].cost)}` },
    { group: 'Động cơ và vận hành' },
    { key: 'cc', label: 'Dung tích xi-lanh', a: fmt(carA.cc, (v) => `${formatSo(v, 1)} cc`), b: fmt(carB.cc, (v) => `${formatSo(v, 1)} cc`), better: null },
    { key: 'power', label: 'Công suất tối đa', a: fmt(sa.power, power), b: fmt(sb.power, power), better: higher(sa.power?.kw, sb.power?.kw) },
    { key: 'torque', label: 'Mô-men xoắn cực đại', a: fmt(sa.torque, torque), b: fmt(sb.torque, torque), better: higher(sa.torque?.nm, sb.torque?.nm) },
    { key: 'l100', label: 'Ăn xăng (hãng công bố)', a: `${formatSo(carA.l100, 2)} L/100 km`, b: `${formatSo(carB.l100, 2)} L/100 km`, better: fuelOk ? lower(carA.l100 * 100, carB.l100 * 100) : null },
    { key: 'kml', label: 'Đi được mỗi lít', a: `${formatSo(a.kmPerLitre, 1)} km`, b: `${formatSo(b.kmPerLitre, 1)} km`, better: fuelOk ? higher(a.kmPerLitre, b.kmPerLitre) : null },
    { group: 'An toàn và tiện dụng' },
    { key: 'brake', label: 'Phanh', a: sa.brake?.text || NA, b: sb.brake?.text || NA, better: null },
    { key: 'seat', label: 'Chiều cao yên', a: fmt(sa.seatHeight, (v) => `${formatSo(v)} mm`), b: fmt(sb.seatHeight, (v) => `${formatSo(v)} mm`), better: null },
    { key: 'weight', label: 'Khối lượng', a: fmt(sa.weight, (w) => `${formatSo(w.kg)} kg`), b: fmt(sb.weight, (w) => `${formatSo(w.kg)} kg`), better: null },
    { key: 'trunk', label: 'Cốp dưới yên', a: trunk(sa), b: trunk(sb), better: higher(sa.trunk?.litres, sb.trunk?.litres) },
    { key: 'tank', label: 'Bình xăng', a: `${formatSo(carA.tank, 1)} lít`, b: `${formatSo(carB.tank, 1)} lít`, better: null },
    { key: 'range', label: 'Một bình đầy đi được', a: `${formatSo(a.tankRange)} km`, b: `${formatSo(b.tankRange)} km`, better: fuelOk ? higher(a.tankRange, b.tankRange) : null },
    { group: 'Tiền xăng và tổng chi phí' },
    { key: 'fullTank', label: 'Đổ đầy bình', a: formatVND(a.fullTank), b: formatVND(b.fullTank), better: null },
    { key: 'fuelMonth', label: 'Tiền xăng mỗi tháng', a: formatVND(a.fuelMonth), b: formatVND(b.fuelMonth), better: fuelOk ? lower(a.fuelMonth, b.fuelMonth) : null },
    { key: 'fuelTotal', label: `Tiền xăng ${years} năm`, a: formatVND(a.fuelTotal), b: formatVND(b.fuelTotal), better: fuelOk ? lower(a.fuelTotal, b.fuelTotal) : null },
    { key: 'total', label: `Lăn bánh + xăng ${years} năm`, a: formatVND(a.total), b: formatVND(b.total), better: lower(a.total, b.total), strong: true },
  ];
}

// Câu kết luận ngắn, viết bằng code từ số đã tính (không để AI viết số).
export function summary(r, carA, carB, years) {
  if (!r.cheaper) return `Sau ${years} năm, ${carA.name} và ${carB.name} tốn gần như bằng nhau (lăn bánh + xăng).`;
  const [win, lose] = r.cheaper === 'a' ? [carA, carB] : [carB, carA];
  let s = `Sau ${years} năm, ${win.name} tốn ít hơn ${lose.name} khoảng ${formatVND(r.diff)} (lăn bánh + xăng).`;
  if (!r.sameMethod) return s + ' Hai xe đo ăn xăng theo cách khác nhau nên phần tiền xăng chỉ để tham khảo.';
  if (r.breakEven !== null) {
    const dear = r.a.roll.total > r.b.roll.total ? carA : carB;
    const months = Math.ceil(r.breakEven);
    s += months <= years * 12
      ? ` ${dear.name} đắt hơn lúc mua nhưng tiết kiệm xăng hơn, bù lại sau khoảng ${formatSo(months)} tháng.`
      : ` ${dear.name} tiết kiệm xăng hơn nhưng phải khoảng ${formatSo(months)} tháng (${formatSo(months / 12, 1)} năm) mới bù được phần tiền mua đắt hơn.`;
  }
  return s;
}
