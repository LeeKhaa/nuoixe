// Tìm xe hợp với người dùng, chung cho xe máy và ô tô. Chạy cả lúc build lẫn trên trình duyệt.
// Xét từng phiên bản: bản nào trong ngân sách và đạt mọi nhu cầu thì mới tính, mỗi mẫu lấy bản tốt nhất theo điều ưu tiên.
// Mẫu thiếu số liệu ở một nhu cầu đã chọn thì không loại: trả về riêng (missing) kèm tên số liệu còn thiếu.
import { rollOn } from './lanbanh.model.js';
import { rollOnOto } from './lanbanh-oto.model.js';
import { chargeCost } from './dien.model.js';

export const KMS = [10, 20, 30, 50];
export const DAYS = 26; // ngày đi mỗi tháng, giống các công cụ khác
export const YEARS = 3;
export const LOW_SEAT = 770; // mm
export const LIGHT = 100; // kg

export const BIKE_BUDGETS = [
  { value: 'duoi-25', label: 'Dưới 25 tr', min: 0, max: 25e6 },
  { value: '25-40', label: '25–40 tr', min: 25e6, max: 40e6 },
  { value: '40-60', label: '40–60 tr', min: 40e6, max: 60e6 },
  { value: '60-100', label: '60–100 tr', min: 60e6, max: 100e6 },
  { value: 'tren-100', label: 'Trên 100 tr', min: 100e6, max: null },
];
const FUEL = { xang: 'Xăng', dau: 'Dầu', hybrid: 'Hybrid', dien: 'Điện' };
const opts = (o) => Object.entries(o).map(([value, label]) => ({ value, label }));

const PRIORITY = { id: 'uu', legend: 'Ưu tiên nhất', options: opts({ tong: `Rẻ nhất sau ${YEARS} năm`, xang: 'Ít tốn xăng, điện', may: 'Máy khỏe' }) };
const KM = { id: 'km', legend: 'Mỗi ngày đi', options: KMS.map((k) => ({ value: String(k), label: `${k} km` })) };
const budget = (list) => ({ id: 'budget', legend: 'Ngân sách mua xe', options: list.map(({ value, label }) => ({ value, label })) });
const brands = (list) => ({ id: 'hang', legend: 'Hãng', multi: true, more: true, options: list.map((b) => ({ value: b, label: b })) });

// Câu hỏi của từng loại xe. more: nằm trong "Thêm nhu cầu"; multi: chọn được nhiều (giá trị là mảng)
export const bikeGroups = ({ types, areas, brandNames }) => [
  budget(BIKE_BUDGETS), PRIORITY,
  { id: 'type', legend: 'Loại xe', options: [{ value: '', label: 'Tất cả' }, ...opts(types)] },
  KM,
  { id: 'area', legend: 'Nơi đăng ký', options: areas },
  { id: 'fuel', legend: 'Nhiên liệu', more: true, options: [{ value: '', label: 'Tất cả' }, ...opts({ xang: FUEL.xang, dien: FUEL.dien })] },
  { id: 'bang', legend: 'Bằng lái đang có', more: true, options: opts({ '': 'Không quan trọng', a1: 'A1 mới (đến 125 cc)', 'a1-cu': 'A1 cũ (dưới 175 cc)', a: 'A (mọi xe)' }) },
  { id: 'dang', legend: 'Vóc dáng người lái', multi: true, more: true, options: opts({ thap: `Yên thấp (đến ${LOW_SEAT / 10} cm)`, nhe: `Xe nhẹ (đến ${LIGHT} kg)` }) },
  { id: 'antoan', legend: 'An toàn', multi: true, more: true, options: opts({ abs: 'Có phanh ABS' }) },
  brands(brandNames),
];
export const carGroups = ({ budgets, types, areas, brandNames }) => [
  budget(budgets), PRIORITY,
  { id: 'cho', legend: 'Số người thường đi', options: opts({ '': 'Tất cả', c4: '1–4 người', c5: '5 người', c7: '6–7 người' }) },
  { id: 'type', legend: 'Kiểu dáng', options: [{ value: '', label: 'Tất cả' }, ...opts(types)] },
  KM,
  { id: 'area', legend: 'Nơi đăng ký', options: areas },
  { id: 'fuel', legend: 'Nhiên liệu', more: true, options: [{ value: '', label: 'Tất cả' }, ...opts(FUEL)] },
  { id: 'antoan', legend: 'An toàn', multi: true, more: true, options: opts({ tui6: 'Từ 6 túi khí', aeb: 'Phanh tự động', bsm: 'Cảnh báo điểm mù' }) },
  brands(brandNames),
];

