// Sửa số trong các bảng phí, mức phạt, giá điện… (data/*.json) từ trang quản trị.
// Các tệp này viết tay, có chỗ gộp một dòng cho dễ đọc, nên không ghi lại cả tệp bằng JSON.stringify:
// chỉ thay đúng chữ số được sửa (và ngày tra nguồn, ngày cập nhật), phần còn lại của tệp giữ nguyên từng ký tự.
// Chỉ sửa được số đã có (không thêm, bớt dòng); mỗi lần lưu bắt buộc kèm link nguồn https.

export const TABLES = {
  'phi-lan-banh': { path: 'data/phi-lan-banh.json', title: 'Thuế phí lăn bánh xe máy mới', page: '/gia-lan-banh' },
  'phi-sang-ten': { path: 'data/phi-sang-ten.json', title: 'Phí sang tên xe máy cũ', page: '/phi-sang-ten-xe' },
  'le-phi-thi-bang-lai': { path: 'data/le-phi-thi-bang-lai.json', title: 'Lệ phí thi, cấp bằng lái', page: '/le-phi-thi-bang-lai' },
  'phat-xe-may': { path: 'data/phat-xe-may.json', title: 'Mức phạt lỗi xe máy', page: '/muc-phat-xe-may' },
  'phat-o-to': { path: 'data/phat-o-to.json', title: 'Mức phạt lỗi ô tô', page: '/muc-phat-o-to' },
  dien: { path: 'data/dien.json', title: 'Giá điện sinh hoạt (tính tiền sạc xe điện)', page: '' },
  'xe-dien': { path: 'data/xe-dien.json', title: 'Xe máy điện: điện tiêu thụ, giá', page: '' },
};
export const TABLE_PATHS = Object.values(TABLES).map((t) => t.path);

const FIELD = {
  rate: 'Tỷ lệ', vat: 'Thuế VAT', fee: 'Phí (đ)', vnd: 'Số tiền (đ)', min: 'Phạt từ (đ)', max: 'Phạt đến (đ)', points: 'Trừ điểm',
  price: 'Giá (đ)', upTo: 'Đến mức', whkm: 'Wh/km',
};
// Tên mục không có nhãn trong tệp
const NAMES = { truocBa: 'Lệ phí trước bạ', truocBa2: 'Lệ phí trước bạ từ lần 2', license: 'Lệ phí cấp bằng lái', baoHiem: 'Bảo hiểm bắt buộc' };
// Số không sửa ở đây (số ví dụ, không phải số liệu có nguồn)
const SKIP = new Set(['defaultKwh']);
const RATE = new Set(['rate', 'vat']);

// ---------- Đọc JSON kèm vị trí từng giá trị trong chữ ----------
// Trả { data, nodes }: nodes[key(path)] = { start, end, type } (end không tính)
export const key = (path) => JSON.stringify(path);
export function scan(text) {
  let i = 0;
  const nodes = {};
  const NUM = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  const STR = /"(?:[^"\\]|\\.)*"/y;
  const ws = () => { while (i < text.length && ' \t\r\n'.includes(text[i])) i++; };
  const bad = () => { throw new SyntaxError(`JSON sai ở vị trí ${i}`); };
  const eat = (c) => { ws(); if (text[i] !== c) bad(); i++; };
  const str = () => { STR.lastIndex = i; const m = STR.exec(text); if (!m) bad(); i = STR.lastIndex; return JSON.parse(m[0]); };
  function val(path) {
    ws();
    const start = i;
    const c = text[i];
    let v, type;
    if (c === '{') {
      i++; v = {}; type = 'object'; ws();
      if (text[i] === '}') i++;
      else for (;;) { ws(); const k = str(); eat(':'); v[k] = val([...path, k]); ws(); if (text[i] === ',') { i++; continue; } eat('}'); break; }
    } else if (c === '[') {
      i++; v = []; type = 'array'; ws();
      if (text[i] === ']') i++;
      else for (;;) { v.push(val([...path, v.length])); ws(); if (text[i] === ',') { i++; continue; } eat(']'); break; }
    } else if (c === '"') { v = str(); type = 'string'; }
    else if (text.startsWith('true', i)) { i += 4; v = true; type = 'bool'; }
    else if (text.startsWith('false', i)) { i += 5; v = false; type = 'bool'; }
    else if (text.startsWith('null', i)) { i += 4; v = null; type = 'null'; }
    else { NUM.lastIndex = i; const m = NUM.exec(text); if (!m) bad(); i = NUM.lastIndex; v = Number(m[0]); type = 'number'; }
    nodes[key(path)] = { start, end: i, type };
    return v;
  }
  const data = val([]);
  ws();
  if (i !== text.length) bad();
  return { data, nodes };
}

