// Tiền sạc xe điện ở nhà = tiền điện cả nhà tăng thêm khi cộng điện sạc vào (giá bậc thang, lũy tiến).
// Biểu giá truyền vào (data/dien.json, có nguồn) để chạy được cả lúc build lẫn trên trình duyệt.

// Tiền điện (chưa VAT) cho kwh trong tháng, chia lần lượt vào từng bậc
export function bill(kwh, tiers) {
  let left = Math.max(0, kwh), from = 0, total = 0;
  for (const t of tiers) {
    const size = t.upTo === null ? Infinity : t.upTo - from;
    const used = Math.min(left, size);
    total += used * t.price;
    left -= used;
    if (t.upTo !== null) from = t.upTo;
    if (left <= 0) break;
  }
  return total;
}

// Bậc (1, 2, …) chứa kWh thứ `kwh`
export function tierOf(kwh, tiers) {
  const i = tiers.findIndex((t) => t.upTo === null || kwh <= t.upTo);
  return i + 1;
}

// home: điện nhà/tháng chưa sạc xe; charge: điện sạc xe/tháng (kWh)
export function chargeCost(home, charge, rules) {
  const extra = bill(home + charge, rules.tiers) - bill(home, rules.tiers);
  return { extra, withVat: extra * (1 + rules.vat), fromTier: tierOf(home + 0.001, rules.tiers), toTier: tierOf(home + charge, rules.tiers) };
}

export const DAYS = 26;
// Điện sạc mỗi tháng (kWh) theo km/ngày và Wh/km hãng công bố
export const monthKwh = (km, whkm, days = DAYS) => km * days * whkm / 1000;
