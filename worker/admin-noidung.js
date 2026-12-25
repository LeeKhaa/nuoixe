// API trang quản trị: Nội dung (#/noi-dung) — thêm/sửa xe, sửa giá ô tô, sửa 4 trang trụ cột, mốc quy định, thêm/bớt dòng mức phạt.
// Mỗi lần lưu là một commit vào main. Kiểm kỹ trước khi ghi: lưu sai là bản dựng lỗi, web không cập nhật.
import { parseDocument } from 'yaml';
import { json, fail, GhError, mainHead, commitFiles, readText, toB64, meta } from './admin-core.js';
import { validate as validateXe, TYPES, STATUS, METHODS } from '../app/models/xe.model.js';
import { validate as validateMoc } from '../app/models/moc.model.js';
import { validate as validateOto, KINDS as OTO_KINDS } from '../app/models/oto.model.js';

const vnDay = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
const httpsUrl = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
const host = (u) => new URL(u).hostname.replace(/^www\./, '');
const text = (d) => `${JSON.stringify(d, null, 2)}\n`;
const str = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v) => (v === '' || v == null ? null : Number(v));
const XE = 'data/xe.json', MOC = 'data/moc-quy-dinh.json', OTO = 'data/o-to.json';
export const PHAT = { 'xe-may': 'data/phat-xe-may.json', 'o-to': 'data/phat-o-to.json' };
export const HUBS = ['nuoi-xe-may', 'mua-xe-tra-gop', 'chon-xe-may', 'luat-xe-may'];
const hubPath = (id) => `content/cum/${id}.md`;

async function read(env, path, head) {
  const f = await readText(env, path, head);
  if (!f) throw new GhError(404, `Không thấy ${path}`);
  return f;
}
const conflict = () => fail(409, 'Tệp vừa được người khác hoặc việc tự động sửa. Tải lại trang rồi sửa lại.');
const commit = async (env, head, message, path, content) => (await commitFiles(env, head, message, [{ path, content: toB64(content) }])).slice(0, 7);

// ---------- Xe ----------
// Gộp ô người sửa vào bản ghi xe (giữ các trường không có trên form: specs, official, verified…). Thuần, có test.
export function mergeXe(data, input, today) {
  const isNew = !!input.isNew;
  const slug = str(input.slug, 60);
  const orig = data.models.find((m) => m.slug === slug);
  if (isNew && orig) return { errors: [`Đã có xe mã "${slug}".`] };
  if (!isNew && !orig) return { errors: ['Không có xe này.'] };
  const url = str(input.url, 500);
  if (!httpsUrl(url)) return { errors: ['Cần link nguồn https (trang sản phẩm của hãng hoặc đại lý).'] };
  const versions = (input.versions || []).map((v) => ({ name: str(v.name, 60), price: num(v.price) })).filter((v) => v.name || v.price);
  if (versions.some((v) => !v.name || !Number.isInteger(v.price))) return { errors: ['Mỗi phiên bản cần tên và giá (số nguyên, đồng).'] };
  const price = versions.length ? { min: Math.min(...versions.map((v) => v.price)), max: Math.max(...versions.map((v) => v.price)) }
    : input.min ? { min: num(input.min), max: num(input.max) || num(input.min) } : null;
  const l100 = num(input.l100);
  const base = orig || { slug, verified: false };
  const sources = (base.sources || []).some((s) => s.url === url)
    ? base.sources.map((s) => (s.url === url ? { ...s, accessed: today } : s))
    : [...(base.sources || []), { name: str(input.sourceName, 80) || host(url), url, accessed: today }];
  const next = {
    ...base, slug, brand: str(input.brand, 30), name: str(input.name, 60), type: input.type, status: input.status,
    cc: num(input.cc), fuel: l100 == null ? null : { ...(base.fuel || {}), l100, method: input.method }, tank: num(input.tank),
    price, sources,
  };
  if (versions.length) next.versions = versions; else delete next.versions;
  const out = { ...data, updated: today, models: isNew ? [...data.models, next] : data.models.map((m) => (m.slug === slug ? next : m)) };
  const errors = validateXe(out);
  if (errors.length) return { errors };
  return { data: out, message: `${isNew ? 'Thêm xe' : 'Sửa xe'}: ${next.brand} ${next.name}` };
}