const get = (data, path) => path.reduce((o, k) => (o == null ? o : o[k]), data);
const kindOf = (k, v) => (RATE.has(k) && v > 0 && v <= 1 ? 'rate' : Number.isInteger(v) ? 'int' : 'dec');

// ---------- Danh sách số sửa được, gom theo dòng ----------
const short = (t, n) => (t.length <= n ? t : `${t.slice(0, t.lastIndexOf(' ', n))}…`);
function recordLabel(data, path) {
  const parts = [];
  const groups = Object.fromEntries((data.groups || []).map((g) => [g.id, g.label]));
  for (let n = 1; n <= path.length; n++) {
    const o = get(data, path.slice(0, n));
    if (!o || typeof o !== 'object' || Array.isArray(o)) continue;
    if (typeof o.group === 'string' && groups[o.group]) parts.push(groups[o.group]);
    const name = [o.label, o.name].find((x) => typeof x === 'string');
    if (name) parts.push(o.brand ? `${o.brand} ${name}` : name);
    else if (NAMES[path[n - 1]]) parts.push(NAMES[path[n - 1]]);
    else if (typeof path[n - 1] === 'number') parts.push(`Bậc ${path[n - 1] + 1}`);
  }
  return parts.join(' · ') || 'Chung';
}
export function editableFields(data) {
  const records = new Map();
  const walk = (v, path) => {
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, [...path, i]));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, [...path, k]);
    else if (typeof v === 'number' && !SKIP.has(path[path.length - 1])) {
      const rp = path.slice(0, -1);
      const rk = key(rp);
      if (!records.has(rk)) {
        const o = get(data, rp);
        records.set(rk, { path: rp, label: recordLabel(data, path), hint: short(String(o?.ref || o?.item || o?.rule || ''), 200), fields: [] });
      }
      const k = path[path.length - 1];
      records.get(rk).fields.push({ path, key: k, label: FIELD[k] || String(k), value: v, kind: kindOf(k, v) });
    }
  };
  walk(data, []);
  return [...records.values()];
}

// ---------- Kiểm tra số mới ----------
function checkValue(f, v) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return 'phải là số không âm';
  if (f.kind === 'int' && !Number.isInteger(v)) return 'phải là số nguyên';
  if (f.kind === 'rate' && !(v > 0 && v <= 1)) return 'là tỷ lệ, phải lớn hơn 0 và không quá 1 (vd. 2% ghi 0.02)';
  if (f.kind === 'dec' && !(v > 0 && Math.round(v * 100) === v * 100)) return 'phải lớn hơn 0, tối đa 2 chữ số thập phân';
  return '';
}
// Kiểm tra cả bảng sau khi sửa: mức thấp ≤ mức cao, các bậc tăng dần
export function checkTable(data) {
  const errors = [];
  const walk = (v, path) => {
    if (Array.isArray(v)) {
      const ups = v.map((x) => x?.upTo).filter((x) => typeof x === 'number');
      if (ups.some((x, i) => i && x <= ups[i - 1])) {
        const lbl = recordLabel(data, [...path, 'x']);
        errors.push(lbl === 'Chung' ? 'Các bậc phải tăng dần (bậc sau “đến mức” lớn hơn bậc trước).' : `${lbl}: các bậc phải tăng dần.`);
      }
      v.forEach((x, i) => walk(x, [...path, i]));
    } else if (v && typeof v === 'object') {
      if (typeof v.min === 'number' && typeof v.max === 'number' && v.min > v.max) errors.push(`${recordLabel(data, [...path, 'min'])}: mức phạt từ lớn hơn mức phạt đến.`);
      for (const [k, x] of Object.entries(v)) walk(x, [...path, k]);
    }
  };
  walk(data, []);
  return errors;
}

// ---------- Nguồn ----------
// Nguồn gần nhất của một số: khóa source (một nguồn) hoặc sources (danh sách) ở mục chứa số đó, đi dần ra ngoài
function nearestSource(data, path) {
  for (let n = path.length - 1; n >= 0; n--) {
    const o = get(data, path.slice(0, n));
    if (!o || typeof o !== 'object' || Array.isArray(o)) continue;
    if (Array.isArray(o.sources)) return [...path.slice(0, n), 'sources'];
    if (o.source && typeof o.source === 'object') return [...path.slice(0, n), 'source'];
  }
  return null;
}
const hostOf = (u) => new URL(u).hostname.replace(/^www\./, '');
const lineIndent = (text, pos) => { const s = text.lastIndexOf('\n', pos - 1) + 1; return text.slice(s, pos).match(/^\s*/)[0]; };

