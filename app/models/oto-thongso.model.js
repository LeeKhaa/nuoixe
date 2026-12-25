// Thông số kỹ thuật ô tô: đọc data/o-to-thong-so.json (scripts/cap-nhat-thong-so-o-to.js, nguồn VnExpress V-Car).
// Mỗi mẫu: link trang nguồn, ngày tra, các phiên bản, mỗi bản là các nhóm [tên nhóm, [[nhãn, giá trị]]].
// Giá trị: chữ, true (có), false (không) hoặc null (nguồn để trống).
import raw from '../../data/o-to-thong-so.json' with { type: 'json' };

export const source = () => raw.source;
export const updated = () => raw.updated;
export const has = (slug) => !!raw.models[slug];
export const bySlug = (slug) => raw.models[slug] || null;
// Các hàm dưới nhận mã xe hoặc luôn bảng thông số (vd. kết quả của sold())
const specOf = (x) => (typeof x === 'string' ? bySlug(x) : x);

// ---------- Khớp phiên bản của nguồn với phiên bản đang bán ----------
// Nguồn liệt kê cả bản không còn bán và viết tên khác bảng giá ("1.6 HEV Premium 7S" ~ "1.6 Turbo Hybrid Premium 7 chỗ").
// So theo tập chữ của tên, bỏ tên hãng, tên mẫu, màu và đời xe (MY26). loose: bỏ thêm "Turbo" sau dung tích, "tiêu chuẩn".
const words = (s, loose) => s.toLowerCase().replace(/ð/g, 'đ').replace(/hybrid/g, 'hev').replace(/\((xanh|bạc|nâu)[^)]*\)/g, '')
  .replace(/(\d\.\d)(t| turbo)\b/g, loose ? '$1' : '$1t').replace(loose ? /tiêu chuẩn|\bbase\b/g : /$^/, '')
  .replace(/\b4 matic\b/g, '4matic').replace(/(\d{3}) e\b/g, '$1e').replace(/\b([a-z]+) (\d{3})/g, '$1$2').replace(/hi lander/g, 'hi-lander')
  .replace(/(\d\.\d)l\b/g, '$1').replace(/(\d\.\d)(at|mt|cvt|[a-z](?=-))/g, '$1 $2').replace(/(\d) ?(s|chỗ)(?![\p{L}\d])/gu, '$1chỗ')
  .replace(/một tone/g, '1 tông').replace(/hai tone/g, '2 tông').replace(/\+/g, ' plus ')
  .split(/[\s()/,-]+/).filter((w) => w && w !== 'thêm' && !/^my\d\d$/.test(w));
const WEAK = new Set(['at', 'cvt', 'awd']); // nguồn ghi có, bảng giá có khi bỏ

// Vị trí phiên bản của nguồn ứng với từng bản đang bán (-1: không có)
function matchVersions(m, spec, loose) {
  const drop = new Set(words(`${m.brand} ${m.name}`, loose));
  const sets = (vs) => vs.map((v) => new Set(words(v.name, loose).filter((w) => !drop.has(w))));
  const ours = sets(m.versions), theirs = sets(spec.versions);
  // Chữ có ở mọi bản bên này mà bên kia không ghi (vd. "2.5" của Camry) thì không phân biệt được gì: bỏ,
  // trừ khi 2 bên đều ghi số hiệu nhưng khác nhau (V 300 với V 250)
  const code = /\d{3}/, both = [ours, theirs].every((a) => a.some((x) => [...x].some((w) => code.test(w))));
  const trim = (a, b) => { for (const w of [...a[0]]) if (!(both && code.test(w)) && a.every((x) => x.has(w)) && !b.some((x) => x.has(w))) a.forEach((x) => x.delete(w)); };
  trim(ours, theirs); trim(theirs, ours);
  const diff = (a, b) => [...a].filter((w) => !b.has(w)).concat([...b].filter((w) => !a.has(w)));
  const only = (x, ok) => { const hit = theirs.flatMap((y, i) => (ok(diff(x, y)) ? [i] : [])); return hit.length === 1 ? hit[0] : -1; };
  return ours.map((x) => { const i = only(x, (d) => !d.length); return i >= 0 ? i : only(x, (d) => d.every((w) => WEAK.has(w))); });
}

// Bảng thông số chỉ gồm bản đang bán, tên và thứ tự theo bảng giá; các bản chung một cột (khác màu, đời xe) gộp tên.
// missing: bản đang bán mà nguồn chưa có. Không khớp bản nào thì trả về null (dùng nguyên bảng của nguồn).
export function sold(m) {
  const spec = bySlug(m.slug);
  if (!spec || !m.versions) return null;
  const at = m.versions.length === 1 && spec.versions.length === 1 ? [0]
    : [false, true].map((loose) => matchVersions(m, spec, loose)).sort((a, b) => a.filter((i) => i < 0).length - b.filter((i) => i < 0).length)[0];
  // Tên khác hẳn thì bảng giá ghi sẵn tên bản của nguồn (versions[].spec)
  m.versions.forEach((v, k) => { if (v.spec) at[k] = spec.versions.findIndex((x) => x.name === v.spec); });
  const cols = new Map(), missing = [];
  m.versions.forEach((v, k) => (at[k] < 0 ? missing.push(v.name) : cols.set(at[k], [...(cols.get(at[k]) || []), v.name])));
  if (!cols.size) return null;
  return { ...spec, versions: [...cols].map(([i, names]) => ({ ...spec.versions[i], name: names.join(' / ') })), missing };
}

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
export function table(spec) {
  const m = specOf(spec);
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
export function pickRow(spec, start, i = null) {
  const m = specOf(spec);
  if (!m) return null;
  const ok = typeof start === 'function' ? start : (l) => l.startsWith(start);
  const vs = i === null ? m.versions : [m.versions[i]];
  for (const v of vs) for (const [, rows] of v.groups) for (const [label, value] of rows) {
    if (ok(label) && value !== null && value !== '' && typeof value !== 'boolean') return [label, value];
  }
  return null;
}
export const pick = (spec, start, i = null) => pickRow(spec, start, i)?.[1] ?? null;

// Các giá trị khác nhau của một dòng qua mọi phiên bản (vd. hộp số "MT 6 cấp", "DCT 7 cấp")
// Mỗi bản một dòng [nhãn, giá trị] (bản không có thì bỏ)
export function rowsOf(spec, start) {
  const m = specOf(spec);
  return m ? m.versions.map((_, i) => pickRow(m, start, i)).filter(Boolean) : [];
}
export function distinct(spec, start) {
  const m = specOf(spec);
  if (!m) return [];
  const out = [];
  m.versions.forEach((_, i) => { const v = pick(m, start, i); if (v && !out.includes(v)) out.push(v); });
  return out;
}

// Số chỗ ngồi (số nguyên) nếu mọi bản cùng số chỗ; khác nhau thì lấy ít nhất
export function seats(spec) {
  const all = distinct(spec, 'Số chỗ').map((s) => parseInt(s, 10)).filter(Number.isFinite);
  return all.length ? Math.min(...all) : null;
}
