// API trang quản trị (/api/admin/*). Chạy trong Cloudflare Worker.
// Đăng nhập: Cloudflare Access (mã gửi qua email) chặn /admin và /api/admin trước khi tới đây;
// worker kiểm tra lại chữ ký thẻ Access (Cf-Access-Jwt-Assertion), thiếu cấu hình thì từ chối hết (không mở cửa).
// Ghi bài: qua GitHub (GH_TOKEN), mỗi lần lưu là một commit vào main → Cloudflare tự build lại web.
// Chỉ ghi được bài (content/blog/<slug>.md), ảnh bài (public/img/blog/<slug>/) và số liệu (data/xe.json, data/xang.json,
// data/lich-su-xang.json). Xoá bài = một commit xoá bài + ảnh, khôi phục lại được từ bản trước commit đó.
//
// Cấu hình (Cloudflare → Worker nuoixe → Settings → Variables and Secrets):
//   ACCESS_TEAM  tên miền nhóm Access, vd. ten-nhom.cloudflareaccess.com
//   ACCESS_AUD   mã Application Audience (AUD) của ứng dụng Access bảo vệ /admin
//   ADMIN_EMAILS (tùy chọn) các email được vào, cách nhau bằng dấu phẩy
//   GH_TOKEN     token GitHub fine-grained, chỉ repo nuoixe: Actions read/write, Contents read/write
//   GSC_*        (tùy chọn) Search Console cho trang Hiệu quả, xem worker/admin-seo.js
import { parse as parseYaml, parseDocument, Document } from 'yaml';
import {
  fillSafe, unknownKeys, splitPost, cleanPasted, autoDescription, guessCategory, validate, slugify, render, placeImages,
  postImages, checkPost, dropImageRef, auditText, CATEGORIES, TOOLS,
} from '../app/models/blog.rules.js';
import { REPO, JOBS } from './nhac-gio.js';
import {
  json, fail, GhError, gh, tokenInfo, graphql, toB64, fromB64, meta, vnNow, SLUG, mainHead, commitFiles, readText, listDir, commitInfo, sign,
} from './admin-core.js';
import { logRoute } from './admin-log.js';
import { botRoute } from './bot-viec.js';
import { noiDungRoute } from './admin-noidung.js';
import { actionsRoute } from './admin-actions.js';
import { dataRoute } from './admin-data.js';
import { seoRoute } from './admin-seo.js';
import { luotRoute } from './admin-luot.js';
import { zaloConnect } from './zalo.js';
import {
  buildStatus, addRedirect, removeRedirect, hasRedirect, hubPathOf, redirectChange, REDIRECTS, scheduleRoute, planRoute,
  readSchedule, SCHEDULE_KEY, publishDue,
} from './admin-flow.js';

export { resetMetaCache, vnNow } from './admin-core.js';

const DIR = 'content/blog';
// Việc được bấm chạy lại từ trang quản trị (file workflow → input được phép gửi)
export const RUNNABLE = {
  'cap-nhat-xang.yml': [],
  'cap-nhat-xe.yml': [],
  'cap-nhat-thong-so-o-to.yml': [],
  'tai-anh-o-to.yml': [],
  'cap-nhat-gia-o-to.yml': [],
  'cap-nhat-moc.yml': [],
  'anh-bai.yml': ['slug'],
  'tu-khoa.yml': [],
};
// Việc không hiện ở trang quản trị
const HIDDEN = new Set(['viet-nhap.yml']);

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

// Tóm tắt một bài cho danh sách. Tính sẵn lúc build (dist/admin/meta.json → posts) cho mọi bài;
// worker chỉ đọc và tính lại bài nào đã đổi sau bản build (so sha của tệp trong git).
export function summarize(raw, slug, m) {
  const { post, errors } = analyse(raw, slug, { ...m, images: { ...m.images, [slug]: m.images?.[slug] || { items: [] } } });
  if (!post) return { slug, title: slug, errors };
  return {
    slug, title: String(post.title || slug), category: post.category, categoryLabel: CATEGORIES[post.category] || '',
    draft: !!post.draft, date: String(post.date || ''), updated: String(post.updated || post.date || ''), reviewed: String(post.reviewed || ''),
    words: post.words, descriptionLength: String(post.description || '').length, faq: post.faq.length,
    anhCount: Array.isArray(post.anh) ? post.anh.length : 0, errors, ...auditText(raw),
  };
}

