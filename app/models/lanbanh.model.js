// Giá lăn bánh ước tính = giá xe + lệ phí trước bạ + lệ phí biển số + bảo hiểm bắt buộc 1 năm.
// Biểu phí truyền vào (data/phi-lan-banh.json, có nguồn) để chạy được cả lúc build lẫn trên trình duyệt.
// Chưa gồm chênh lệch giá đại lý: trang phải ghi rõ.

export function plateFee(price, area, fees) {
  const tiers = fees.bienSo.areas[area]?.tiers;
  if (!tiers) throw new Error(`Không có khu vực "${area}"`);
  return tiers.find((t) => t.upTo === null || price <= t.upTo).fee;
}

export function rollOn(price, area, fees) {
  const items = [
    { key: 'truocBa', label: fees.truocBa.label, cost: Math.round(price * fees.truocBa.rate) },
    { key: 'bienSo', label: fees.bienSo.label, cost: plateFee(price, area, fees) },
    { key: 'baoHiem', label: fees.baoHiem.label, cost: fees.baoHiem.fee },
  ];
  const extra = items.reduce((s, i) => s + i.cost, 0);
  return { price, items, extra, total: price + extra };
}
