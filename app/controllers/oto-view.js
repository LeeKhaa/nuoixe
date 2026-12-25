// Dữ liệu hiển thị dùng chung của các trang ô tô: giá, lăn bánh, ảnh, thông số, thẻ xe.
import * as ts from '../models/oto-thongso.model.js';
import * as anh from '../models/oto-anh.model.js';
import * as loc from '../models/oto-loc.model.js';
import * as oto from '../models/oto.model.js';
import { formatGia, formatGiaRange, formatVND } from '../models/so.js';
import { rollOnOto } from '../models/lanbanh-oto.model.js';
import { formatDate } from './shared.js';
import fees from '../../data/phi-lan-banh-o-to.json' with { type: 'json' };
import pairs from '../../data/o-to-so-sanh.json' with { type: 'json' };

export const CSS = '/css/oto.css'; // mọi trang ô tô tải thêm tệp này
export const host = (url) => new URL(url).hostname.replace(/^www\./, '');
export const sourceView = (s) => ({ name: s.name, url: s.url, host: host(s.url), date: formatDate(s.accessed), kind: oto.KINDS[s.kind] });
export const versionCount = (m) => (m.versions ? m.versions.length : 0);
// Phiên bản trùng tên mẫu xe (mẫu chỉ có 1 bản) thì không ghi tên bản
const versionName = (m, v) => (v.name === m.name ? 'Giá từ' : v.name);

// ---------- Giá lăn bánh ----------
export const AREAS = Object.entries(fees.areas).map(([value, a]) => ({ value, label: a.label }));
// Phiên bản để tính lăn bánh: mẫu chỉ có khoảng giá thì lấy giá thấp nhất
export const lbVersions = (m) => (m.versions || [{ name: m.min === m.max ? 'Giá từ' : 'Bản thấp nhất', price: m.min }])
  .map((v) => ({ name: versionName(m, v), price: v.price, dien: !!(m.dien || v.dien) }));
// Số chỗ theo bảng thông số (6–9 chỗ: bảo hiểm mức cao hơn); chưa có thông số thì tính dưới 6 chỗ
export const choOf = (m) => ((ts.seats(m.slug) || 0) >= 6 ? 'tu6' : 'duoi6');
export const lbOpts = (m, v, area) => ({ area, banTai: m.loai === 'ban-tai', dien: v.dien, cho: choOf(m) });
// Nguồn và cách tính từng khoản (khung "Nguồn và cách tính")
export const lbNote = (m) => (m.loai === 'ban-tai' ? 'Bán tải: trước bạ bằng 60% mức xe con; chưa cộng phí đường bộ, đăng kiểm.'
  : m.dien ? 'Ô tô điện: trước bạ 0%.' : '');

// ---------- Ảnh (xoay 360° nếu nguồn có) ----------
export function imageView(slug) {
  const a = anh.bySlug(slug);
  if (!a) return null;
  return { src: { name: a.src.name, url: a.src.url, date: formatDate(a.src.accessed) }, version: a.version || '', colors: a.colors };
}

