// API trang quản trị (/api/admin/*). Chạy trong Cloudflare Worker.
// Đăng nhập: Cloudflare Access (mã gửi qua email) chặn /admin và /api/admin trước khi tới đây;
// worker kiểm tra lại chữ ký thẻ Access (Cf-Access-Jwt-Assertion), thiếu cấu hình thì từ chối hết (không mở cửa).
// Ghi bài: qua GitHub (GH_TOKEN), mỗi lần lưu là một commit vào main → Cloudflare tự build lại web.
// Chỉ ghi được file content/blog/<slug>.md. Không xoá bài: ẩn bài = chuyển về nháp.
//
// Cấu hình (Cloudflare → Worker nuoixe → Settings → Variables and Secrets):
//   ACCESS_TEAM  tên miền nhóm Access, vd. ten-nhom.cloudflareaccess.com
//   ACCESS_AUD   mã Application Audience (AUD) của ứng dụng Access bảo vệ /admin
//   ADMIN_EMAILS (tùy chọn) các email được vào, cách nhau bằng dấu phẩy
//   GH_TOKEN     token GitHub fine-grained, chỉ repo nuoixe: Actions read/write, Contents read/write
import { parse as parseYaml, parseDocument, Document } from 'yaml';
import {
  fillSafe, unknownKeys, splitPost, cleanPasted, autoDescription, guessCategory, validate, slugify, render, placeImages,
  postImages, checkPost, CATEGORIES, TOOLS,
} from '../app/models/blog.rules.js';
import { REPO, JOBS } from './nhac-gio.js';

const DIR = 'content/blog';
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Việc được bấm chạy lại từ trang quản trị (file workflow → input được phép gửi)
export const RUNNABLE = {
  'cap-nhat-xang.yml': [],
  'cap-nhat-xe.yml': [],
  'cap-nhat-moc.yml': [],
  'anh-bai.yml': ['slug'],
  'tu-khoa.yml': [],
};
// Việc không hiện ở trang quản trị
const HIDDEN = new Set(['viet-nhap.yml']);

const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const fail = (status, error, extra = {}) => json({ error, ...extra }, status);