// Cờ nhắc việc cho danh sách bài (từ bản tóm tắt; imagesMissing: bài ghi ảnh mà chưa có anh.json)
const STALE_DAYS = 180;
export function flags(s, now = Date.now()) {
  const f = [];
  if (!s.anhCount || s.imagesMissing) f.push({ key: 'anh', label: s.imagesMissing ? 'Ảnh chưa tải' : 'Chưa có ảnh' });
  if ((s.descriptionLength || 0) < 120) f.push({ key: 'mota', label: 'Mô tả ngắn' });
  if (!s.faq) f.push({ key: 'faq', label: 'Chưa có hỏi đáp' });
  const seen = Date.parse(String(s.reviewed || s.updated || s.date).slice(0, 10));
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
      last: last ? { id: last.id, status: last.status, conclusion: last.conclusion, at: last.run_started_at || last.created_at, event: last.event, url: last.html_url } : null,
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
  posts: object(expression: "main:${DIR}") { ... on Tree { entries { name oid } } }
  imgs: object(expression: "main:public/img/blog") { ... on Tree { entries { name object { ... on Tree { entries { name } } } } } }
} }`;
// Đọc nội dung các bài đã đổi sau bản build (một lần gọi cho tất cả)
async function postTexts(env, names) {
  if (!names.length) return {};
  const [owner, name] = REPO.split('/');
  const q = `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) {
${names.map((n, i) => `  f${i}: object(expression: ${JSON.stringify(`main:${DIR}/${n}`)}) { ... on Blob { text } }`).join('\n')}
} }`;
  const d = await graphql(env, q, { owner, name });
  return Object.fromEntries(names.map((n, i) => [n, d.repository[`f${i}`]?.text || '']));
}
async function posts(env) {
  const [owner, name] = REPO.split('/');
  const [d, m] = await Promise.all([graphql(env, POSTS_QUERY, { owner, name }), meta(env)]);
  const withImages = new Set((d.repository.imgs?.entries || []).filter((e) => e.object?.entries?.some((x) => x.name === 'anh.json')).map((e) => e.name));
  const entries = (d.repository.posts?.entries || []).filter((e) => e.name.endsWith('.md') && !e.name.startsWith('_'));
  const built = m.posts || {};
  const changed = entries.filter((e) => built[e.name.replace(/\.md$/, '')]?.sha !== e.oid).map((e) => e.name);
  const texts = await postTexts(env, changed);
  const list = entries.map((e) => {
    const slug = e.name.replace(/\.md$/, '');
    const s = e.name in texts ? summarize(texts[e.name], slug, m) : built[slug];
    const { sha, ...rest } = s;
    const item = { ...rest, imagesMissing: rest.anhCount > 0 && !withImages.has(slug), fresh: e.name in texts };
    return { ...item, flags: rest.category ? flags(item) : [] };
  });
  list.sort((a, b) => String(b.updated || '').localeCompare(String(a.updated || '')));
  return json({ posts: list, deleted: await deletedPosts(env, list.map((p) => p.slug)) });
}

const path = (slug) => `${DIR}/${slug}.md`;
async function readPost(env, slug, ref) {
  const d = await gh(env, `/contents/${path(slug)}?ref=${encodeURIComponent(ref || 'main')}`);
  return { raw: fromB64(d.content), sha: d.sha };
}
// Phần soạn được ở trang quản trị. Khóa khác trong phần đầu (anh, keyword…) giữ nguyên.
const FIELDS = ['title', 'category', 'description', 'summary', 'trai_nghiem', 'tool', 'cars', 'faq'];
export function editable(raw) {
  const parts = splitPost(raw) || { front: '', body: raw };
  const front = parseYaml(parts.front) || {};
  return {
    title: String(front.title || ''), category: front.category || '', description: String(front.description || ''),
    summary: String(front.summary || ''), trai_nghiem: String(front.trai_nghiem || ''), tool: front.tool || '', cars: front.cars || [],
    faq: (front.faq || []).map((x) => ({ q: String(x?.q || ''), a: String(x?.a || '') })),
    draft: !!front.draft, tu_viet: !!front.tu_viet, date: String(front.date || ''), updated: String(front.updated || ''), reviewed: String(front.reviewed || ''),
    anh: Array.isArray(front.anh) ? front.anh.map((a) => ({ alt: String(a?.alt || ''), chu_thich: String(a?.chu_thich || ''), from: a?.tai_len ? 'tai-len' : 'commons' })) : [], body: parts.body.replace(/^\n/, ''),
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
    trai_nghiem: String(input.trai_nghiem || '').trim(),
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
    fresh.set('tu_viet', true); // bài admin tự viết: đăng không qua bộ luật bài AI
    for (const k of ['description']) if (doc.has(k)) fresh.set(k, doc.get(k));
    fresh.set('date', now);
    for (const k of ['category', 'tool']) if (doc.has(k)) fresh.set(k, doc.get(k));
    if (doc.has('cars')) fresh.set('cars', doc.get('cars', true));
    for (const k of ['summary', 'trai_nghiem', 'faq']) if (doc.has(k)) fresh.set(k, doc.get(k, true));
    return finish(fresh, input.body, action, true, now);
  }
  return finish(doc, input.body, action, wasDraft, now);
}
function finish(doc, body, action, wasDraft, now) {
  const today = now.slice(0, 10);
  // Sửa bài giữ ngày đăng gốc (chủ web 14/12): không ghi updated, ngày xem lại nằm ở reviewed
  doc.delete('updated');
  if (action === 'publish') {
    if (wasDraft) doc.set('date', now);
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
  const message = `${verb}: ${title}${restored}\n\nLưu từ trang quản trị.`;
  // Bài mới trùng đường dẫn một bài đã xoá: gỡ dòng chuyển hướng cũ cùng lúc, kẻo /blog/<slug> vẫn bị chuyển đi
  if (isNew && hasRedirect((await readText(env, REDIRECTS))?.text, `/blog/${slug}`)) {
    const head = await mainHead(env);
    const redir = await redirectChange(env, head, (t) => removeRedirect(t, `/blog/${slug}`));
    if (redir) {
      const c = await commitFiles(env, head, message, [{ path: path(slug), content: toB64(raw) }, redir]);
      const now = await readPost(env, slug, c);
      return json({ ok: true, slug, sha: now.sha, commit: c.slice(0, 7), post: editable(raw) });
    }
  }
  const put = await gh(env, `/contents/${path(slug)}`, {
    method: 'PUT',
    body: JSON.stringify({ message: sign(env, message), content: toB64(raw), branch: 'main', ...(old ? { sha: old.sha } : {}) }),
  }).catch((e) => { if (e.status === 409 || e.status === 422) throw new GhError(409, 'Bài vừa được sửa ở nơi khác. Tải lại bài để xem bản mới rồi sửa tiếp.'); throw e; });
  // Đăng tay bài đang hẹn giờ thì bỏ lịch hẹn
  if (action === 'publish') await unschedule(env, slug);
  return json({ ok: true, slug, sha: put.content.sha, commit: put.commit.sha.slice(0, 7), post: editable(raw) });
}

async function history(env, slug) {
  const list = await gh(env, `/commits?sha=main&path=${encodeURIComponent(path(slug))}&per_page=30`);
  return json({ versions: list.map((c) => ({ sha: c.sha, short: c.sha.slice(0, 7), message: c.commit.message.split('\n')[0], author: c.commit.author?.name || '', at: c.commit.author?.date, url: c.html_url })) });
}

// ---------- Xoá bài, khôi phục bài đã xoá ----------
const TEXTS_QUERY = `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) {
  posts: object(expression: "main:${DIR}") { ... on Tree { entries { name object { ... on Blob { text } } } } }
  cum: object(expression: "main:content/cum") { ... on Tree { entries { name object { ... on Blob { text } } } } }
} }`;
// Tệp nào đang dẫn link tới /blog/<slug> (xoá bài đó thì link hỏng, build báo lỗi)
export function linkingFiles(slug, files) {
  const re = new RegExp(`/blog/${slug}(?![a-z0-9-])`);
  return files.filter((f) => re.test(f.text)).map((f) => f.path);
}
const titleOf = (raw, slug) => { try { return String(parseYaml(splitPost(raw).front)?.title || slug); } catch { return slug; } };
const imgDir = (slug) => `public/img/blog/${slug}`;

async function deletePost(env, body) {
  const slug = String(body?.slug || '');
  if (!SLUG.test(slug)) return fail(400, 'Slug không hợp lệ.');
  const [owner, name] = REPO.split('/');
  const [m, head] = await Promise.all([meta(env), mainHead(env)]);
  const [post, texts, imgs] = await Promise.all([readText(env, path(slug), head), graphql(env, TEXTS_QUERY, { owner, name }), listDir(env, imgDir(slug), head)]);
  if (!post) return fail(404, 'Không thấy bài này (có thể đã bị xoá).');
  if (body.sha && body.sha !== post.sha) return fail(409, 'Bài vừa được sửa ở nơi khác. Tải lại rồi làm lại.');
  const files = [
    ...(texts.repository.posts?.entries || []).filter((e) => e.name !== `${slug}.md`).map((e) => ({ path: `${DIR}/${e.name}`, text: e.object?.text || '' })),
    ...(texts.repository.cum?.entries || []).map((e) => ({ path: `content/cum/${e.name}`, text: e.object?.text || '' })),
  ];
  const refs = [...linkingFiles(slug, files), ...(m.codeRefs?.[slug] || [])];
  if (refs.length) return fail(409, 'Chưa xoá được: còn trang dẫn link tới bài này. Bỏ link ở các trang dưới đây trước (hoặc ẩn bài thay vì xoá).', { refs });
  const title = titleOf(post.text, slug);
  // Link cũ /blog/<slug> chuyển 301 về trang trụ cột của cụm chủ đề (Google, người có link cũ không gặp trang 404)
  let front = {};
  try { front = parseYaml(splitPost(post.text)?.front || '') || {}; } catch {}
  const to = hubPathOf(front, m);
  const redir = await redirectChange(env, head, (t) => addRedirect(t, `/blog/${slug}`, to));
  const sha = await commitFiles(env, head, `Xoá bài: ${title}\n\nXoá từ trang quản trị. Link cũ chuyển 301 về ${to}.\nslug: ${slug}`, [
    { path: path(slug), delete: true }, ...imgs.map((f) => ({ path: f.path, delete: true })), ...(redir ? [redir] : []),
  ]);
  await unschedule(env, slug);
  return json({ ok: true, commit: sha.slice(0, 7), files: 1 + imgs.length, redirect: to });
}

// Bài đã xoá gần đây (từ lịch sử commit), trừ bài đã có lại
async function deletedPosts(env, existing) {
  const list = await gh(env, `/commits?sha=main&path=${DIR}&per_page=50`).catch(() => []);
  const seen = new Set(existing);
  const out = [];
  for (const c of list) {
    const info = commitInfo(c);
    const slug = info.body.match(/^slug: ([a-z0-9-]+)$/m)?.[1];
    if (!info.message.startsWith('Xoá bài: ') || !slug || seen.has(slug)) continue;
    seen.add(slug);
    out.push({ slug, title: info.message.slice('Xoá bài: '.length), at: info.at, author: info.author, sha: info.sha, url: info.url });
  }
  return out;
}

async function restorePost(env, body) {
  const sha = String(body?.commit || '');
  if (!/^[0-9a-f]{40}$/.test(sha)) return fail(400, 'Phiên bản không hợp lệ.');
  const c = await gh(env, `/commits/${sha}`);
  const info = commitInfo(c);
  const slug = info.body.match(/^slug: ([a-z0-9-]+)$/m)?.[1];
  if (!info.message.startsWith('Xoá bài: ') || !slug) return fail(400, 'Đây không phải lần xoá bài.');
  const parent = c.parents[0].sha;
  const [m, head] = await Promise.all([meta(env), mainHead(env)]);
  const [now, old, imgs] = await Promise.all([readText(env, path(slug), head), readText(env, path(slug), parent), listDir(env, imgDir(slug), parent)]);
  if (now) return fail(409, `Đã có bài ở /blog/${slug}, không khôi phục đè lên được.`);
  if (!old) return fail(404, 'Không thấy bản cũ của bài.');
  // Bài đang đăng mà nay không còn đạt kiểm tra build (vd. ô số, link đã đổi) thì khôi phục thành nháp
  let md = { path: path(slug), sha: old.sha };
  let asDraft = [];
  const { post, errors } = analyse(old.text, slug, m, { strict: true });
  if (post && !post.draft && errors.length) {
    md = { path: path(slug), content: toB64(compose(old.text, editable(old.text), 'hide')) };
    asDraft = errors;
  }
  const redir = await redirectChange(env, head, (t) => removeRedirect(t, `/blog/${slug}`));
  const done = await commitFiles(env, head, `Khôi phục bài: ${titleOf(old.text, slug)}\n\nKhôi phục từ trang quản trị (bản trước lần xoá ${sha.slice(0, 7)}).\nslug: ${slug}`, [
    md, ...imgs.map((f) => ({ path: f.path, sha: f.sha })), ...(redir ? [redir] : []),
  ]);
  return json({ ok: true, slug, commit: done.slice(0, 7), asDraft });
}

// ---------- Ảnh bài viết: tải lên từ máy, xoá ảnh ----------
// Trình duyệt đã cắt ảnh 3:2 rộng ≤ 1200px (JPEG) và làm bản WebP 480/800/1200. Worker chỉ kiểm tra rồi commit.
export const IMG_RULES = { max: 4, alt: [15, 125], minWidth: 800, maxBytes: 1.5e6, webp: [480, 800, 1200] };
const bytes = (b64, n) => { const s = String(b64).slice(0, Math.ceil(n / 3) * 4); try { return Uint8Array.from(atob(s), (x) => x.charCodeAt(0)); } catch { return new Uint8Array(); } };
const b64Size = (b64) => Math.floor(String(b64).length * 3 / 4);
// Kích thước ảnh JPEG đọc từ khối SOF
export function jpegSize(b64) {
  const b = bytes(b64, 65536);
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const mk = b[i + 1];
    const len = (b[i + 2] << 8) | b[i + 3];
    if (mk >= 0xc0 && mk <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mk)) return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
    i += 2 + len;
  }
  return null;
}
const isWebp = (b64) => { const b = bytes(b64, 12); return dec.decode(b.subarray(0, 4)) === 'RIFF' && dec.decode(b.subarray(8, 12)) === 'WEBP'; };
const webpName = (file, w) => file.replace(/\.jpe?g$/i, `-${w}.webp`);
const httpsUrl = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };

// Đọc bài + anh.json ở cùng một bản, kiểm tra ảnh trong bài khớp tệp ảnh
async function loadImages(env, slug, sha) {
  const head = await mainHead(env);
  const [post, man] = await Promise.all([readText(env, path(slug), head), readText(env, `${imgDir(slug)}/anh.json`, head)]);
  if (!post) throw new GhError(404, 'Không thấy bài. Bài mới thì bấm “Lưu nháp” trước rồi mới thêm ảnh.');
  if (sha && sha !== post.sha) throw new GhError(409, 'Bài vừa được sửa ở nơi khác. Tải lại bài rồi làm lại.');
  const parts = splitPost(post.text);
  const doc = parseDocument(parts.front);
  const manifest = man ? JSON.parse(man.text) : { cover: undefined, items: [] };
  const anh = doc.get('anh');
  const n = anh?.items?.length || 0;
  if ((manifest.items || []).length !== n) throw new GhError(409, 'Ảnh ghi trong bài chưa khớp tệp ảnh (ảnh Wikimedia chưa tải xong). Bấm “Lấy ảnh Wikimedia” cho bài này trước, đợi chạy xong rồi làm lại.');
  return { head, post, parts, doc, manifest, n };
}
// sha của tệp trong git (blob), để trình soạn khỏi phải tải lại bài sau khi ghi
export async function gitSha(text) {
  const data = enc.encode(text);
  const all = new Uint8Array([...enc.encode(`blob ${data.length}\0`), ...data]);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const joinPost = (doc, body) => `---\n${doc.toString({ lineWidth: 0 }).replace(/\n+$/, '')}\n---\n${body}`;
const manifestText = (m) => `${JSON.stringify(m, null, 2)}\n`;

async function addImage(env, body) {
  const slug = String(body?.slug || '');
  if (!SLUG.test(slug)) return fail(400, 'Slug không hợp lệ.');
  const alt = String(body.alt || '').trim(), cap = String(body.chu_thich || '').trim();
  const credit = String(body.credit || '').trim().slice(0, 150), source = String(body.source || '').trim(), license = String(body.license || '').trim().slice(0, 60);
  const errors = [];
  if (alt.length < IMG_RULES.alt[0] || alt.length > IMG_RULES.alt[1]) errors.push(`Mô tả ảnh (alt) cần ${IMG_RULES.alt[0]}–${IMG_RULES.alt[1]} ký tự, đang có ${alt.length}.`);
  if (!credit) errors.push('Cần ghi nguồn ảnh (ai chụp / của ai).');
  if (source && !httpsUrl(source)) errors.push('Link nguồn ảnh phải bắt đầu bằng https://');
  const jpg = String(body.image?.jpg || '');
  const size = jpegSize(jpg);
  if (!size) errors.push('Tệp ảnh không phải JPEG hợp lệ.');
  else if (size.width < IMG_RULES.minWidth) errors.push(`Ảnh rộng ${size.width}px, cần ít nhất ${IMG_RULES.minWidth}px.`);
  if (b64Size(jpg) > IMG_RULES.maxBytes) errors.push('Ảnh nặng quá 1,5 MB.');
  if (errors.length) return fail(422, errors[0], { errors });
  const { head, post, parts, doc, manifest, n } = await loadImages(env, slug, body.sha);
  if (n >= IMG_RULES.max) return fail(422, `Mỗi bài tối đa ${IMG_RULES.max} ảnh.`);
  const file = `tai-${crypto.randomUUID().slice(0, 8)}.jpg`;
  const webp = IMG_RULES.webp.filter((w) => w <= size.width && body.image.webp?.[w] && isWebp(body.image.webp[w]) && b64Size(body.image.webp[w]) <= IMG_RULES.maxBytes);
  manifest.items = [...(manifest.items || []), { file, width: size.width, height: size.height, webp, tai_len: true, credit, ...(source ? { source } : {}), ...(license ? { license } : {}) }];
  const entry = { tai_len: file, alt, ...(cap ? { chu_thich: cap } : {}) };
  if (n) doc.get('anh').items.push(doc.createNode(entry)); else doc.set('anh', [entry]);
  const raw = joinPost(doc, parts.body);
  const dir = imgDir(slug);
  await commitFiles(env, head, `Thêm ảnh: ${titleOf(raw, slug)}\n\nTải lên từ trang quản trị.`, [
    { path: path(slug), content: toB64(raw) },
    { path: `${dir}/anh.json`, content: toB64(manifestText(manifest)) },
    { path: `${dir}/${file}`, content: jpg },
    ...webp.map((w) => ({ path: `${dir}/${webpName(file, w)}`, content: body.image.webp[w] })),
  ]);
  return json({ ok: true, n: n + 1, sha: await gitSha(raw), post: editable(raw), images: manifest });
}

async function removeImage(env, body) {
  const slug = String(body?.slug || '');
  const k = Number(body?.n);
  if (!SLUG.test(slug) || !Number.isInteger(k) || k < 1) return fail(400, 'Thiếu bài hoặc số ảnh.');
  const { head, parts, doc, manifest, n } = await loadImages(env, slug, body.sha);
  if (k > n) return fail(404, `Bài không có ảnh ${k}.`);
  const item = manifest.items[k - 1];
  const dir = imgDir(slug);
  const del = [item.file, ...(item.webp || []).map((w) => webpName(item.file, w))];
  doc.get('anh').items.splice(k - 1, 1);
  if (!doc.get('anh').items.length) doc.delete('anh');
  manifest.items.splice(k - 1, 1);
  // Ảnh chia sẻ link (cover.jpg) làm từ ảnh 1: bỏ ảnh 1 thì bỏ luôn, chạy “Lấy ảnh Wikimedia” để làm lại
  if (k === 1 && manifest.cover) { del.push(manifest.cover); delete manifest.cover; }
  const raw = joinPost(doc, dropImageRef(parts.body, k));
  const keep = manifest.items.length;
  if (!keep) del.push('anh.json', ...(manifest.cover ? [manifest.cover] : []));
  await commitFiles(env, head, `Xoá ảnh ${k}: ${titleOf(raw, slug)}\n\nXoá từ trang quản trị.`, [
    { path: path(slug), content: toB64(raw) },
    ...(keep ? [{ path: `${dir}/anh.json`, content: toB64(manifestText(manifest)) }] : []),
    ...[...new Set(del)].map((f) => ({ path: `${dir}/${f}`, delete: true })),
  ]);
  return json({ ok: true, sha: await gitSha(raw), post: editable(raw), images: keep ? manifest : null });
}

async function unschedule(env, slug) {
  if (!env.CHAT_KV) return;
  try { const s = await readSchedule(env); if (s[slug]) { delete s[slug]; await env.CHAT_KV.put(SCHEDULE_KEY, JSON.stringify(s)); } } catch {}
}
// Hàm admin.js cho phần hẹn giờ (admin-flow.js không import ngược để tránh vòng)
export const flowDeps = { readPost, analyse, compose, editable, meta };
export const publishScheduled = (now, env) => publishDue(now, env, flowDeps);

// Token GitHub còn dùng được không, hết hạn khi nào (một lần gọi nhẹ tới repo)
async function tokenStatus(env) {
  try {
    await gh(env, '');
    return { ok: true, expires: tokenInfo().expires };
  } catch (e) {
    return { ok: false, error: e.message, status: e.status || 0 };
  }
}

export async function admin(request, env) {
  const url = new URL(request.url);
  const auth = await verifyAccess(request, env);
  if (auth.error) return fail(auth.status, auth.error);
  // Chống gửi lệnh từ trang khác (CSRF): lệnh ghi phải là JSON kèm header X-Admin, cùng nguồn
  if (request.method !== 'GET') {
    const origin = request.headers.get('origin');
    if (request.headers.get('x-admin') !== '1' || !String(request.headers.get('content-type')).startsWith('application/json') || (origin && origin !== url.origin)) return fail(403, 'Yêu cầu không hợp lệ.');
  }
  return adminRoute(request, env, url, auth);
}

// Gọi chức năng quản trị từ trong Worker (bot Zalo đã tự kiểm người gửi): bỏ qua bước đăng nhập Cloudflare Access.
// path như /api/admin/<path>; trả { status, data }
export async function adminCall(env, path, { method = 'GET', body } = {}) {
  const url = new URL(`https://camnangxeviet.com/api/admin/${path}`);
  const request = new Request(url, { method, ...(body ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } } : {}) });
  const r = await adminRoute(request, { ...env, VIA_BOT: '1' }, url, { email: 'zalo-bot' });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}

