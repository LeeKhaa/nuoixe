// Thông số kỹ thuật ô tô: đọc data/o-to-thong-so.json (scripts/cap-nhat-thong-so-o-to.js, nguồn VnExpress V-Car).
// Mỗi mẫu: link trang nguồn, ngày tra, các phiên bản, mỗi bản là các nhóm [tên nhóm, [[nhãn, giá trị]]].
// Giá trị: chữ, true (có), false (không) hoặc null (nguồn để trống).
import raw from '../../data/o-to-thong-so.json' with { type: 'json' };

export const source = () => raw.source;
export const updated = () => raw.updated;
export const has = (slug) => !!raw.models[slug];
export const bySlug = (slug) => raw.models[slug] || null;

// Trả về danh sách lỗi (rỗng = hợp lệ)
export function validate(data) {
  const errors = [];
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  if (!isDate(data.updated)) errors.push('thiếu "updated"');
  if (!/^https:\/\//.test(data.source?.url || '')) errors.push('thiếu link nguồn chung');
  for (const [slug, m] of Object.entries(data.models || {})) {
    if (!/^https:\/\//.test(m.url || '')) errors.push(`${slug}: thiếu link trang nguồn`);
    if (!isDate(m.accessed)) errors.push(`${slug}: thiếu ngày tra`);
    if (!m.versions?.length) errors.push(`${slug}: không có phiên bản`);
    for (const v of m.versions || []) {
      if (!v.groups?.length) errors.push(`${slug} ${v.name}: không có nhóm thông số`);
      for (const [g, rows] of v.groups || []) for (const r of rows) {
        if (!Array.isArray(r) || typeof r[0] !== 'string' || !['string', 'boolean'].includes(typeof r[1]) && r[1] !== null) errors.push(`${slug} ${v.name} ${g}: dòng sai`);
      }
    }
  }
  return errors;
}

// Gộp các phiên bản thành bảng: mỗi nhóm có các dòng { label, values[i] } (i = phiên bản), giữ thứ tự nguồn.
// Dòng mà mọi bản đều để trống thì bỏ.
export function table(slug) {
  const m = bySlug(slug);
  if (!m) return null;
  const groups = [];
  m.versions.forEach((v, i) => {
    for (const [name, rows] of v.groups) {
      let g = groups.find((x) => x.name === name);
      if (!g) groups.push(g = { name, rows: [] });
      for (const [label, value] of rows) {
        let r = g.rows.find((x) => x.label === label);
        if (!r) g.rows.push(r = { label, values: Array(m.versions.length).fill(null) });
        r.values[i] = value;
      }
    }
  });
  for (const g of groups) g.rows = g.rows.filter((r) => r.values.some((v) => v !== null && v !== ''));
  return { versions: m.versions.map((v) => v.name), groups: groups.filter((g) => g.rows.length) };
}

// Giá trị một dòng ở bản đầu tiên có ghi (tìm theo đầu nhãn, vì nhãn nguồn dài: "Công suất máy xăng/dầu (Mã lực)/…")
// start: chữ đầu nhãn, hoặc hàm (nhãn) => đúng/sai
export function pickRow(slug, start, i = null) {
  const m = bySlug(slug);
  if (!m) return null;
  const ok = typeof start === 'function' ? start : (l) => l.startsWith(start);
  const vs = i === null ? m.versions : [m.versions[i]];
  for (const v of vs) for (const [, rows] of v.groups) for (const [label, value] of rows) {
    if (ok(label) && value !== null && value !== '' && typeof value !== 'boolean') return [label, value];
  }
  return null;
}
export const pick = (slug, start, i = null) => pickRow(slug, start, i)?.[1] ?? null;

// Các giá trị khác nhau của một dòng qua mọi phiên bản (vd. hộp số "MT 6 cấp", "DCT 7 cấp")
// Mỗi bản một dòng [nhãn, giá trị] (bản không có thì bỏ)
export function rowsOf(slug, start) {
  const m = bySlug(slug);
  return m ? m.versions.map((_, i) => pickRow(slug, start, i)).filter(Boolean) : [];
}
export function distinct(slug, start) {
  const m = bySlug(slug);
  if (!m) return [];
  const out = [];
  m.versions.forEach((_, i) => { const v = pick(slug, start, i); if (v && !out.includes(v)) out.push(v); });
  return out;
}

// Số chỗ ngồi (số nguyên) nếu mọi bản cùng số chỗ; khác nhau thì lấy ít nhất
export function seats(slug) {
  const all = distinct(slug, 'Số chỗ').map((s) => parseInt(s, 10)).filter(Number.isFinite);
  return all.length ? Math.min(...all) : null;
}
