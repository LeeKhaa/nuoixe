// Model ô tô: đọc data/o-to.json, kiểm tra dữ liệu, tra cứu. Không có giao diện ở đây.
// Mỗi hãng có nguồn giá (trang chính hãng; hãng chặn máy chủ thì trang đại lý ủy quyền, chênh nhau lấy giá thấp nhất).
// Mẫu xe có danh sách phiên bản + giá, hoặc chỉ khoảng giá (range) khi trang nguồn không ghi từng bản.
import raw from '../../data/o-to.json' with { type: 'json' };

export const KINDS = { 'chinh-hang': 'trang chính hãng', 'dai-ly': 'trang đại lý' };
// Kiểu dáng (data/o-to.json ghi "kieu" khi nguồn thông số không có hoặc ghi sai)
export const KIEU = {
  suv: 'SUV, crossover', sedan: 'Sedan', hatchback: 'Hatchback', mpv: 'MPV',
  'ban-tai': 'Bán tải', coupe: 'Coupe, mui trần', van: 'Van, xe tải nhẹ',
};
// Khoảng giá để lọc trên trang danh sách (đồng)
export const BANDS = [
  { value: 'duoi-500', label: 'Dưới 500 triệu', min: 0, max: 500e6 },
  { value: '500-800', label: '500–800 triệu', min: 500e6, max: 800e6 },
  { value: '800-1200', label: '800 triệu–1,2 tỷ', min: 800e6, max: 1200e6 },
  { value: '1200-2000', label: '1,2–2 tỷ', min: 1200e6, max: 2000e6 },
  { value: 'tren-2000', label: 'Trên 2 tỷ', min: 2000e6, max: Infinity },
];

let cache;

export function load() {
  if (!cache) {
    const errors = validate(raw);
    if (errors.length) throw new Error('data/o-to.json sai:\n- ' + errors.join('\n- '));
    cache = raw;
  }
  return cache;
}

// Trả về danh sách lỗi (rỗng = hợp lệ). Giá nào cũng phải có nguồn https + ngày tra.
export function validate(data) {
  const errors = [];
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const okPrice = (p) => Number.isInteger(p) && p >= 100e6 && p <= 50e9;
  if (!isDate(data.updated)) errors.push('thiếu "updated" dạng YYYY-MM-DD');
  const brands = new Map();
  for (const b of data.brands || []) {
    if (!b.name) errors.push('hãng thiếu tên');
    if (brands.has(b.name)) errors.push(`${b.name}: hãng bị trùng`);
    brands.set(b.name, b);
    if (!b.label) errors.push(`${b.name}: thiếu nhãn giá (label)`);
    if (!b.sources?.length) errors.push(`${b.name}: thiếu nguồn`);
    for (const s of b.sources || []) {
      if (!/^https:\/\//.test(s.url || '')) errors.push(`${b.name}: nguồn "${s.name}" thiếu link https`);
      if (!isDate(s.accessed)) errors.push(`${b.name}: nguồn "${s.name}" thiếu ngày tra`);
      if (!KINDS[s.kind]) errors.push(`${b.name}: nguồn "${s.name}" phải là chinh-hang | dai-ly`);
    }
  }
  const seen = new Set();
  for (const m of data.models || []) {
    const id = m.slug || '(không có slug)';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.slug || '')) errors.push(`${id}: slug phải viết thường, nối bằng -`);
    if (seen.has(m.slug)) errors.push(`${id}: slug bị trùng`);
    seen.add(m.slug);
    const b = brands.get(m.brand);
    if (!b) { errors.push(`${id}: hãng "${m.brand}" không có trong danh sách hãng`); continue; }
    if (!m.name) errors.push(`${id}: thiếu tên`);
    const nsrc = b.sources?.length || 0;
    const srcOk = (i) => i == null || (Number.isInteger(i) && i >= 0 && i < nsrc);
    if (!srcOk(m.src)) errors.push(`${id}: src không trỏ tới nguồn nào của hãng`);
    if (m.url && !/^https:\/\//.test(m.url)) errors.push(`${id}: url phải là link https`);
    if (m.loai != null && m.loai !== 'ban-tai') errors.push(`${id}: loai chỉ nhận "ban-tai"`);
    if (m.kieu != null && !KIEU[m.kieu]) errors.push(`${id}: kieu phải là ${Object.keys(KIEU).join(' | ')}`);
    if (m.dien != null && typeof m.dien !== 'boolean') errors.push(`${id}: dien phải là true/false`);
    if (m.lanBanh != null && typeof m.lanBanh !== 'string') errors.push(`${id}: lanBanh ghi lý do không tính lăn bánh (chữ)`);
    if (m.versions) {
      if (!m.versions.length) errors.push(`${id}: danh sách phiên bản rỗng`);
      for (const v of m.versions) {
        if (!v.name) errors.push(`${id}: phiên bản thiếu tên`);
        if (!okPrice(v.price)) errors.push(`${id}: giá bản ${v.name} ngoài khoảng 100 triệu – 50 tỷ`);
        if (!srcOk(v.src)) errors.push(`${id}: bản ${v.name} có src không trỏ tới nguồn nào`);
      }
    } else if (m.range) {
      if (!okPrice(m.range.min) || !okPrice(m.range.max) || m.range.max < m.range.min) errors.push(`${id}: khoảng giá sai`);
    } else errors.push(`${id}: cần versions hoặc range`);
  }
  return errors;
}

const withInfo = (m, b) => {
  const versions = m.versions ? [...m.versions].sort((x, y) => x.price - y.price) : null;
  const prices = versions ? versions.map((v) => v.price) : [m.range.min, m.range.max];
  const used = new Set(versions ? versions.map((v) => v.src ?? m.src ?? 0) : [m.src ?? 0]);
  const sources = b.sources.map((s, i) => ({ ...s, i })).filter((s) => used.has(s.i))
    .map((s) => (m.url && s.i === (m.src ?? 0) ? { ...s, url: m.url } : s));
  return {
    ...m,
    versions,
    // "MG5", "Mazda2" đã có tên hãng; còn lại ghép hãng + tên mẫu
    fullName: m.name.toLowerCase().startsWith(m.brand.toLowerCase()) ? m.name : `${m.brand} ${m.name}`,
    min: Math.min(...prices),
    max: Math.max(...prices),
    label: b.label,
    note: b.note || '',
    sources,
    dealer: sources.some((s) => s.kind === 'dai-ly'),
  };
};

export function all() {
  const d = load();
  const brands = new Map(d.brands.map((b) => [b.name, b]));
  return d.models.map((m) => withInfo(m, brands.get(m.brand)));
}
export function bySlug(slug) { return all().find((m) => m.slug === slug) || null; }
export function brands() { return load().brands; }
// Mercedes-Benz → mercedes-benz (đường dẫn trang hãng)
export const brandSlug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export function updated() { return load().updated; }
export const bandOf = (price) => BANDS.find((b) => price >= b.min && price < b.max).value;

// Mẫu xe khác cùng tầm giá (giá thấp nhất chênh ≤ 15%), khác hãng, gần giá nhất trước
export function pricePeers(m, n = 6) {
  return all().filter((x) => x.brand !== m.brand && Math.abs(x.min - m.min) <= m.min * 0.15)
    .sort((a, b) => Math.abs(a.min - m.min) - Math.abs(b.min - m.min)).slice(0, n);
}
