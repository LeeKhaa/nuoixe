// Model chi phí nuôi xe. Hàm thuần: nhận số, trả số. Không làm tròn ở giữa, chỉ làm tròn khi hiển thị.
// Dùng chung cho build (Node) và trình duyệt (chép sang dist/js/models/): không import gì từ Node.

const pos = (n) => (Number.isFinite(n) && n > 0 ? n : 0);
export const WEEKS_PER_MONTH = 4.33;

// km/tháng = km/ngày × ngày/tháng + km cuối tuần × 4,33
export function kmMonthly({ kmPerDay, daysPerMonth = 26, weekendKm = 0 }) {
  return pos(kmPerDay) * pos(daysPerMonth) + pos(weekendKm) * WEEKS_PER_MONTH;
}

// Tiền xăng mỗi tháng = km/tháng × L/100km ÷ 100 × giá xăng
export function fuelMonthly(input) {
  const km = kmMonthly(input);
  const litres = (km * pos(input.l100)) / 100;
  return { km, litres, cost: litres * pos(input.fuelPrice) };
}

// Tổng chi phí mỗi tháng. Khoản theo năm chia 12; nhớt tính theo số lần thay trong tháng.
export function monthly(input) {
  const fuel = fuelMonthly(input);
  const oil = pos(input.oilEveryKm) ? (fuel.km / input.oilEveryKm) * pos(input.oilCost) : 0;
  const items = [
    { key: 'xang', label: 'Xăng', cost: fuel.cost },
    { key: 'gui-xe', label: 'Gửi xe', cost: pos(input.parkingMonthly) },
    { key: 'rua-xe', label: 'Rửa xe', cost: pos(input.washMonthly) },
    { key: 'nhot', label: 'Thay nhớt', cost: oil },
    { key: 'bao-duong', label: 'Bảo dưỡng', cost: pos(input.serviceYearly) / 12 },
    { key: 'bao-hiem', label: 'Bảo hiểm', cost: pos(input.insuranceYearly) / 12 },
  ].filter((i) => i.cost > 0);
  const total = items.reduce((s, i) => s + i.cost, 0);
  return {
    km: fuel.km,
    litres: fuel.litres,
    refuels: pos(input.tank) ? fuel.litres / input.tank : null,
    items: items.map((i) => ({ ...i, share: total ? i.cost / total : 0 })),
    total,
    yearly: total * 12,
    perKm: fuel.km ? total / fuel.km : null,
  };
}

// Chênh lệch xe B so với xe A (dương = B đắt hơn).
export function compare(a, b) {
  const d = b.total - a.total;
  return { month: d, year: d * 12, threeYears: d * 36 };
}

// So nhiều xe: xe rẻ nhất và mỗi xe đắt hơn xe đó bao nhiêu. results[i] = null nếu xe đó chưa tính được.
export function rankMany(results) {
  const totals = results.map((r) => (r ? r.total : null));
  const valid = totals.filter((t) => t !== null);
  if (valid.length < 2) return { cheapest: null, diffs: totals.map(() => null) };
  const min = Math.min(...valid);
  return { cheapest: totals.indexOf(min), diffs: totals.map((t) => (t === null ? null : t - min)) };
}
