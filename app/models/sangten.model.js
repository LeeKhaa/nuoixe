// Phí sang tên xe máy cũ = lệ phí trước bạ lần 2 (1% × giá xe mới × tỷ lệ còn lại) + lệ phí cấp đổi đăng ký.
// Biểu phí truyền vào (data/phi-sang-ten.json, có nguồn).
export function transfer(newPrice, level, plate, rules) {
  const lv = rules.remain.levels[level];
  if (!lv) throw new Error(`Không có mức thời gian ${level}`);
  const base = Math.round(newPrice * lv.rate);
  const truocBa = Math.round(base * rules.truocBa2.rate);
  const reg = rules.dangKy[plate === 'change' ? 'change' : 'keep'];
  return { base, rate: lv.rate, truocBa, reg: reg.fee, regItem: reg.item, total: truocBa + reg.fee };
}