// ---------- Thông số kỹ thuật ----------
const cell = (v) => (v === true ? { text: 'Có', kind: 'yes' } : v === false ? { text: 'Không', kind: 'no' } : v == null || v === '' ? { text: '–', kind: 'none' } : { text: v, kind: 'text' });
const OPEN = ['Động cơ/hộp số', 'Kích thước/trọng lượng'];
// "113/6.300" (mã lực / vòng tua), "408 hp (300 kW)", "1.497" → số đầu
const num = (x) => Number((String(x).match(/^\s*([\d.,]+)/)?.[1] || '').replace(/\./g, '').replace(',', '.'));
const span = (n, unit) => {
  if (!n.length) return null;
  const [lo, hi] = [Math.min(...n), Math.max(...n)].map((x) => x.toLocaleString('vi-VN'));
  return `${lo === hi ? lo : `${lo}–${hi}`} ${unit}`;
};
// Công suất từng bản: bỏ dòng công suất sạc; nguồn ghi kW ("130 kW…", nhãn "(kW)") thì giữ kW, không đổi ra mã lực
function powerOf(spec) {
  const rows = ts.rowsOf(spec, (l) => l.startsWith('Công suất') && !/sạc|trọng lượng/i.test(l)).filter((r) => num(r[1]) > 0);
  const kw = ([l, v]) => /^\s*[\d.,]+\s*kW/i.test(String(v)) || (/^Công suất[^(]*\(\s*kW/i.test(l) && !/^\s*[\d.,]+\s*(hp|mã lực|ps)/i.test(String(v)));
  const allKw = rows.length > 0 && rows.every(kw);
  return { unit: allKw ? 'kW' : 'mã lực', values: rows.filter((r) => allKw || !kw(r)).map((r) => num(r[1])) };
}
// Thông số chính (đầu trang xe, trang so sánh): giá trị khác nhau giữa các bản thì ghi nối "/", hơn 3 giá trị thì "…"
function specFacts(m, spec) {
  const list = (k) => { const v = ts.distinct(spec, k); return (v.length > 3 ? [...v.slice(0, 3), '…'] : v).join(' / ') || null; };
  const cc = list('Dung tích (cc)'), power = powerOf(spec), size = ts.pick(spec, 'Kích thước dài x rộng');
  return [
    { label: 'Động cơ', value: [ts.pick(spec, 'Kiểu động cơ'), cc ? `${cc} cc` : null].filter(Boolean).join(', ') },
    { label: 'Công suất', value: span(power.values, power.unit) },
    { label: 'Mô-men xoắn', value: span(ts.distinct(spec, 'Mô-men xoắn').map(num).filter((x) => x > 0), 'Nm') },
    { label: 'Hộp số', value: list('Hộp số') },
    { label: 'Dẫn động', value: list('Hệ dẫn động') },
    { label: 'Nhiên liệu', value: fuelLabel(m) },
    { label: 'Ăn xăng, dầu', value: span(loc.fuelUseOf(m).map((x) => x.l100), 'lít/100 km') },
    { label: 'Tầm hoạt động', value: list('Tầm hoạt động') && `${list('Tầm hoạt động').replace(/ ?km/g, '')} km` },
    { label: 'Số chỗ', value: seatsLabel(m)?.replace(' chỗ', '') },
    { label: 'Dài x rộng x cao', value: size && `${size} mm` },
  ].filter((f) => f.value);
}
// Số để so 2 xe (câu tóm tắt trang so sánh); nguồn không có thì null
export function numbers(m) {
  const spec = loc.specOf(m), power = spec && powerOf(spec);
  const best = (f, xs) => (xs.length ? f(...xs) : null);
  return {
    min: m.min, lb: lbFrom(m), seats: loc.seatsOf(m)?.max ?? null,
    l100: best(Math.min, loc.fuelUseOf(m).map((x) => x.l100)),
    hp: power?.unit === 'mã lực' ? best(Math.max, power.values) : null,
    coSo: spec ? best(Math.max, ts.distinct(spec, 'Chiều dài cơ sở').map(num).filter((x) => x > 0)) : null,
  };
}
// Khối thông số kỹ thuật (null: nguồn chưa có mẫu này). sold: cột là đúng các bản đang bán, tên như bảng giá.
export function specView(m) {
  const spec = loc.specOf(m);
  if (!spec) return null;
  const t = ts.table(spec);
  return {
    title: spec.title,
    origin: spec.origin,
    sold: !!spec.missing,
    missing: spec.missing || [],
    versions: t.versions,
    facts: specFacts(m, spec),
    groups: t.groups.map((g) => ({ name: g.name, open: OPEN.includes(g.name), rows: g.rows.map((r) => ({ label: r.label, cells: r.values.map(cell) })) })),
  };
}
export const specSource = (slug) => {
  const m = ts.bySlug(slug);
  return m && { name: m.source?.name || ts.source().name, url: m.url, date: formatDate(m.accessed) };
};

// ---------- Cặp so sánh dựng sẵn (data/o-to-so-sanh.json) ----------
export { pairs };
export const pairPath = ([a, b]) => `/so-sanh-o-to/${a}-vs-${b}`;
export const pairLink = (p) => ({ href: pairPath(p), label: p.map((s) => oto.bySlug(s).name).join(' và ') });
export const pairsOf = (slug) => pairs.filter((p) => p.includes(slug)).map((p) => {
  const other = oto.bySlug(p.find((s) => s !== slug));
  return { href: pairPath(p), label: `So với ${other.fullName}` };
});

// ---------- Đặc điểm và thẻ xe ----------
export const bodyLabel = (m) => loc.KIEU[loc.bodyOf(m)] || null;
export const fuelLabel = (m) => loc.fuelsOf(m).map((f) => loc.FUELS[f]).join(', ');
export const seatsLabel = (m) => { const s = loc.seatsOf(m); return s && `${s.min === s.max ? s.min : `${s.min}–${s.max}`} chỗ`; };
// Lăn bánh ở Hà Nội của bản rẻ nhất (null: xe tải nhẹ, xe 16 chỗ không tính)
export const lbFrom = (m) => (m.lanBanh ? null : rollOnOto(lbVersions(m)[0].price, lbOpts(m, lbVersions(m)[0], 'ha-noi'), fees).total);
export const card = (m) => ({
  slug: m.slug, name: m.fullName, brand: m.brand, href: `/o-to/${m.slug}`, thumb: anh.thumbOf(m.slug),
  price: formatGiaRange(m.min, m.max), lb: lbFrom(m) ? formatGia(lbFrom(m)) : null,
  body: bodyLabel(m), fuel: fuelLabel(m), seats: seatsLabel(m), versions: versionCount(m),
});

// Bảng phiên bản: giá niêm yết + lăn bánh 3 nơi đăng ký. from: trang nguồn khi giá lấy từ nhiều trang.
export function priceRows(m) {
  const row = (v, lb) => ({
    name: versionName(m, v), price: v.text || formatVND(v.price),
    ...(m.lanBanh ? {} : Object.fromEntries(AREAS.map((a) => [a.value, formatVND(rollOnOto(lb.price, lbOpts(m, lb, a.value), fees).total)]))),
  });
  if (m.versions) return m.versions.map((v, i) => row(v, lbVersions(m)[i]));
  return [row({ name: m.min === m.max ? 'Giá từ' : 'Bản thấp nhất', price: m.min }, lbVersions(m)[0]),
    ...(m.max > m.min ? [row({ name: 'Bản cao nhất', price: m.max }, { ...lbVersions(m)[0], price: m.max })] : [])];
}
