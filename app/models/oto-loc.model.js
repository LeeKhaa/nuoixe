// Đặc điểm để lọc, giới thiệu một mẫu ô tô: kiểu dáng, nhiên liệu, số chỗ, mức ăn xăng.
// Suy từ bảng thông số (bản đang bán); nguồn thiếu hoặc ghi sai kiểu dáng thì data/o-to.json ghi sẵn (kieu).
import * as ts from './oto-thongso.model.js';

export { KIEU } from './oto.model.js';
export const FUELS = { xang: 'Xăng', dau: 'Dầu', hybrid: 'Hybrid', dien: 'Điện' };
const BY_TYPE = { SUV: 'suv', Crossover: 'suv', Sedan: 'sedan', Hatchback: 'hatchback', MPV: 'mpv', 'Bán tải': 'ban-tai', Coupe: 'coupe', Convertible: 'coupe', Van: 'van' };

export const specOf = (m) => ts.sold(m) || ts.bySlug(m.slug);
export const bodyOf = (m) => m.kieu || (m.loai === 'ban-tai' ? 'ban-tai' : BY_TYPE[ts.bySlug(m.slug)?.type]) || null;

// Hybrid nhẹ (mild) vẫn là xe xăng; 350h, GLE 400 e, HEV, PHEV, e:HEV, EREV là hybrid
const HYBRID = /hybrid|hev\b|em-i|erev|e-performance|e performance|\b\d{3} ?h\b|\b\d{3} e\b/i;
function fuelOf(m, v, spec, i) {
  if (m.dien || v.dien) return /erev/i.test(ts.pick(spec, 'Kiểu động cơ', i) || '') ? 'hybrid' : 'dien';
  const name = `${m.name} ${v.name}`, engine = i == null ? '' : `${ts.pick(spec, 'Kiểu động cơ', i) || ''} ${ts.pick(spec, 'Loại năng lượng', i) || ''}`;
  if (HYBRID.test(name.replace(/mild[- ]hybrid/gi, '')) || /hybrid|erev|phev|\+ ?điện|mô-?tơ điện/i.test(engine.replace(/mild[- ]hybrid/gi, ''))) return 'hybrid';
  if (/dầu|diesel|crdi|tdci/i.test(engine) || /\d\.\dD\b/.test(name)) return 'dau';
  return engine || /\d\.\d(G|T)?\b/.test(name) ? 'xang' : null; // không có thông số bản này: không đoán
}
function fuelList(m) {
  const spec = specOf(m);
  const at = (v) => { const i = spec?.versions.findIndex((x) => x.name.split(' / ').includes(v.name)); return i >= 0 ? i : null; };
  return m.versions ? m.versions.map((v) => fuelOf(m, v, spec, at(v))) : (spec?.versions || [{ name: '' }]).map((v, i) => fuelOf(m, v, spec, i));
}
// Mẫu có cả bản xăng lẫn hybrid, điện: chỉ giữ các bản của loại nhiên liệu đó (giá thấp nhất tính theo các bản này)
function onlyFuel(m, k) {
  if (!m.versions || !fuelsOf(m).includes(k)) return m;
  const list = fuelList(m), versions = m.versions.filter((_, i) => list[i] === k);
  if (!versions.length || versions.length === m.versions.length) return m;
  const prices = versions.map((v) => v.price);
  return { ...m, versions, min: Math.min(...prices), max: Math.max(...prices) };
}
export function fuelsOf(m) {
  const list = fuelList(m);
  const out = Object.keys(FUELS).filter((f) => list.includes(f));
  return out.length ? out : ['xang'];
}

// Số chỗ ít nhất và nhiều nhất trong các bản đang bán (null: nguồn không ghi)
export function seatsOf(m) {
  const n = ts.distinct(specOf(m), 'Số chỗ').flatMap((s) => (/^5\+2/.test(s) ? [7] : (s.replace(/\(.*\)/, '').match(/\d+/g) || []).map(Number)));
  return n.length ? { min: Math.min(...n), max: Math.max(...n) } : null;
}

