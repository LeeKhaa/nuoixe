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
export function onlyFuel(m, k) {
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