// ---------- Đăng nhập: thẻ Cloudflare Access ----------
const dec = new TextDecoder();
const enc = new TextEncoder();
const b64url = (s) => {
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(t + '='.repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
let certCache = { team: '', at: 0, keys: [] };
async function accessKeys(team, fresh = false) {
  if (!fresh && certCache.team === team && Date.now() - certCache.at < 3600e3) return certCache.keys;
  const r = await fetch(`https://${team}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error(`không tải được khóa Access (${r.status})`);
  const { keys = [] } = await r.json();
  certCache = { team, at: Date.now(), keys };
  return keys;
}
export const resetAccessCache = () => { certCache = { team: '', at: 0, keys: [] }; };

export async function verifyAccess(request, env, now = Date.now()) {
  const team = String(env.ACCESS_TEAM || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const aud = String(env.ACCESS_AUD || '');
  if (!team || !aud) return { status: 503, error: 'Trang quản trị chưa bật đăng nhập (thiếu ACCESS_TEAM hoặc ACCESS_AUD).' };
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) return { status: 401, error: 'Chưa đăng nhập.' };
  try {
    const [h, p, s] = token.split('.');
    const header = JSON.parse(dec.decode(b64url(h)));
    const payload = JSON.parse(dec.decode(b64url(p)));
    if (header.alg !== 'RS256') throw new Error('alg');
    let jwk = (await accessKeys(team)).find((k) => k.kid === header.kid);
    if (!jwk) jwk = (await accessKeys(team, true)).find((k) => k.kid === header.kid);
    if (!jwk) throw new Error('kid');
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(s), enc.encode(`${h}.${p}`));
    if (!ok) throw new Error('sig');
    const t = now / 1000;
    if (!(payload.exp > t) || (payload.nbf && payload.nbf > t + 60)) throw new Error('exp');
    if (payload.iss !== `https://${team}`) throw new Error('iss');
    if (![].concat(payload.aud || []).includes(aud)) throw new Error('aud');
    const email = String(payload.email || '').toLowerCase();
    const allow = String(env.ADMIN_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (allow.length && !allow.includes(email)) return { status: 403, error: 'Email này không có quyền vào trang quản trị.' };
    return { email };
  } catch {
    return { status: 401, error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Tải lại trang để đăng nhập lại.' };
  }
}

// ---------- GitHub ----------
class GhError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
async function gh(env, path, init = {}) {
  const r = await fetch(path.startsWith('https://') ? path : `https://api.github.com/repos/${REPO}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'nuoixe-admin',
      'x-github-api-version': '2022-11-28', ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  if (r.status === 204) return null;
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    const hint = r.status === 401 || r.status === 403 ? ' Kiểm tra GH_TOKEN còn hạn và có quyền Contents + Actions (read and write).' : '';
    throw new GhError(r.status, `GitHub báo lỗi ${r.status}: ${data?.message || ''}.${hint}`);
  }
  return data;
}
const graphql = async (env, query, variables) => {
  const d = await gh(env, 'https://api.github.com/graphql', { method: 'POST', body: JSON.stringify({ query, variables }) });
  if (d?.errors?.length) throw new GhError(502, `GitHub báo lỗi: ${d.errors[0].message}`);
  return d.data;
};
// Base64 ↔ UTF-8 (tiếng Việt có dấu)
const toB64 = (s) => {
  const bytes = enc.encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const fromB64 = (s) => dec.decode(Uint8Array.from(atob(String(s).replace(/\s/g, '')), (c) => c.charCodeAt(0)));

// ---------- Dữ liệu build (ô số, xe, đường dẫn) ----------
// dist/admin/meta.json do bản build sinh ra: cùng bản với web đang chạy
let metaCache = null;
async function meta(env) {
  if (metaCache) return metaCache;
  const r = await env.ASSETS.fetch(new Request('https://assets.local/admin/meta.json'));
  if (!r.ok) throw new GhError(500, 'Thiếu dữ liệu build (admin/meta.json).');
  const m = await r.json();
  metaCache = { ...m, pathSet: new Set(m.paths), carSet: new Set(m.cars.map((c) => c.slug)) };
  return metaCache;
}
export const resetMetaCache = () => { metaCache = null; };

// Giờ Việt Nam, dạng dùng trong bài: 2026-12-11T09:30
export const vnNow = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 16);

// Đọc + kiểm tra một bài như lúc build. Trả { post, errors } (errors rỗng = build được).
export function analyse(raw, slug, m, { strict } = {}) {
  const parts = splitPost(raw);
  if (!parts) return { errors: ['Thiếu phần đầu --- ... ---'] };
  const keyErrors = unknownKeys(raw, m.numbers).map((k) => `Ô số {{${k}}} không có. Bấm “Chèn số liệu” để chọn ô có sẵn.`);
  let front;
  try { front = parseYaml(fillSafe(parts.front, m.numbers)) || {}; } catch (e) { return { errors: [`Phần đầu bài sai cú pháp YAML: ${String(e.message).split('\n')[0]}`] }; }
  const body = fillSafe(cleanPasted(parts.body), m.numbers);
  if (!front.description) { front.description = autoDescription(body); front.descriptionAuto = true; }
  if (!front.category) front.category = guessCategory(`${front.title || ''} ${body}`);
  const vErrors = validate(front, '', { cums: m.cums }).map((x) => x.replace(/^: /, ''));
  const errors = [...keyErrors, ...vErrors];
  const manifest = m.images?.[slug] || null;
  const images = postImages(slug, front.anh, manifest);
  const { html } = render(placeImages(body, images));
  const post = {
    ...front, slug, html, cars: front.cars || [], faq: front.faq || [],
    imagesMissing: Array.isArray(front.anh) && front.anh.length > 0 && !manifest,
    words: body.replace(/[#*|`>\-[\]()]/g, ' ').split(/\s+/).filter(Boolean).length,
  };
  if (strict && !vErrors.length) errors.push(...checkPost(post, { paths: m.pathSet, carSlugs: m.carSet }));
  return { post, errors };
}

// Cờ nhắc việc cho danh sách bài
const STALE_DAYS = 180;
export function flags(post, now = Date.now()) {
  const f = [];
  if (!(post.anh?.length) || post.imagesMissing) f.push({ key: 'anh', label: post.imagesMissing ? 'Ảnh chưa tải' : 'Chưa có ảnh' });
  if ((post.description || '').length < 120) f.push({ key: 'mota', label: 'Mô tả ngắn' });
  if (!post.faq?.length) f.push({ key: 'faq', label: 'Chưa có hỏi đáp' });
  const seen = Date.parse(String(post.reviewed || post.updated || post.date).slice(0, 10));
  if (seen && now - seen > STALE_DAYS * 86400e3) f.push({ key: 'cu', label: `Hơn ${STALE_DAYS / 30} tháng chưa xem lại` });
  return f;
}

// ---------- Các trang API ----------
async function overview(env) {
  const [workflows, commits] = await Promise.all([
    gh(env, '/actions/workflows?per_page=100'),
    gh(env, '/commits?sha=main&per_page=8'),
  ]);
  const shown = workflows.workflows.filter((w) => w.path.startsWith('.github/workflows/') && !HIDDEN.has(w.path.split('/').pop()));
  // Lần chạy gần nhất của từng việc (mỗi việc 1 lần gọi, chạy song song; Worker miễn phí cho 50 lần gọi mỗi yêu cầu)
  const lastRuns = await Promise.all(shown.map((w) => gh(env, `/actions/workflows/${w.id}/runs?per_page=1`).then((r) => r.workflow_runs[0] || null, () => null)));
  const head = commits[0]?.sha;
  const [checks, nhac] = await Promise.all([
    head ? gh(env, `/commits/${head}/check-runs?per_page=20`) : { check_runs: [] },
    env.CHAT_KV ? env.CHAT_KV.get('nhac-gio:last', 'json') : null,
  ]);
  const file = (p) => p.split('/').pop();
  const vn = (at) => { const [h, mi] = at.split(':').map(Number); const t = (h * 60 + mi + 420) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  const jobs = shown.map((w, i) => {
    const last = lastRuns[i];
    const f = file(w.path);
    const sched = JOBS.filter((j) => j.file === f);
    return {
      file: f, name: w.name, state: w.state,
      schedule: sched.length ? `${sched.map((j) => vn(j.at)).join(', ')}${sched[0].days ? ' thứ Hai' : ' mỗi ngày'}` : '',
      runnable: f in RUNNABLE, inputs: RUNNABLE[f] || [],
      last: last ? { status: last.status, conclusion: last.conclusion, at: last.run_started_at || last.created_at, event: last.event, url: last.html_url } : null,
    };
  }).sort((a, b) => (b.runnable - a.runnable) || a.name.localeCompare(b.name, 'vi'));
  return {
    jobs,
    nhacGio: { coToken: !!env.GH_TOKEN, last: nhac },
    commits: commits.map((c) => ({ sha: c.sha.slice(0, 7), message: c.commit.message.split('\n')[0], author: c.commit.author?.name || '', at: c.commit.author?.date, url: c.html_url })),
    build: (checks.check_runs || []).map((c) => ({ name: c.name, status: c.status, conclusion: c.conclusion, url: c.details_url || c.html_url })),
  };
}

async function run(env, body) {
  const f = String(body?.file || '');
  if (!(f in RUNNABLE)) return fail(400, 'Việc này không chạy được từ trang quản trị.');
  const inputs = {};
  for (const k of RUNNABLE[f]) if (body.inputs?.[k]) inputs[k] = String(body.inputs[k]).slice(0, 100);
  if (inputs.slug && !SLUG.test(inputs.slug)) return fail(400, 'Slug bài không hợp lệ.');
  await gh(env, `/actions/workflows/${f}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs }) });
  return json({ ok: true });
}

const POSTS_QUERY = `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) {
  posts: object(expression: "main:${DIR}") { ... on Tree { entries { name oid object { ... on Blob { text } } } } }
  imgs: object(expression: "main:public/img/blog") { ... on Tree { entries { name object { ... on Tree { entries { name } } } } } }
} }`;
async function posts(env) {
  const [owner, name] = REPO.split('/');
  const [d, m] = await Promise.all([graphql(env, POSTS_QUERY, { owner, name }), meta(env)]);
  const withImages = new Set((d.repository.imgs?.entries || []).filter((e) => e.object?.entries?.some((x) => x.name === 'anh.json')).map((e) => e.name));
  const list = (d.repository.posts?.entries || []).filter((e) => e.name.endsWith('.md') && !e.name.startsWith('_')).map((e) => {
    const slug = e.name.replace(/\.md$/, '');
    const { post, errors } = analyse(e.object?.text || '', slug, { ...m, images: { ...m.images, [slug]: withImages.has(slug) ? (m.images?.[slug] || { items: [] }) : null } });
    if (!post) return { slug, title: slug, errors, flags: [] };
    return {
      slug, title: String(post.title || slug), category: post.category, categoryLabel: CATEGORIES[post.category] || '',
      draft: !!post.draft, date: String(post.date || ''), updated: String(post.updated || post.date || ''), reviewed: String(post.reviewed || ''),
      words: post.words, descriptionLength: String(post.description || '').length, faq: post.faq.length,
      flags: flags(post), errors,
    };
  });
  list.sort((a, b) => b.updated.localeCompare(a.updated));
  return json({ posts: list });
}

const path = (slug) => `${DIR}/${slug}.md`;
async function readPost(env, slug, ref) {
  const d = await gh(env, `/contents/${path(slug)}?ref=${encodeURIComponent(ref || 'main')}`);
  return { raw: fromB64(d.content), sha: d.sha };
}
// Phần soạn được ở trang quản trị. Khóa khác trong phần đầu (anh, keyword…) giữ nguyên.
const FIELDS = ['title', 'category', 'description', 'summary', 'tool', 'cars', 'faq'];
export function editable(raw) {
  const parts = splitPost(raw) || { front: '', body: raw };
  const front = parseYaml(parts.front) || {};
  return {
    title: String(front.title || ''), category: front.category || '', description: String(front.description || ''),
    summary: String(front.summary || ''), tool: front.tool || '', cars: front.cars || [],
    faq: (front.faq || []).map((x) => ({ q: String(x?.q || ''), a: String(x?.a || '') })),
    draft: !!front.draft, date: String(front.date || ''), updated: String(front.updated || ''), reviewed: String(front.reviewed || ''),
    anh: Array.isArray(front.anh) ? front.anh.map((a) => ({ alt: String(a?.alt || ''), chu_thich: String(a?.chu_thich || '') })) : [], body: parts.body.replace(/^\n/, ''),
  };
}

// Ghép bài mới từ bản cũ + phần đã soạn. action: draft (lưu nháp) | publish (đăng/cập nhật) | hide (ẩn = về nháp)
export function compose(oldRaw, input, action, now = vnNow()) {
  const parts = oldRaw ? splitPost(oldRaw) : null;
  const doc = parts ? parseDocument(parts.front) : new Document({});
  if (doc.errors?.length) throw new Error('Phần đầu bài cũ sai cú pháp YAML, sửa trên GitHub trước.');
  if (!doc.contents) doc.contents = doc.createNode({});
  const wasDraft = !parts || !!doc.get('draft');
  const clean = {
    title: String(input.title || '').trim(),
    category: String(input.category || ''),
    description: String(input.description || '').trim(),
    summary: String(input.summary || '').trim(),
    tool: String(input.tool || ''),
    cars: [...new Set((Array.isArray(input.cars) ? input.cars : []).map(String).filter(Boolean))],
    faq: (Array.isArray(input.faq) ? input.faq : []).map((x) => ({ q: String(x?.q || '').trim(), a: String(x?.a || '').trim() })).filter((x) => x.q || x.a),
  };
  for (const k of FIELDS) {
    const v = clean[k];
    if (v === '' || (Array.isArray(v) && !v.length)) {
      // Để trống thì bỏ khóa; khóa vốn đã rỗng (cars: []) thì giữ nguyên cho khỏi đổi file
      const cur = doc.get(k);
      if (!(cur === '' || (cur?.items && !cur.items.length))) doc.delete(k);
    }
    else if (k === 'cars') { const n = doc.createNode(v); n.flow = true; doc.set(k, n); }
    else doc.set(k, v);
  }
  if (!parts) {
    // Bài mới: đặt ngày, các khóa lên đầu theo thứ tự quen thuộc
    const fresh = new Document({});
    fresh.contents = fresh.createNode({});
    fresh.set('title', clean.title);
    for (const k of ['description']) if (doc.has(k)) fresh.set(k, doc.get(k));
    fresh.set('date', now);
    for (const k of ['category', 'tool']) if (doc.has(k)) fresh.set(k, doc.get(k));
    if (doc.has('cars')) fresh.set('cars', doc.get('cars', true));
    for (const k of ['summary', 'faq']) if (doc.has(k)) fresh.set(k, doc.get(k, true));
    return finish(fresh, input.body, action, true, now);
  }
  return finish(doc, input.body, action, wasDraft, now);
}
function finish(doc, body, action, wasDraft, now) {
  const today = now.slice(0, 10);
  if (action === 'publish') {
    if (wasDraft) { doc.set('date', now); doc.delete('updated'); } else doc.set('updated', now);
    doc.set('reviewed', today);
    doc.delete('draft');
  } else {
    doc.set('draft', true);
  }
  const front = doc.toString({ lineWidth: 0 }).replace(/\n+$/, '');
  return `---\n${front}\n---\n${String(body || '').replace(/\r\n/g, '\n').replace(/^\n+/, '').replace(/\s*$/, '\n')}`;
}

async function savePost(env, body) {
  const action = String(body?.action || '');
  if (!['draft', 'publish', 'hide'].includes(action)) return fail(400, 'Thao tác không hợp lệ.');
  const input = body.post || {};
  const isNew = !body.slug;
  const slug = isNew ? slugify(String(body.newSlug || input.title || '')).slice(0, 80).replace(/-$/, '') : String(body.slug);
  if (!SLUG.test(slug)) return fail(400, 'Đường dẫn bài (slug) chỉ gồm chữ thường không dấu, số và dấu gạch ngang.');
  const m = await meta(env);
  let old = null;
  if (!isNew) {
    old = await readPost(env, slug);
    if (body.sha && body.sha !== old.sha) return fail(409, 'Bài vừa được sửa ở nơi khác. Tải lại bài để xem bản mới rồi sửa tiếp.');
  } else {
    const exists = await gh(env, `/contents/${path(slug)}?ref=main`).then(() => true, (e) => (e.status === 404 ? false : Promise.reject(e)));
    if (exists) return fail(409, `Đã có bài với đường dẫn /blog/${slug}. Đổi tiêu đề hoặc đường dẫn.`);
  }
  let raw;
  try {
    raw = action === 'hide' ? compose(old.raw, editable(old.raw), 'hide') : compose(old?.raw || null, input, action);
  } catch (e) { return fail(422, e.message, { errors: [e.message] }); }
  const { errors } = analyse(raw, slug, m, { strict: action === 'publish' });
  if (errors.length) return fail(422, 'Bài chưa đạt, chưa lưu.', { errors });
  const title = String(parseYaml(splitPost(raw).front)?.title || slug);
  const verb = { draft: isNew ? 'Viết nháp' : 'Lưu nháp', publish: old && !editable(old.raw).draft ? 'Sửa bài' : 'Đăng bài', hide: 'Ẩn bài' }[action];
  const restored = body.restoredFrom ? ` (khôi phục từ ${String(body.restoredFrom).slice(0, 7)})` : '';
  const put = await gh(env, `/contents/${path(slug)}`, {
    method: 'PUT',
    body: JSON.stringify({ message: `${verb}: ${title}${restored}\n\nLưu từ trang quản trị.`, content: toB64(raw), branch: 'main', ...(old ? { sha: old.sha } : {}) }),
  }).catch((e) => { if (e.status === 409 || e.status === 422) throw new GhError(409, 'Bài vừa được sửa ở nơi khác. Tải lại bài để xem bản mới rồi sửa tiếp.'); throw e; });
  return json({ ok: true, slug, sha: put.content.sha, commit: put.commit.sha.slice(0, 7), post: editable(raw) });
}

async function history(env, slug) {
  const list = await gh(env, `/commits?sha=main&path=${encodeURIComponent(path(slug))}&per_page=30`);
  return json({ versions: list.map((c) => ({ sha: c.sha, short: c.sha.slice(0, 7), message: c.commit.message.split('\n')[0], author: c.commit.author?.name || '', at: c.commit.author?.date, url: c.html_url })) });
}

export async function admin(request, env) {
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api\/admin\/?/, '');
  const auth = await verifyAccess(request, env);
  if (auth.error) return fail(auth.status, auth.error);
  // Chống gửi lệnh từ trang khác (CSRF): lệnh ghi phải là JSON kèm header X-Admin, cùng nguồn
  if (request.method !== 'GET') {
    const origin = request.headers.get('origin');
    if (request.headers.get('x-admin') !== '1' || !String(request.headers.get('content-type')).startsWith('application/json') || (origin && origin !== url.origin)) return fail(403, 'Yêu cầu không hợp lệ.');
  }
  if (route === 'me') return json({ email: auth.email, coToken: !!env.GH_TOKEN, repo: REPO });
  if (!env.GH_TOKEN) return fail(503, 'Chưa có GH_TOKEN: chưa đọc, ghi được GitHub.');
  const slug = url.searchParams.get('slug') || '';
  if (slug && !SLUG.test(slug)) return fail(400, 'Slug không hợp lệ.');
  try {
    if (route === 'overview' && request.method === 'GET') return json(await overview(env));
    if (route === 'run' && request.method === 'POST') return await run(env, await request.json());
    if (route === 'posts' && request.method === 'GET') return await posts(env);
    if (route === 'post' && request.method === 'GET' && slug) {
      const ref = url.searchParams.get('ref') || 'main';
      if (!/^(main|[0-9a-f]{7,40})$/.test(ref)) return fail(400, 'Phiên bản không hợp lệ.');
      const { raw, sha } = await readPost(env, slug, ref);
      return json({ slug, sha, post: editable(raw) });
    }
    if (route === 'post' && request.method === 'PUT') return await savePost(env, await request.json());
    if (route === 'history' && request.method === 'GET' && slug) return await history(env, slug);
    return fail(404, 'Không có');
  } catch (e) {
    if (e instanceof GhError) return fail(e.status === 404 ? 404 : e.status === 409 ? 409 : 502, e.message);
    console.log('admin lỗi', e?.stack || e);
    return fail(500, 'Lỗi máy chủ.');
  }
}

export { CATEGORIES, TOOLS };