// ---------- Ô tô: sửa phiên bản + giá một mẫu ----------
// Mọi bản lưu cùng một nguồn (link nhập ở form): link đã có trong nguồn của hãng thì ghi lại ngày tra, chưa có thì thêm nguồn.
export function mergeOto(data, input, today) {
  const slug = str(input.slug, 80);
  const orig = data.models.find((m) => m.slug === slug);
  if (!orig) return { errors: ['Không có mẫu xe này.'] };
  const url = str(input.url, 500);
  if (!httpsUrl(url)) return { errors: ['Cần link nguồn https (trang hãng hoặc đại lý ủy quyền, không lấy trang báo/rao bán).'] };
  if (!OTO_KINDS[input.kind]) return { errors: ['Chọn loại nguồn: trang chính hãng hoặc trang đại lý.'] };
  const versions = (input.versions || []).map((v) => ({ name: str(v.name, 80), price: num(v.price) })).filter((v) => v.name || v.price);
  if (!versions.length) return { errors: ['Cần ít nhất một phiên bản.'] };
  if (versions.some((v) => !v.name || !Number.isInteger(v.price))) return { errors: ['Mỗi phiên bản cần tên và giá (số nguyên, đồng).'] };
  const brands = data.brands.map((b) => (b.name === orig.brand ? { ...b, sources: b.sources.map((x) => ({ ...x })) } : b));
  const b = brands.find((x) => x.name === orig.brand);
  let i = b.sources.findIndex((x) => x.url === url);
  if (i < 0) { b.sources.push({ name: str(input.sourceName, 80) || host(url), url, accessed: today, kind: input.kind }); i = b.sources.length - 1; }
  else b.sources[i] = { ...b.sources[i], accessed: today, kind: input.kind };
  const next = { ...orig, versions };
  delete next.range;
  if (i) next.src = i; else delete next.src;
  const out = { ...data, updated: today, brands, models: data.models.map((m) => (m.slug === slug ? next : m)) };
  const errors = validateOto(out);
  if (errors.length) return { errors };
  return { data: out, message: `Sửa giá ô tô: ${orig.brand} ${orig.name}` };
}

