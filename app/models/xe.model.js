// Model xe: đọc data/xe.json (import JSON: chạy được cả lúc build lẫn trong Worker), kiểm tra dữ liệu, tra cứu. Không có giao diện ở đây.
import raw from '../../data/xe.json' with { type: 'json' };

export const TYPES = { 'tay-ga': 'Tay ga', 'xe-so': 'Xe số', 'con-tay': 'Côn tay' };
export const STATUS = { 'dang-ban': 'Đang bán', 'ngung-ban': 'Ngừng bán' };
export const METHODS = { cu: 'cách đo cũ', udc: 'cách đo mới (UDC)' };

let cache;

export function load() {
  if (!cache) {
    cache = raw;
    const errors = validate(cache);
    if (errors.length) throw new Error('data/xe.json sai:\n- ' + errors.join('\n- '));
  }
  return cache;
}

// Trả về danh sách lỗi (rỗng = dữ liệu hợp lệ). Quy tắc: số nào cũng phải có nguồn và ngày tra.
export function validate(data) {
  const errors = [];
  const seen = new Set();
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  if (!isDate(data.updated)) errors.push('thiếu "updated" dạng YYYY-MM-DD');
  for (const m of data.models || []) {
    const id = m.slug || '(không có slug)';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.slug || '')) errors.push(`${id}: slug phải viết thường, nối bằng -`);
    if (seen.has(m.slug)) errors.push(`${id}: slug bị trùng`);
    seen.add(m.slug);
    if (!m.brand || !m.name) errors.push(`${id}: thiếu hãng hoặc tên`);
    if (!TYPES[m.type]) errors.push(`${id}: loại xe "${m.type}" không hợp lệ`);
    if (!STATUS[m.status]) errors.push(`${id}: tình trạng "${m.status}" không hợp lệ`);
    if (!m.sources?.length) errors.push(`${id}: thiếu nguồn`);
    for (const s of m.sources || []) {
      if (!/^https:\/\//.test(s.url || '')) errors.push(`${id}: nguồn "${s.name}" thiếu link https`);
      if (!isDate(s.accessed)) errors.push(`${id}: nguồn "${s.name}" thiếu ngày tra`);
    }
    if (m.fuel) {
      if (!(m.fuel.l100 > 0 && m.fuel.l100 < 10)) errors.push(`${id}: mức ăn xăng ngoài khoảng 0–10 L/100 km`);
      if (!METHODS[m.fuel.method]) errors.push(`${id}: thiếu cách đo ăn xăng`);
    }
    if (m.tank != null && !(m.tank > 0 && m.tank < 20)) errors.push(`${id}: bình xăng ngoài khoảng 0–20 lít`);
    if (m.price) {
      if (!(m.price.min > 0 && m.price.max >= m.price.min)) errors.push(`${id}: khoảng giá sai`);
      for (const v of m.versions || []) {
        if (v.price < m.price.min || v.price > m.price.max) errors.push(`${id}: giá bản ${v.name} nằm ngoài khoảng giá`);
      }
    }
    if (m.specs) {
      const sp = m.specs;
      if (!/^https:\/\//.test(sp.source || '') || !(m.sources || []).some((x) => x.url === sp.source)) errors.push(`${id}: specs.source phải là link https có trong danh sách nguồn`);
      const range = (v, lo, hi, name) => { if (v != null && !(v > lo && v < hi)) errors.push(`${id}: ${name} ngoài khoảng ${lo}–${hi}`); };
      range(sp.power?.kw, 1, 40, 'công suất (kW)');
      range(sp.torque?.nm, 1, 60, 'mô-men xoắn (Nm)');
      range(sp.weight?.kg, 50, 300, 'khối lượng (kg)');
      range(sp.seatHeight, 600, 950, 'chiều cao yên (mm)');
      range(sp.trunk?.litres, 1, 60, 'cốp (lít)');
      if (sp.brake && !['co', 'mot-so-ban', 'khong'].includes(sp.brake.abs)) errors.push(`${id}: brake.abs phải là co | mot-so-ban | khong`);
    }
    if (m.status === 'dang-ban' && (!m.fuel || !m.price || m.tank == null)) errors.push(`${id}: xe đang bán phải có mức ăn xăng, bình xăng và giá`);
  }
  return errors;
}

const withLabels = (m) => ({
  ...m,
  fullName: `${m.brand} ${m.name}`,
  typeLabel: TYPES[m.type],
  statusLabel: STATUS[m.status],
  kmPerLitre: m.fuel ? Math.round((100 / m.fuel.l100) * 10) / 10 : null,
});

export function all() { return load().models.map(withLabels); }
export function onSale() { return all().filter((m) => m.status === 'dang-ban'); }
export function bySlug(slug) { return all().find((m) => m.slug === slug) || null; }
export function byType(type) { return all().filter((m) => m.type === type); }
export function updated() { return load().updated; }

// Hai xe đo ăn xăng khác cách thì không so trực tiếp được: trả về câu cảnh báo, hoặc null.
export function fuelWarning(a, b) {
  if (!a?.fuel || !b?.fuel || a.fuel.method === b.fuel.method) return null;
  return `${a.fullName ?? a.name} và ${b.fullName ?? b.name} đo mức ăn xăng theo cách khác nhau (${METHODS[a.fuel.method]} và ${METHODS[b.fuel.method]}), không so trực tiếp được.`;
}

// Xe đủ dữ liệu để có trang riêng: có giá, mức ăn xăng và bình xăng (thiếu thì không tạo trang mỏng).
export const hasPage = (m) => !!(m?.fuel && m.price && m.tank);
export function withPage() { return all().filter(hasPage); }

// Xe cùng loại, giá gần nhất (tối đa n chiếc), ưu tiên xe đang bán.
// Xe đang bán có giá gần giá xe m (mọi loại xe), bỏ các xe trong exclude. Ưu tiên trong ±25%, thiếu thì nới tới ±50%.
export const BUDGET_BAND = [0.25, 0.5];
export function budgetPeers(m, exclude = [], n = 4) {
  const skip = new Set([m.slug, ...exclude]);
  const gap = (x) => Math.abs(x.price.min - m.price.min) / m.price.min;
  const pool = withPage().filter((x) => !skip.has(x.slug) && x.status === 'dang-ban').sort((a, b) => gap(a) - gap(b) || a.fuel.l100 - b.fuel.l100);
  const near = pool.filter((x) => gap(x) <= BUDGET_BAND[0]);
  const list = near.length >= 3 ? near : pool.filter((x) => gap(x) <= BUDGET_BAND[1]);
  return list.slice(0, n);
}
export function peers(m, n = 3) {
  return withPage()
    .filter((x) => x.slug !== m.slug && x.type === m.type)
    .sort((a, b) => (a.status === 'dang-ban' ? 0 : 1) - (b.status === 'dang-ban' ? 0 : 1)
      || Math.abs(a.price.min - m.price.min) - Math.abs(b.price.min - m.price.min))
    .slice(0, n);
}
