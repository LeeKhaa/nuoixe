// Giá lăn bánh ô tô ước tính = giá niêm yết + trước bạ + biển số + phí đường bộ 12 tháng + bảo hiểm bắt buộc + đăng kiểm xe mới.
// Biểu phí truyền vào (data/phi-lan-banh-o-to.json, có nguồn) để chạy cả lúc build lẫn trên trình duyệt.
// Khoản chưa có nguồn cho loại xe (vd phí đường bộ bán tải) để null: không cộng vào tổng, trang phải ghi "chưa tính".

// opts: { area: 'ha-noi' | 'tp-hcm' | 'tinh-khac', rate?: tỉ lệ trước bạ (mặc định theo nơi đăng ký),
//         banTai?: bán tải chở hàng cabin kép, dien?: ô tô điện chạy pin, cho?: 'duoi6' | 'tu6' }
export function rollOnOto(price, opts, fees) {
  const area = fees.areas[opts.area];
  if (!area) throw new Error(`Không có nơi đăng ký "${opts.area}"`);
  const tb = fees.truocBa, bh = fees.baoHiem, dk = fees.dangKiem;
  const rate = opts.dien ? tb.dien : (opts.rate ?? area.truocBa) * (opts.banTai ? tb.banTai : 1);
  const withVat = (n) => Math.round(n * (1 + bh.vat));
  const items = [
    { key: 'truocBa', label: tb.label, rate, cost: Math.round(price * rate) },
    { key: 'bienSo', label: fees.bienSo.label, cost: fees.bienSo[area.bienSo] },
    { key: 'duongBo', label: fees.duongBo.label, cost: opts.banTai ? fees.duongBo.banTai : fees.duongBo.monthly * fees.duongBo.months },
    { key: 'baoHiem', label: bh.label, cost: withVat(opts.banTai ? bh.banTai : opts.cho === 'tu6' ? bh.tu6 : bh.duoi6) },
    { key: 'dangKiem', label: dk.label, cost: opts.banTai ? dk.banTai : dk.lePhi + dk.dichVu },
  ];
  const extra = items.reduce((s, i) => s + (i.cost ?? 0), 0);
  return { price, items, extra, total: price + extra, missing: items.filter((i) => i.cost == null).map((i) => i.key) };
}

// Tỉ lệ trước bạ hiển thị: "12%", "7,2%" (bán tải), "0%" (xe điện)
export const ratePct = (r) => `${String(Math.round(r * 1000) / 10).replace('.', ',')}%`;