// Sửa bảng. changes: [{ path, value }]. Trả { text, data, message, notes } hoặc { errors }
export function editTable(text, changes, { url, sourceName, today, title }) {
  const errors = [];
  let parsed;
  try { parsed = scan(text); } catch (e) { return { errors: [`Tệp số liệu hỏng: ${e.message}`] }; }
  const { data, nodes } = parsed;
  try { if (new URL(url).protocol !== 'https:') throw 0; } catch { errors.push('Cần link nguồn https (văn bản, thông cáo hoặc bài báo có số mới).'); }
  const fields = new Map(editableFields(data).flatMap((r) => r.fields.map((f) => [key(f.path), { ...f, record: r.label }])));
  const edits = [];
  const next = structuredClone(data);
  const done = [];
  for (const c of changes || []) {
    const f = fields.get(key(c.path));
    if (!f) { errors.push('Có ô không sửa được ở đây.'); continue; }
    const v = Number(c.value);
    if (c.value === '' || c.value == null) { errors.push(`${f.record} · ${f.label}: chưa nhập số.`); continue; }
    const why = checkValue(f, v);
    if (why) { errors.push(`${f.record} · ${f.label}: ${why}.`); continue; }
    if (v === f.value) continue;
    const n = nodes[key(f.path)];
    edits.push({ start: n.start, end: n.end, text: String(v) });
    const parent = get(next, f.path.slice(0, -1));
    parent[f.path[f.path.length - 1]] = v;
    done.push({ ...f, from: f.value, to: v });
  }
  if (!done.length && !errors.length) errors.push('Chưa đổi số nào.');
  if (!errors.length) errors.push(...checkTable(next));
  if (errors.length) return { errors };

  // Nguồn: link trùng nguồn đang ghi thì cập nhật ngày tra; khác thì thay (nguồn một bài báo) hoặc thêm vào danh sách.
  // Nguồn là văn bản pháp luật (có thêm số hiệu, ngày ký…) thì giữ nguyên, link mới chỉ ghi trong commit.
  const notes = [];
  const seen = new Set();
  const setStr = (path, value) => {
    const n = nodes[key(path)];
    if (n?.type !== 'string') return false;
    edits.push({ start: n.start, end: n.end, text: JSON.stringify(value) });
    const parent = get(next, path.slice(0, -1));
    parent[path[path.length - 1]] = value;
    return true;
  };
  const name = String(sourceName || '').trim().slice(0, 80) || hostOf(url);
  for (const d of done) {
    const sp = nearestSource(data, d.path);
    if (!sp || seen.has(key(sp))) { if (!sp) notes.push(`${d.record}: bảng không có mục nguồn, link chỉ ghi trong commit.`); continue; }
    seen.add(key(sp));
    const s = get(data, sp);
    if (Array.isArray(s)) {
      const i = s.findIndex((x) => x?.url === url);
      if (i >= 0) { if ('accessed' in s[i]) setStr([...sp, i, 'accessed'], today); continue; }
      const item = { name, url, accessed: today };
      const arr = nodes[key(sp)];
      const last = s.length ? nodes[key([...sp, s.length - 1])] : null;
      const inline = `{ ${Object.entries(item).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')} }`;
      if (!last) edits.push({ start: arr.start + 1, end: arr.start + 1, text: inline });
      else if (text.slice(arr.start, last.start).includes('\n')) edits.push({ start: last.end, end: last.end, text: `,\n${lineIndent(text, last.start)}${inline}` });
      else edits.push({ start: last.end, end: last.end, text: `, ${inline}` });
      get(next, sp).push(item);
    } else if (s.url === url) {
      if ('accessed' in s) setStr([...sp, 'accessed'], today);
    } else if (Object.keys(s).every((k) => ['name', 'url', 'accessed'].includes(k))) {
      setStr([...sp, 'url'], url);
      if ('name' in s) setStr([...sp, 'name'], name);
      if ('accessed' in s) setStr([...sp, 'accessed'], today);
    } else notes.push(`Nguồn “${s.name || 'văn bản'}” là văn bản gốc nên giữ nguyên; link mới ghi trong commit.`);
  }
  if (typeof data.updated === 'string') setStr(['updated'], today);

  edits.sort((a, b) => b.start - a.start);
  let out = text;
  for (const e of edits) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  // Chốt an toàn: tệp mới phải đọc lại ra đúng dữ liệu mong muốn
  if (JSON.stringify(JSON.parse(out)) !== JSON.stringify(next)) return { errors: ['Lỗi khi ghi tệp số liệu (không khớp). Chưa lưu gì.'] };
  const fmt = (f, v) => (f.kind === 'rate' ? `${+(v * 100).toFixed(4)}%` : Number(v).toLocaleString('vi-VN'));
  const list = done.map((d) => `${d.record} · ${d.label}: ${fmt(d, d.from)} → ${fmt(d, d.to)}`);
  const message = `Sửa số liệu: ${title} (${done.length} số)\n\n${list.map((x) => `- ${x}`).join('\n')}`;
  return { text: out, data: next, message, notes: [...new Set(notes)], changed: done.length };
}