// ---------- Trang trụ cột ----------
export const DESC = [120, 160];
export function editHub(raw, input, numbers) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return { errors: ['Trang không có phần đầu (front matter).'] };
  const doc = parseDocument(m[1]);
  const f = { title: str(input.title, 120), h1: str(input.h1, 120), description: str(input.description, 200), lead: str(input.lead, 400) };
  const errors = [];
  if (f.title.length < 20) errors.push('Tiêu đề quá ngắn.');
  if (f.description.length < DESC[0] || f.description.length > DESC[1]) errors.push(`Mô tả ${DESC[0]}–${DESC[1]} ký tự (đang ${f.description.length}).`);
  const hoi = (input.hoi || []).map((x) => ({ q: str(x.q, 200), a: str(x.a, 800), link: str(x.link, 200) })).filter((x) => x.q || x.a);
  if (hoi.some((x) => !x.q || !x.a)) errors.push('Mỗi câu hỏi cần cả câu hỏi và trả lời.');
  if (hoi.some((x) => x.link && !/^\/[a-z0-9/#?=-]*$/.test(x.link))) errors.push('Link câu hỏi phải là đường dẫn trong web, vd. /blog/ten-bai.');
  const body = String(input.body || '').replace(/\r/g, '').trim();
  if (body.length < 200) errors.push('Nội dung trang quá ngắn.');
  const all = [f.title, f.description, f.lead, body, ...hoi.flatMap((x) => [x.q, x.a])].join('\n');
  for (const [, k] of all.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)) if (!(k in numbers)) errors.push(`Ô {{${k}}} không có trong danh sách số liệu.`);
  if (errors.length) return { errors: [...new Set(errors)] };
  for (const [k, v] of Object.entries(f)) if (v || doc.has(k)) doc.set(k, v);
  if (!f.h1) doc.delete('h1');
  doc.set('hoi', doc.createNode(hoi.map((x) => (x.link ? x : { q: x.q, a: x.a }))));
  return { raw: `---\n${String(doc).trimEnd()}\n---\n${body}\n` };
}
export function readHub(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const d = parseDocument(m[1]).toJS();
  return { title: d.title || '', h1: d.h1 || '', short: d.short || '', description: d.description || '', lead: d.lead || '', hoi: d.hoi || [], body: m[2].trim() };
}

// ---------- Mốc quy định ----------
export function editMoc(data, input, today) {
  const items = data.items.slice();
  const i = Number(input.i);
  if (input.op === 'remove') {
    if (!items[i]) return { errors: ['Không thấy mốc này.'] };
    const [x] = items.splice(i, 1);
    return { data: { ...data, items }, message: `Xoá mốc quy định: ${x.title}` };
  }
  const it = input.item || {};
  const sources = (it.sources || []).map((s) => ({ name: str(s.name, 80), url: str(s.url, 500) })).filter((s) => s.name || s.url);
  const next = { date: str(it.date, 10), title: str(it.title, 120), desc: str(it.desc, 400), sources, reviewed: today };
  if (input.op === 'add') items.push(next);
  else if (input.op === 'update' && items[i]) items[i] = { ...next }; // sửa tay = người duyệt, bỏ dấu tự đăng
  else return { errors: ['Thao tác không hợp lệ.'] };
  items.sort((a, b) => b.date.localeCompare(a.date));
  const out = { ...data, updated: today, items };
  const errors = validateMoc(out);
  if (errors.length) return { errors };
  return { data: out, message: `${input.op === 'add' ? 'Thêm' : 'Sửa'} mốc quy định: ${next.title}` };
}

// ---------- Mức phạt: thêm / sửa chữ / xoá dòng ----------
// Mỗi dòng phạt nằm trên một dòng trong tệp: chỉ viết lại khối "items", phần còn lại giữ nguyên từng ký tự
export const oneLine = (v) => (Array.isArray(v) ? `[${v.map(oneLine).join(', ')}]` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${oneLine(x)}`).join(', ')} }` : JSON.stringify(v));
export function writeItems(raw, items) {
  const a = raw.indexOf('  "items": [\n'), b = raw.indexOf('\n  ]', a);
  if (a < 0 || b < 0) throw new Error('Không thấy khối items trong tệp mức phạt.');
  return `${raw.slice(0, a + 13)}${items.map((x) => `    ${oneLine(x)}`).join(',\n')}${raw.slice(b)}`;
}
export function editPhat(raw, input, today) {
  const data = JSON.parse(raw);
  const items = data.items.slice();
  const i = Number(input.i);
  const url = str(input.url, 500);
  if (!httpsUrl(url)) return { errors: ['Cần link nguồn https (văn bản nghị định hoặc trang chính phủ).'] };
  let message;
  if (input.op === 'remove') {
    if (!items[i]) return { errors: ['Không thấy dòng này.'] };
    message = `Xoá dòng mức phạt: ${items.splice(i, 1)[0].name}`;
  } else {
    const it = input.item || {};
    const errors = [];
    const row = { group: String(it.group || ''), name: str(it.name, 300), min: num(it.min), max: num(it.max) };
    if (!data.groups.some((g) => g.id === row.group)) errors.push('Chọn nhóm lỗi.');
    if (row.name.length < 10) errors.push('Tên lỗi quá ngắn.');
    if (!Number.isInteger(row.min) || !Number.isInteger(row.max) || row.min <= 0 || row.max < row.min) errors.push('Mức phạt từ / đến phải là số nguyên (đồng), "đến" ≥ "từ".');
    const points = num(it.points);
    if (points != null && !(Number.isInteger(points) && points > 0 && points <= 12)) errors.push('Trừ điểm 1–12 (hoặc để trống).');
    const ref = str(it.ref, 120);
    if (!ref) errors.push('Ghi điều khoản (vd. điểm a khoản 2 Điều 7).');
    if (errors.length) return { errors };
    const base = input.op === 'update' && items[i] ? items[i] : {};
    const next = { ...base, ...row };
    if (points != null) next.points = points; else delete next.points;
    next.ref = ref;
    if (input.op === 'update' && items[i]) { items[i] = next; message = `Sửa dòng mức phạt: ${next.name}`; }
    else if (input.op === 'add') {
      // Thêm cuối nhóm của nó, để bảng trên trang vẫn theo nhóm
      const last = items.map((x) => x.group).lastIndexOf(next.group);
      items.splice(last < 0 ? items.length : last + 1, 0, next);
      message = `Thêm dòng mức phạt: ${next.name}`;
    } else return { errors: ['Thao tác không hợp lệ.'] };
  }
  const out = writeItems(raw, items).replace(/"updated": "\d{4}-\d{2}-\d{2}"/, `"updated": "${today}"`);
  JSON.parse(out);
  return { raw: out, message, url };
}

// ---------- Route ----------
export async function noiDungRoute(route, request, env) {
  if (!route.startsWith('noi-dung/')) return null;
  const url = new URL(request.url);
  const m = request.method;
  const body = m === 'POST' ? await request.json().catch(() => ({})) : null;
  const head = await mainHead(env);
  const today = vnDay();
  const what = route.slice(9);
  if (what === 'xe') {
    const f = await read(env, XE, head);
    const data = JSON.parse(f.text);
    if (m === 'GET') {
      const slug = url.searchParams.get('slug');
      const model = slug ? data.models.find((x) => x.slug === slug) : null;
      return json({ sha: f.sha, model, types: TYPES, statuses: STATUS, methods: METHODS, list: data.models.map((x) => ({ slug: x.slug, brand: x.brand, name: x.name, status: x.status })) });
    }
    if (body.sha && body.sha !== f.sha) return conflict();
    const r = mergeXe(data, body, today);
    if (r.errors) return fail(422, r.errors[0], { errors: r.errors });
    return json({ ok: true, commit: await commit(env, head, `${r.message}\n\nSửa từ trang quản trị. Nguồn: ${str(body.url, 500)}`, XE, text(r.data)) });
  }
  if (what === 'o-to') {
    const f = await read(env, OTO, head);
    const data = JSON.parse(f.text);
    if (m === 'GET') {
      const slug = url.searchParams.get('slug');
      const model = slug ? data.models.find((x) => x.slug === slug) : null;
      const srcOf = (x) => data.brands.find((b) => b.name === x.brand).sources[x.src ?? 0];
      return json({ sha: f.sha, kinds: OTO_KINDS, model, source: model && srcOf(model), sources: model && data.brands.find((b) => b.name === model.brand).sources,
        list: data.models.map((x) => { const p = x.versions ? x.versions.map((v) => v.price) : [x.range.min, x.range.max]; return { slug: x.slug, brand: x.brand, name: x.name, n: x.versions?.length || 0, min: Math.min(...p), max: Math.max(...p), accessed: srcOf(x).accessed }; }) });
    }
    if (body.sha && body.sha !== f.sha) return conflict();
    const r = mergeOto(data, body, today);
    if (r.errors) return fail(422, r.errors[0], { errors: r.errors });
    return json({ ok: true, commit: await commit(env, head, `${r.message}\n\nSửa từ trang quản trị. Nguồn: ${str(body.url, 500)}`, OTO, `${JSON.stringify(r.data, null, 1)}\n`) });
  }
  if (what === 'tru-cot') {
    const id = url.searchParams.get('id') || body?.id;
    if (!HUBS.includes(id)) {
      if (m !== 'GET') return fail(400, 'Trang không hợp lệ.');
      const list = await Promise.all(HUBS.map(async (h) => ({ id: h, title: readHub((await read(env, hubPath(h), head)).text).short })));
      return json({ list });
    }
    const f = await read(env, hubPath(id), head);
    if (m === 'GET') return json({ id, sha: f.sha, ...readHub(f.text) });
    if (body.sha && body.sha !== f.sha) return conflict();
    const r = editHub(f.text, body, (await meta(env)).hubNumbers || {});
    if (r.errors) return fail(422, r.errors[0], { errors: r.errors });
    return json({ ok: true, commit: await commit(env, head, `Sửa trang trụ cột: ${id}\n\nSửa từ trang quản trị.`, hubPath(id), r.raw) });
  }
  if (what === 'moc') {
    const f = await read(env, MOC, head);
    const data = JSON.parse(f.text);
    if (m === 'GET') return json({ sha: f.sha, items: data.items });
    if (body.sha && body.sha !== f.sha) return conflict();
    const r = editMoc(data, body, today);
    if (r.errors) return fail(422, r.errors[0], { errors: r.errors });
    return json({ ok: true, commit: await commit(env, head, `${r.message}\n\nSửa từ trang quản trị.`, MOC, text(r.data)) });
  }
  if (what === 'phat') {
    const path = PHAT[url.searchParams.get('file') || body?.file];
    if (!path) return fail(400, 'Bảng phạt không hợp lệ.');
    const f = await read(env, path, head);
    if (m === 'GET') { const d = JSON.parse(f.text); return json({ sha: f.sha, groups: d.groups, items: d.items }); }
    if (body.sha && body.sha !== f.sha) return conflict();
    const r = editPhat(f.text, body, today);
    if (r.errors) return fail(422, r.errors[0], { errors: r.errors });
    return json({ ok: true, commit: await commit(env, head, `${r.message}\n\nSửa từ trang quản trị. Nguồn: ${r.url}`, path, r.raw) });
  }
  return fail(404, 'Không có.');
}
