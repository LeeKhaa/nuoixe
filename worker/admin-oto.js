// API trang quản trị: Ô tô (#/noi-dung?muc=o-to) — thêm, sửa, xoá mẫu xe; nguồn giá của hãng; cặp so sánh.
// Mỗi lần lưu là một commit vào main; kiểm bằng đúng bộ kiểm của bản dựng trước khi ghi.
import { json, fail, readText, commitFiles, toB64, SLUG } from './admin-core.js';
import { validate, KINDS, KIEU, brandSlug } from '../app/models/oto.model.js';
import { addRedirect, hasRedirect, removeRedirect, REDIRECTS } from './admin-flow.js';

const OTO = 'data/o-to.json', PAIRS = 'data/o-to-so-sanh.json', CHECK = 'data/o-to-gia-kiem.json';
const MARK = '# Mẫu ô tô đã xoá: trang quản trị tự thêm khi xoá, tự gỡ khi thêm lại';
const pairPath = (p) => `/so-sanh-o-to/${p.join('-vs-')}`;
const httpsUrl = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
const host = (u) => new URL(u).hostname.replace(/^www\./, '');
const str = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v) => (v === '' || v == null ? null : Number(String(v).replace(/[.\s]/g, '')));
const bad = (...errors) => ({ errors });
export const toText = (d) => `${JSON.stringify(d, null, 1)}\n`;
// Mỗi dòng 1 cặp cho dễ đọc khi xem khác biệt trên GitHub
export const pairText = (list) => `[\n${list.map((p) => ` ${JSON.stringify(p)}`).join(',\n')}\n]\n`;

// Nguồn đã có thì ghi lại ngày tra, link mới thì thêm vào danh sách nguồn của hãng → số thứ tự nguồn
function touchSource(brand, input, today) {
  const url = str(input.url, 500);
  const i = brand.sources.findIndex((s) => s.url === url);
  if (i >= 0) { brand.sources[i] = { ...brand.sources[i], accessed: today, kind: input.kind }; return i; }
  brand.sources.push({ name: str(input.sourceName, 80) || host(url), url, accessed: today, kind: input.kind });
  return brand.sources.length - 1;
}

// Bản đang có giữ spec (bản tương ứng trong bảng thông số), dien; đổi tên bản thì đi theo tên cũ (v.old).
// Nguồn riêng của một bản (src) chỉ giữ khi giá bản đó không đổi; đổi giá thì theo nguồn ghi trên form.
function readVersions(input, orig) {
  const old = new Map((orig?.versions || []).map((v) => [v.name, v]));
  return (input.versions || []).map((v) => {
    const price = num(v.price), was = old.get(v.old || v.name);
    const next = { ...was, name: str(v.name, 80), price };
    if (was && was.price !== price) delete next.src;
    return next;
  }).filter((v) => v.name || v.price);
}