// Mức ăn xăng/dầu đường hỗn hợp (lít/100 km) từng bản đang bán có số ở nguồn
export function fuelUseOf(m) {
  const spec = specOf(m);
  return (spec?.versions || []).flatMap((v, i) => {
    const l100 = parseFloat(String(ts.pick(spec, 'Mức tiêu thụ nhiên liệu đường hỗn hợp', i) || '').replace(',', '.'));
    return l100 > 0 && l100 < 30 ? [{ name: v.name, l100 }] : [];
  });
}

// "113/6.300" (mã lực / vòng tua), "408 hp (300 kW)", "1.497" → số đầu
export const num = (x) => Number((String(x).match(/^\s*([\d.,]+)/)?.[1] || '').replace(/\./g, '').replace(',', '.'));
// Công suất từng bản: bỏ dòng công suất sạc; nguồn ghi kW ("130 kW…", nhãn "(kW)") thì giữ kW, không đổi ra mã lực
export function powerOf(spec) {
  const rows = ts.rowsOf(spec, (l) => l.startsWith('Công suất') && !/sạc|trọng lượng/i.test(l)).filter((r) => num(r[1]) > 0);
  const kw = ([l, v]) => /^\s*[\d.,]+\s*kW/i.test(String(v)) || (/^Công suất[^(]*\(\s*kW/i.test(l) && !/^\s*[\d.,]+\s*(hp|mã lực|ps)/i.test(String(v)));
  const allKw = rows.length > 0 && rows.every(kw);
  return { unit: allKw ? 'kW' : 'mã lực', values: rows.filter((r) => allKw || !kw(r)).map((r) => num(r[1])) };
}

// Mức điện của xe điện (kWh/100 km) = dung lượng pin / tầm hoạt động hãng công bố
export function kwh100(spec, i = null) {
  const n = (k) => parseFloat(String(ts.pick(spec, k, i) || '').replace(/\./g, '').replace(',', '.'));
  const pin = n('Dung lượng pin'), km = n('Tầm hoạt động');
  return pin > 5 && km > 50 ? Math.round((pin / km) * 1000) / 10 : null;
}

// Số liệu từng bản đang bán để tìm xe theo nhu cầu: { name, price, fuel, use, power, seats, bags, aeb, bsm }.
// Bản không có cột riêng ở nguồn thì để null; mẫu chỉ có khoảng giá thì lấy số khi mọi bản của nguồn ghi giống nhau.
const PLUGIN = /phev|em-i|dm-i|erev|\b\d{3} ?e\b/i; // hybrid sạc điện: mức hãng ghi chưa kể điện đã sạc nên không dùng tính tiền
function factsAt(m, spec, i, v) {
  const one = { ...spec, versions: [spec.versions[i]] };
  const flag = (label) => { for (const [, rows] of one.versions[0].groups) for (const [l, x] of rows) if (l.startsWith(label) && typeof x === 'boolean') return x; return null; };
  const seats = ts.distinct(one, 'Số chỗ').map((s) => (/^5\+2/.test(s) ? 7 : Math.max(...(s.replace(/\(.*\)/, '').match(/\d+/g) || [0]).map(Number))))[0];
  // Hybrid: chỉ lấy công suất kết hợp; nguồn chỉ ghi máy xăng thì để null (thấp hơn sức thật của xe)
  const both = num(ts.pick(one, 'Công suất kết hợp') || ''), p = powerOf(one), bags = num(ts.pick(one, 'Số túi khí') || '');
  const l100 = parseFloat(String(ts.pick(one, 'Mức tiêu thụ nhiên liệu đường hỗn hợp') || '').replace(',', '.'));
  return {
    use: v.fuel === 'dien' ? kwh100(one) : l100 > 0 && l100 < 30 && !PLUGIN.test(`${m.name} ${v.name}`) ? l100 : null,
    power: both || (v.fuel !== 'hybrid' && p.unit === 'mã lực' ? p.values[0] : null) || null,
    seats: seats || null,
    bags: bags > 1 ? bags : null, // nguồn ghi "1" cho cả BMW X5: coi như chưa rõ
    aeb: flag('Hỗ trợ phanh tự động giảm thiểu va chạm'), bsm: flag('Cảnh báo điểm mù'),
  };
}
const NONE = { use: null, power: null, seats: null, bags: null, aeb: null, bsm: null };
const same = (rows) => Object.fromEntries(Object.keys(NONE).map((k) => [k, rows.every((r) => r[k] === rows[0][k]) ? rows[0][k] : null]));
export function versionFacts(m) {
  const spec = specOf(m), fuels = fuelsOf(m);
  const all = (v) => (spec ? same(spec.versions.map((_, i) => factsAt(m, spec, i, v))) : NONE);
  if (!m.versions) { const v = { name: '', price: m.min, fuel: fuels.length === 1 ? fuels[0] : null }; return [{ ...v, ...all(v) }]; }
  const list = fuelList(m);
  return m.versions.map((x, k) => {
    const v = { name: x.name, price: x.price, fuel: list[k] };
    const i = spec ? spec.versions.findIndex((s) => s.name.split(' / ').includes(x.name)) : -1;
    return { ...v, ...(i >= 0 ? factsAt(m, spec, i, v) : { ...NONE, seats: all(v).seats }) };
  });
}

// Nhóm xe theo nhu cầu, mỗi nhóm một trang /o-to/loai/<slug>. name: tên trang; short: chữ trên link.
const seats = (m) => seatsOf(m)?.max || 0;
const body = (k) => (m) => bodyOf(m) === k;
const price = (lo, hi) => (m) => m.min >= lo && m.min < hi;
export const NHOM = [
  { slug: 'duoi-500-trieu', name: 'Ô tô dưới 500 triệu', short: 'Dưới 500 triệu', test: price(0, 500e6) },
  { slug: '500-den-800-trieu', name: 'Ô tô từ 500 đến 800 triệu', short: '500–800 triệu', test: price(500e6, 800e6) },
  { slug: '800-trieu-den-1-ty', name: 'Ô tô từ 800 triệu đến 1 tỷ', short: '800 triệu–1 tỷ', test: price(800e6, 1e9) },
  { slug: '1-den-2-ty', name: 'Ô tô từ 1 đến 2 tỷ', short: '1–2 tỷ', test: price(1e9, 2e9) },
  { slug: 'tren-2-ty', name: 'Ô tô trên 2 tỷ', short: 'Trên 2 tỷ', test: price(2e9, Infinity) },
  { slug: '7-cho', name: 'Ô tô 7 chỗ', short: '7 chỗ', test: (m) => seats(m) >= 7 && seats(m) <= 8 },
  { slug: 'suv', name: 'Xe SUV, crossover', short: 'SUV, crossover', test: body('suv') },
  { slug: 'sedan', name: 'Xe sedan', short: 'Sedan', test: body('sedan') },
  { slug: 'hatchback', name: 'Xe hatchback', short: 'Hatchback', test: body('hatchback') },
  { slug: 'mpv', name: 'Xe MPV', short: 'MPV', test: body('mpv') },
  { slug: 'ban-tai', name: 'Xe bán tải', short: 'Bán tải', test: body('ban-tai') },
  { slug: 'o-to-dien', name: 'Ô tô điện', short: 'Ô tô điện', fuel: 'dien' },
  { slug: 'hybrid', name: 'Ô tô hybrid', short: 'Hybrid', fuel: 'hybrid' },
  { slug: 'may-dau', name: 'Ô tô máy dầu', short: 'Máy dầu', fuel: 'dau' },
];
export const inNhom = (g, cars) => (g.fuel ? cars.filter((m) => fuelsOf(m).includes(g.fuel)).map((m) => onlyFuel(m, g.fuel)) : cars.filter(g.test));
