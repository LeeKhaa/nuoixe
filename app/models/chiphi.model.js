// Model chi phí nuôi xe. Hàm thuần: nhận số, trả số. Không làm tròn ở giữa, chỉ làm tròn khi hiển thị.

const pos = (n) => (Number.isFinite(n) && n > 0 ? n : 0);

// Tiền xăng mỗi tháng = km/ngày × ngày/tháng × L/100km ÷ 100 × giá xăng
export function fuelMonthly({ kmPerDay, daysPerMonth = 26, l100, fuelPrice }) {
  const km = pos(kmPerDay) * pos(daysPerMonth);
  const litres = (km * pos(l100)) / 100;
  return { km, litres, cost: litres * pos(fuelPrice) };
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
    items: items.map((i) => ({ ...i, share: total ? i.cost / total : 0 })),
    total,
    yearly: total * 12,
    perKm: fuel.km ? total / fuel.km : null,
  };
}