// Thêm mẫu mới hoặc sửa mẫu đang có. Thuần, có test.
export function mergeOto(data, input, today) {
  const isNew = !!input.isNew;
  const slug = str(input.slug, 80);
  const orig = data.models.find((m) => m.slug === slug);
  if (!isNew && !orig) return bad('Không có mẫu xe này.');
  if (isNew && !SLUG.test(slug)) return bad('Mã xe: chữ thường không dấu, số, nối bằng -, vd. toyota-vios.');
  if (isNew && orig) return bad('Mã xe này đã có.');
  if (!httpsUrl(str(input.url, 500))) return bad('Cần link nguồn https (trang hãng hoặc đại lý ủy quyền, không lấy trang báo/rao bán).');
  if (!KINDS[input.kind]) return bad('Chọn loại nguồn: trang chính hãng hoặc trang đại lý.');
  const brandName = str(isNew ? input.brand : orig.brand, 40), name = str(input.name ?? orig?.name, 60);
  if (!brandName || !name) return bad('Cần hãng và tên mẫu xe.');

  const next = { ...orig, slug, brand: brandName, name };
  delete next.versions; delete next.range; delete next.src;
  if (input.mode === 'khoang') {
    next.range = { min: num(input.min), max: num(input.max) || num(input.min) };
    if (!Number.isInteger(next.range.min) || !Number.isInteger(next.range.max)) return bad('Khoảng giá cần số nguyên (đồng).');
  } else {
    next.versions = readVersions(input, orig);
    if (!next.versions.length) return bad('Cần ít nhất một phiên bản.');
    if (next.versions.some((v) => !v.name || !Number.isInteger(v.price))) return bad('Mỗi phiên bản cần tên và giá (số nguyên, đồng).');
    if (new Set(next.versions.map((v) => v.name)).size < next.versions.length) return bad('Hai phiên bản trùng tên.');
  }
  if (input.kieu !== undefined) { if (input.kieu) next.kieu = input.kieu; else delete next.kieu; }
  if (input.dien !== undefined) { if (input.dien) next.dien = true; else delete next.dien; }

  const brands = data.brands.map((b) => (b.name === brandName ? { ...b, sources: b.sources.map((s) => ({ ...s })) } : b));
  let brand = brands.find((b) => b.name === brandName);
  if (!brand) { brand = { name: brandName, label: 'Giá từ', sources: [] }; brands.push(brand); }
  // Mẫu có trang giá riêng (url): giữ nguyên link đó thì chỉ ghi ngày tra cho nguồn đang dùng, đổi link thì thành nguồn mới
  const own = orig?.url && orig.url === str(input.url, 500) && brand.sources[orig.src ?? 0];
  const src = touchSource(brand, own ? { ...input, url: own.url } : input, today);
  if (!own) delete next.url;
  if (src) next.src = src;
  const out = { ...data, updated: today, brands, models: insert(data.models, next, orig) };
  const errors = validate(out);
  return errors.length ? { errors } : { data: out, message: `${isNew ? 'Thêm ô tô' : 'Sửa ô tô'}: ${brandName} ${name}` };
}
// Mẫu mới xếp sau mẫu cuối cùng của hãng đó
function insert(models, next, orig) {
  if (orig) return models.map((m) => (m === orig ? next : m));
  const at = models.findLastIndex((m) => m.brand === next.brand);
  return at < 0 ? [...models, next] : [...models.slice(0, at + 1), next, ...models.slice(at + 1)];
}

// Xoá mẫu: bỏ luôn cặp so sánh của nó, hãng hết xe thì bỏ hãng, link cũ chuyển về trang hãng (301)
export function removeOto(data, pairs, slug, redirects, today) {
  const m = data.models.find((x) => x.slug === slug);
  if (!m) return bad('Không có mẫu xe này.');
  const models = data.models.filter((x) => x !== m);
  if (!models.length) return bad('Không xoá được mẫu cuối cùng.');
  const left = models.some((x) => x.brand === m.brand);
  const out = { ...data, updated: today, models, brands: left ? data.brands : data.brands.filter((b) => b.name !== m.brand) };
  const errors = validate(out);
  if (errors.length) return { errors };
  const to = left ? `/o-to/hang/${brandSlug(m.brand)}` : '/o-to';
  const gone = pairs.filter((p) => p.includes(slug));
  let text = addRedirect(redirects, `/o-to/${slug}`, to, MARK);
  for (const p of gone) text = addRedirect(text, pairPath(p), '/so-sanh-o-to', MARK);
  if (!left) text = addRedirect(text, `/o-to/hang/${brandSlug(m.brand)}`, '/o-to', MARK);
  return { data: out, pairs: pairs.filter((p) => !p.includes(slug)), redirects: text, message: `Xoá ô tô: ${m.brand} ${m.name}` };
}

// Nhãn giá, ghi chú, tên và loại nguồn của hãng (không xoá nguồn ở đây: mẫu xe trỏ theo số thứ tự)
export function editBrand(data, input, today) {
  const b = data.brands.find((x) => x.name === input.name);
  if (!b) return bad('Không có hãng này.');
  const next = { ...b, label: str(input.label, 60), note: str(input.note, 400), sources: b.sources.map((s, i) => {
    const e = input.sources?.[i] || {};
    return { ...s, name: str(e.name ?? s.name, 80), kind: e.kind ?? s.kind };
  }) };
  if (!next.note) delete next.note;
  if (next.sources.some((s) => !s.name)) return bad('Nguồn nào cũng cần tên.');
  const out = { ...data, updated: today, brands: data.brands.map((x) => (x === b ? next : x)) };
  const errors = validate(out);
  return errors.length ? { errors } : { data: out, message: `Sửa hãng ô tô: ${b.name}` };
}