// Từng nhu cầu: test → true (đạt) | false (không) | null (chưa có số liệu); lack: tên số liệu thiếu; why: lý do hợp
const know = (x, f) => (x == null ? null : f(x));
const licence = (cc, kw) => (c, v) => (c.cc != null ? cc(c.cc) : know(v.power, kw)); // xe xăng xét dung tích, xe điện xét công suất
const RULES = {
  type: (x) => ({ test: (c) => know(c.type, (t) => t === x), lack: 'kiểu dáng' }),
  fuel: (x) => ({ test: (c, v) => (v.fuel ? v.fuel === x : c.fuels?.includes(x) ? null : false), lack: 'loại nhiên liệu' }),
  hang: (list) => ({ test: (c) => list.includes(c.brand) }),
  a1: () => ({ test: licence((cc) => cc <= 125, (kw) => kw <= 11), lack: 'công suất để xét bằng lái', why: () => 'lái được bằng A1' }),
  'a1-cu': () => ({ test: licence((cc) => cc < 175, (kw) => kw < 14), lack: 'công suất để xét bằng lái', why: () => 'lái được bằng A1 cũ' }),
  thap: () => ({ test: (c) => know(c.seat, (s) => s <= LOW_SEAT), lack: 'chiều cao yên', why: (c) => `yên cao ${String(c.seat / 10).replace('.', ',')} cm` }),
  nhe: () => ({ test: (c) => know(c.kg, (k) => k <= LIGHT), lack: 'khối lượng', why: (c) => `nặng ${c.kg} kg` }),
  abs: () => ({ test: (c, v) => v.abs, lack: 'bản nào có ABS', why: () => 'có ABS' }),
  tui6: () => ({ test: (c, v) => know(v.bags, (n) => n >= 6), lack: 'số túi khí', why: (c, v) => `${v.bags} túi khí` }),
  aeb: () => ({ test: (c, v) => v.aeb, lack: 'phanh tự động', why: () => 'phanh tự động' }),
  bsm: () => ({ test: (c, v) => v.bsm, lack: 'cảnh báo điểm mù', why: () => 'cảnh báo điểm mù' }),
};
for (const n of [4, 5, 7]) RULES[`c${n}`] = () => ({ test: (c, v) => know(v.seats, (s) => s >= n), lack: 'số chỗ', why: (c, v) => `${v.seats} chỗ` });

function rulesOf(st) {
  const out = [];
  if (st.type) out.push(RULES.type(st.type));
  if (st.fuel) out.push(RULES.fuel(st.fuel));
  if (st.hang?.length) out.push(RULES.hang(st.hang));
  for (const k of [st.cho, st.bang, ...(st.dang || []), ...(st.antoan || [])]) if (RULES[k]) out.push(RULES[k]());
  return out;
}

// Tiền xăng, dầu hoặc tiền sạc ở nhà mỗi tháng; use: lít/100 km (xe điện: kWh/100 km). null: chưa có số
export function fuelMonth(v, km, { prices, power }) {
  if (v.use == null || !v.fuel) return null;
  const used = (km * DAYS * v.use) / 100;
  if (v.fuel === 'dien') return chargeCost(power.home, used, power).withVat;
  const price = v.fuel === 'dau' ? prices.dau : prices.xang;
  return price ? used * price : null;
}
const rolling = (kind, c, v, area, fees) => (kind === 'o-to'
  ? rollOnOto(v.price, { area, banTai: c.banTai, dien: v.fuel === 'dien', cho: v.seats >= 6 ? 'tu6' : 'duoi6' }, fees).total
  : rollOn(v.price, area, fees).total);

const LACK_USE = { dien: 'mức tiêu thụ điện', dau: 'mức ăn dầu' };
const METRIC = {
  tong: { of: (r) => r.total, lack: 'use' },
  xang: { of: (r) => r.fuelMonth, lack: 'use' },
  may: { of: (r) => know(r.power, (p) => -p), lack: 'công suất' },
};

// cars: [{ slug, name, brand, type, banTai?, cc?, seat?, kg?, fuels?, versions: [{ name, price, fuel, use, power, seats?, abs?, bags?, aeb?, bsm? }] }]
// ctx: { kind: 'xe-may' | 'o-to', budgets, fees, prices: { xang, dau }, power: { tiers, vat, home } }
export function find(cars, st, ctx) {
  const b = ctx.budgets.find((x) => x.value === st.budget) || ctx.budgets[0];
  const km = Number(st.km), rules = rulesOf(st), metric = METRIC[st.uu] || METRIC.tong;
  const list = [], missing = [];
  for (const c of cars) {
    const fit = [];
    for (const v of c.versions) {
      if (v.price < b.min || (b.max != null && v.price >= b.max)) continue;
      const res = rules.map((r) => r.test(c, v));
      if (res.includes(false)) continue;
      const month = fuelMonth(v, km, ctx), rollon = rolling(ctx.kind, c, v, st.area, ctx.fees);
      const row = {
        ...c, versions: undefined, version: c.versions.length > 1 ? v.name : '', price: v.price, fuel: v.fuel, use: v.use, power: v.power ?? null,
        rollon, fuelMonth: month, total: month == null ? null : rollon + month * 12 * YEARS,
        why: rules.filter((r, i) => res[i] && r.why).map((r) => r.why(c, v)),
        lack: rules.filter((r, i) => res[i] == null).map((r) => r.lack),
      };
      row.score = metric.of(row);
      if (row.score == null) row.lack.push(metric.lack === 'use' ? LACK_USE[v.fuel] || 'mức ăn xăng' : metric.lack);
      fit.push(row);
    }
    if (!fit.length) continue;
    const full = fit.filter((r) => !r.lack.length).sort((x, y) => x.score - y.score || x.price - y.price);
    if (full.length) list.push(full[0]);
    else missing.push(fit.sort((x, y) => x.lack.length - y.lack.length || x.price - y.price)[0]);
  }
  list.sort((x, y) => x.score - y.score || x.price - y.price || x.name.localeCompare(y.name));
  missing.sort((x, y) => x.rollon - y.rollon || x.name.localeCompare(y.name));
  return { list, missing };
}
