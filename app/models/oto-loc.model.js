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
export function fuelsOf(m) {
  const spec = specOf(m);
  const at = (v) => { const i = spec?.versions.findIndex((x) => x.name.split(' / ').includes(v.name)); return i >= 0 ? i : null; };
  const list = m.versions ? m.versions.map((v) => fuelOf(m, v, spec, at(v))) : (spec?.versions || [{ name: '' }]).map((v, i) => fuelOf(m, v, spec, i));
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