// Thêm / bỏ một cặp so sánh (trang /so-sanh-o-to/<a>-vs-<b>)
export function editPairs(data, pairs, input) {
  const { op, a, b } = input;
  const name = (s) => { const m = data.models.find((x) => x.slug === s); return m && `${m.brand} ${m.name}`; };
  if (!name(a) || !name(b) || a === b) return bad('Chọn hai mẫu xe khác nhau.');
  const at = pairs.findIndex((p) => p.includes(a) && p.includes(b));
  if (op === 'add') return at >= 0 ? bad('Cặp này đã có.') : { pairs: [...pairs, [a, b]], message: `Thêm cặp so sánh: ${name(a)} và ${name(b)}` };
  if (at < 0) return bad('Không có cặp này.');
  return { pairs: pairs.filter((_, i) => i !== at), removed: pairs[at], message: `Bỏ cặp so sánh: ${name(a)} và ${name(b)}` };
}

// Thêm lại trang từng xoá: gỡ chuyển hướng cũ, không thì trang mới không vào được
function unredirect(text, paths) {
  const found = paths.filter((p) => hasRedirect(text, p));
  return found.length ? [[REDIRECTS, found.reduce(removeRedirect, text)]] : [];
}

// ---------- Route ----------
const priceOf = (m) => (m.versions ? m.versions.map((v) => v.price) : [m.range.min, m.range.max]);
const listOf = (data) => data.models.map((m) => {
  const p = priceOf(m), s = data.brands.find((b) => b.name === m.brand).sources[m.src ?? 0];
  return { slug: m.slug, brand: m.brand, name: m.name, n: m.versions?.length || 0, min: Math.min(...p), max: Math.max(...p), accessed: s.accessed, kind: s.kind };
});

export async function otoRoute(m, url, body, { env, head, today }) {
  const need = async (path) => { const f = await readText(env, path, head); if (!f) throw new Error(`Không thấy ${path}`); return f; };
  const f = await need(OTO);
  const data = JSON.parse(f.text);
  if (m === 'GET') {
    const slug = url.searchParams.get('slug');
    if (slug) {
      const model = data.models.find((x) => x.slug === slug);
      if (!model) return fail(404, 'Không có mẫu xe này.');
      const { sources } = data.brands.find((b) => b.name === model.brand);
      return json({ sha: f.sha, model, source: sources[model.src ?? 0], sources });
    }
    const [pairs, check] = await Promise.all([need(PAIRS), readText(env, CHECK, head)]);
    return json({ sha: f.sha, kinds: KINDS, bodies: KIEU, brands: data.brands, list: listOf(data), pairs: JSON.parse(pairs.text), checked: check ? JSON.parse(check.text).updated : null });
  }
  if (body.sha && body.sha !== f.sha) return fail(409, 'Tệp vừa được người khác hoặc việc tự động sửa. Tải lại trang rồi sửa lại.');
  const save = async (r, files) => {
    if (r.errors) return fail(422, r.errors[0], { errors: r.errors });
    const sha = await commitFiles(env, head, `${r.message}\n\nSửa từ trang quản trị.${body.url ? ` Nguồn: ${str(body.url, 500)}` : ''}`,
      files(r).map(([path, content]) => ({ path, content: toB64(content) })));
    return json({ ok: true, commit: sha.slice(0, 7) });
  };
  if (body.op === 'hang') return save(editBrand(data, body, today), (r) => [[OTO, toText(r.data)]]);
  if (body.op === 'cap') {
    const [pairs, red] = await Promise.all([need(PAIRS), need(REDIRECTS)]);
    return save(editPairs(data, JSON.parse(pairs.text), { ...body, op: body.act }), (r) => [[PAIRS, pairText(r.pairs)],
      ...(r.removed ? [[REDIRECTS, addRedirect(red.text, pairPath(r.removed), '/so-sanh-o-to', MARK)]] : unredirect(red.text, [pairPath([body.a, body.b])]))]);
  }
  if (body.op === 'xoa') {
    const [pairs, red] = await Promise.all([need(PAIRS), need(REDIRECTS)]);
    return save(removeOto(data, JSON.parse(pairs.text), body.slug, red.text, today), (r) => [[OTO, toText(r.data)], [PAIRS, pairText(r.pairs)], [REDIRECTS, r.redirects]]);
  }
  const red = body.isNew ? await need(REDIRECTS) : null;
  return save(mergeOto(data, body, today), (r) => [[OTO, toText(r.data)],
    ...(red ? unredirect(red.text, [`/o-to/${body.slug}`, `/o-to/hang/${brandSlug(String(body.brand))}`]) : [])]);
}