async function adminRoute(request, env, url, auth) {
  const route = url.pathname.replace(/^\/api\/admin\/?/, '');
  if (route === 'me') return json({ email: auth.email, coToken: !!env.GH_TOKEN, repo: REPO, token: env.GH_TOKEN ? await tokenStatus(env) : null });
  // Hiệu quả trên Google: không cần GitHub
  if (route === 'seo') {
    try { const r = await seoRoute(route, request, env); if (r) return r; } catch (e) { console.log('seo lỗi', e?.stack || e); return fail(500, 'Lỗi máy chủ.'); }
  }
  // Kế hoạch bài: chỉ dùng KV
  if (route === 'plan') {
    try { return await planRoute(route, request, env); } catch (e) { console.log('plan lỗi', e?.stack || e); return fail(500, 'Lỗi máy chủ.'); }
  }
  // Giao bot (Kế hoạch bài): KV + GitHub
  if (route.startsWith('bot/')) {
    try { return await botRoute(route, request, env, async () => (await meta(env)).posts || {}); } catch (e) {
      if (e instanceof GhError) return fail(e.status === 409 ? 409 : 502, e.message);
      console.log('bot lỗi', e?.stack || e); return fail(500, 'Lỗi máy chủ.');
    }
  }
  // Lượt dùng, link 404, sao lưu: Durable Object + KV (thêm chuyển hướng thì cần GitHub, tự kiểm trong luotRoute)
  try { const r = await luotRoute(route, request, env, url); if (r) return r; } catch (e) {
    if (e instanceof GhError) return fail(e.status === 409 ? 409 : 502, e.message);
    console.log('luot lỗi', e?.stack || e); return fail(500, 'Lỗi máy chủ.');
  }
  // Nối bot Zalo với web (setWebhook): mở một lần sau khi đặt ZALO_BOT_TOKEN, ZALO_WEBHOOK_SECRET
  if (route === 'zalo/ket-noi' && request.method === 'GET') {
    try { return json(await zaloConnect(env, url.origin)); } catch (e) { return fail(502, e.message); }
  }
  if (!env.GH_TOKEN) return fail(503, 'Chưa có GH_TOKEN: chưa đọc, ghi được GitHub.');
  const slug = url.searchParams.get('slug') || '';
  if (slug && !SLUG.test(slug)) return fail(400, 'Slug không hợp lệ.');
  try {
    if (route === 'overview' && request.method === 'GET') return json(await overview(env));
    if (route === 'build' && request.method === 'GET') return json(await buildStatus(env));
    const sch = await scheduleRoute(route, request, env, auth, flowDeps);
    if (sch) return sch;
    if (route === 'run' && request.method === 'POST') return await run(env, await request.json());
    if (route === 'posts' && request.method === 'GET') return await posts(env);
    if (route === 'post' && request.method === 'GET' && slug) {
      const ref = url.searchParams.get('ref') || 'main';
      if (!/^(main|[0-9a-f]{7,40}|nhap\/[a-z0-9-]+)$/.test(ref)) return fail(400, 'Phiên bản không hợp lệ.');
      const [{ raw, sha }, man] = await Promise.all([readPost(env, slug, ref), readText(env, `${imgDir(slug)}/anh.json`, ref).catch(() => null)]);
      return json({ slug, sha, post: editable(raw), images: man ? JSON.parse(man.text) : null });
    }
    if (route === 'post' && request.method === 'PUT') return await savePost(env, await request.json());
    if (route === 'history' && request.method === 'GET' && slug) return await history(env, slug);
    if (route === 'delete' && request.method === 'POST') return await deletePost(env, await request.json());
    if (route === 'restore' && request.method === 'POST') return await restorePost(env, await request.json());
    if (route === 'image' && request.method === 'POST') return await addImage(env, await request.json());
    if (route === 'image/remove' && request.method === 'POST') return await removeImage(env, await request.json());
    const ac = await actionsRoute(route, request, env);
    if (ac) return ac;
    const nd = await noiDungRoute(route, request, env);
    if (nd) return nd;
    const log = await logRoute(route, request, env, url);
    if (log) return log;
    const data = await dataRoute(route, request, env, url);
    if (data) return data;
    return fail(404, 'Không có');
  } catch (e) {
    if (e instanceof GhError) return fail(e.status === 404 ? 404 : e.status === 409 ? 409 : 502, e.message);
    console.log('admin lỗi', e?.stack || e);
    return fail(500, 'Lỗi máy chủ.');
  }
}

export { CATEGORIES, TOOLS };
