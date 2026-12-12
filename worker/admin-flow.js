// Trang quản trị, giai đoạn 2: tình trạng bản dựng, chuyển hướng 301 khi xoá bài, hẹn giờ đăng, kế hoạch bài.
// Lịch đăng và kế hoạch lưu ở Cloudflare KV (CHAT_KV), không nằm trong repo: không tạo commit mỗi lần đổi.
import { gh, json, fail, SLUG, GhError, readText, toB64, vnNow } from './admin-core.js';

const dec = (s) => String(s || '').split('\n')[0];
const short = (s, n = 400) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

// ---------- 7. Tình trạng bản dựng ----------
const BAD = new Set(['failure', 'timed_out', 'cancelled', 'action_required', 'startup_failure']);
// Mã commit web đang chạy: dist/ban-dung.txt do bản build ghi
async function liveSha(env) {
  try {
    const r = await env.ASSETS.fetch(new Request('https://assets.local/ban-dung.txt'));
    const t = r.ok ? (await r.text()).trim() : '';
    return /^[0-9a-f]{7,40}$/.test(t) ? t : null;
  } catch { return null; }
}

// Gộp dữ liệu GitHub thành tình trạng: ok | building | failed (thuần, có test)
export function buildState(head, checks, live, compare) {
  const failed = checks.filter((c) => c.status === 'completed' && BAD.has(c.conclusion));
  const pending = checks.filter((c) => c.status !== 'completed');
  const onWeb = !!live && head.sha.startsWith(live);
  return {
    state: failed.length ? 'failed' : pending.length ? 'building' : 'ok',
    head: { sha: head.sha.slice(0, 7), message: dec(head.commit?.message), at: head.commit?.author?.date, url: head.html_url },
    failed: failed.map((c) => ({ name: c.name, url: c.details_url || c.html_url, title: short(c.output?.title, 160), summary: short(c.output?.summary) })),
    pending: pending.map((c) => c.name),
    onWeb,
    live: live ? {
      sha: live.slice(0, 7),
      message: compare?.base_commit ? dec(compare.base_commit.commit?.message) : '',
      at: compare?.base_commit?.commit?.author?.date || null,
    } : null,
    behind: onWeb ? 0 : (compare?.ahead_by ?? null),
  };
}

export async function buildStatus(env) {
  const [commits, live] = await Promise.all([gh(env, '/commits?sha=main&per_page=1'), liveSha(env)]);
  const head = commits[0];
  if (!head) return { state: 'ok', failed: [], pending: [], onWeb: true, behind: 0 };
  const sameAsLive = live && head.sha.startsWith(live);
  const [checks, compare] = await Promise.all([
    gh(env, `/commits/${head.sha}/check-runs?per_page=30`).then((r) => r.check_runs || []),
    live && !sameAsLive ? gh(env, `/compare/${live}...${head.sha}`).catch(() => null) : null,
  ]);
  return buildState(head, checks, live, compare);
}

// ---------- 8. Chuyển hướng 301 khi xoá bài ----------
export const REDIRECTS = 'public/_redirects';
const MARK = '# Bài đã xoá: trang quản trị tự thêm khi xoá bài, tự gỡ khi khôi phục (link cũ không bị lỗi 404)';
const lines = (text) => String(text || '').replace(/\r\n/g, '\n').replace(/\n+$/, '').split('\n');
const src = (line) => (/^\s*#/.test(line) || !line.trim() ? null : line.trim().split(/\s+/)[0]);

// Thêm "from to 301"; link cũ đang trỏ tới from thì trỏ thẳng tới to (không chuyển hướng 2 lần)
export const MARK_404 = '# Link lỗi 404: thêm từ trang quản trị (Lượt dùng → Link lỗi 404)';
export function addRedirect(text, from, to, mark = MARK) {
  const out = lines(text).filter((l) => src(l) !== from).map((l) => {
    const p = l.trim().split(/\s+/);
    return src(l) && p[1] === from ? [p[0], to, ...p.slice(2)].join(' ') : l;
  });
  const line = `${from} ${to} 301`;
  const i = out.indexOf(mark);
  if (i < 0) { out.push('', mark, line); return `${out.join('\n').replace(/^\n+/, '')}\n`; }
  // Thêm vào cuối mục của nó (trước dòng trống hoặc chú thích kế tiếp)
  let j = i + 1;
  while (j < out.length && out[j].trim() && !/^\s*#/.test(out[j])) j++;
  out.splice(j, 0, line);
  return `${out.join('\n').replace(/^\n+/, '')}\n`;
}
export function removeRedirect(text, from) {
  const out = lines(text).filter((l) => src(l) !== from);
  // Mục "Bài đã xoá" không còn dòng nào thì bỏ cả dòng chú thích
  const i = out.indexOf(MARK);
  if (i >= 0 && !out.slice(i + 1).some((l) => src(l))) out.splice(out[i - 1] === '' ? i - 1 : i, out[i - 1] === '' ? 2 : 1);
  return `${out.join('\n')}\n`;
}
export const hasRedirect = (text, from) => lines(text).some((l) => src(l) === from);

// Bài xoá thì chuyển về trang trụ cột của cụm chủ đề (cùng chủ đề, có bài liên quan); không rõ cụm thì về /blog
export function hubPathOf(front, m) {
  const hub = front?.cum || m.categoryHub?.[front?.category];
  return (hub && m.cumPaths?.[hub]) || '/blog';
}

// Bản _redirects sau khi đổi (null = không cần đổi). Dùng trong commit xoá/khôi phục/viết bài mới.
export async function redirectChange(env, ref, fn) {
  const cur = await readText(env, REDIRECTS, ref);
  const before = cur?.text || '';
  const after = fn(before);
  return after === before ? null : { path: REDIRECTS, content: toB64(after) };
}

// ---------- 9. Hẹn giờ đăng bài ----------
export const SCHEDULE_KEY = 'hen-dang';
export const SCHEDULE_MAX_DAYS = 90;
const AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/; // giờ Việt Nam, như ngày trong bài
const atMs = (at) => Date.parse(`${at}:00+07:00`);

export async function readSchedule(env) {
  return (await env.CHAT_KV?.get(SCHEDULE_KEY, 'json')) || {};
}
const writeSchedule = (env, s) => env.CHAT_KV.put(SCHEDULE_KEY, JSON.stringify(s));

// Kiểm tra giờ hẹn: trong tương lai (≥ 5 phút nữa) và không quá 90 ngày
export function checkAt(at, now = Date.now()) {
  if (!AT.test(String(at))) return 'Giờ hẹn không hợp lệ.';
  const t = atMs(at);
  if (!Number.isFinite(t)) return 'Giờ hẹn không hợp lệ.';
  if (t < now + 5 * 60e3) return 'Giờ hẹn phải sau bây giờ ít nhất 5 phút.';
  if (t > now + SCHEDULE_MAX_DAYS * 86400e3) return `Chỉ hẹn trước tối đa ${SCHEDULE_MAX_DAYS} ngày.`;
  return null;
}
// Bài đến giờ đăng (thuần, có test)
export const dueSlugs = (s, now = Date.now()) => Object.entries(s).filter(([, v]) => !v.error && atMs(v.at) <= now).map(([k]) => k);

// deps: { readPost, analyse, compose, editable, meta, title } từ admin.js (tránh import vòng)
export async function scheduleRoute(route, request, env, auth, deps) {
  if (!['schedule', 'schedule/cancel'].includes(route)) return null;
  if (!env.CHAT_KV) return fail(503, 'Chưa gắn Cloudflare KV (CHAT_KV): chưa hẹn giờ được.');
  if (request.method === 'GET') return json({ items: await readSchedule(env) });
  const body = await request.json().catch(() => ({}));
  const slug = String(body.slug || '');
  if (!SLUG.test(slug)) return fail(400, 'Slug không hợp lệ.');
  const s = await readSchedule(env);
  if (route === 'schedule/cancel') {
    delete s[slug];
    await writeSchedule(env, s);
    return json({ ok: true, items: s });
  }
  const at = String(body.at || '');
  const bad = checkAt(at);
  if (bad) return fail(400, bad);
  const { raw } = await deps.readPost(env, slug);
  const post = deps.editable(raw);
  if (!post.draft) return fail(409, 'Bài này đang đăng rồi, không cần hẹn giờ.');
  // Kiểm tra như lúc bấm Đăng: chưa đạt thì báo ngay, không để tới giờ mới hỏng
  const m = await deps.meta(env);
  const { errors } = deps.analyse(deps.compose(raw, post, 'publish', at), slug, m, { strict: true });
  if (errors.length) return fail(422, 'Bài chưa đạt để đăng, chưa hẹn giờ được.', { errors });
  s[slug] = { at, title: post.title, by: auth.email || '', setAt: new Date().toISOString() };
  await writeSchedule(env, s);
  return json({ ok: true, items: s });
}

// Cloudflare gọi mỗi 5 phút (worker/index.js → scheduled): đăng các bài đã đến giờ hẹn
export async function publishDue(now, env, deps) {
  if (!env.GH_TOKEN || !env.CHAT_KV) return [];
  const s = await readSchedule(env);
  const due = dueSlugs(s, now.getTime());
  if (!due.length) return [];
  const out = [];
  const m = await deps.meta(env);
  for (const slug of due) {
    try {
      const old = await deps.readPost(env, slug);
      const post = deps.editable(old.raw);
      if (!post.draft) { delete s[slug]; out.push({ slug, result: 'đã đăng từ trước' }); continue; }
      const raw = deps.compose(old.raw, post, 'publish', vnNow(now.getTime()));
      const { errors } = deps.analyse(raw, slug, m, { strict: true });
      if (errors.length) { s[slug] = { ...s[slug], error: errors.slice(0, 3).join(' · ') }; out.push({ slug, result: 'bài chưa đạt' }); continue; }
      await gh(env, `/contents/content/blog/${slug}.md`, {
        method: 'PUT',
        body: JSON.stringify({ message: `Đăng bài theo lịch: ${post.title || slug}\n\nHẹn giờ ${s[slug].at} từ trang quản trị.`, content: toB64(raw), branch: 'main', sha: old.sha }),
      });
      delete s[slug];
      out.push({ slug, result: 'đã đăng' });
    } catch (e) {
      // Không thấy bài (đã xoá) thì bỏ lịch; lỗi khác giữ lại, 5 phút sau thử lại
      if (e instanceof GhError && e.status === 404) { delete s[slug]; out.push({ slug, result: 'không còn bài' }); }
      else out.push({ slug, result: `lỗi: ${short(e.message, 120)}` });
    }
  }
  await writeSchedule(env, s);
  for (const o of out) console.log(`hen-dang: ${o.slug}: ${o.result}`);
  return out;
}

// ---------- 10. Kế hoạch bài ----------
export const PLAN_KEY = 'ke-hoach';
export const PLAN_STATUS = { 'can-lam': 'Cần làm', 'dang-lam': 'Đang làm', xong: 'Xong', 'bo-qua': 'Bỏ qua' };
const PLAN_MAX = 300;
const cleanText = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

// Áp một thao tác lên danh sách (thuần, có test). Trả { items } hoặc { error }
export function planApply(items, op, now = new Date().toISOString()) {
  const list = Array.isArray(items) ? items.slice() : [];
  if (op.op === 'add') {
    const text = cleanText(op.text, 200);
    if (text.length < 3) return { error: 'Ghi ít nhất 3 ký tự.' };
    const slug = op.slug && SLUG.test(op.slug) ? op.slug : '';
    const kind = op.kind === 'seo' ? 'seo' : 'y-tuong';
    if (list.some((x) => x.text.toLowerCase() === text.toLowerCase() && x.status !== 'xong' && x.status !== 'bo-qua')) return { error: 'Việc này đã có trong kế hoạch.' };
    if (list.length >= PLAN_MAX) return { error: `Kế hoạch tối đa ${PLAN_MAX} việc. Xoá bớt việc đã xong.` };
    const id = `${Date.parse(now).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const stats = op.stats && typeof op.stats === 'object' ? { position: Number(op.stats.position) || null, impressions: Number(op.stats.impressions) || 0, clicks: Number(op.stats.clicks) || 0 } : null;
    list.unshift({ id, kind, text, slug, note: cleanText(op.note, 500), status: 'can-lam', stats, at: now, updated: now });
    return { items: list };
  }
  const i = list.findIndex((x) => x.id === op.id);
  if (i < 0) return { error: 'Không thấy việc này (có thể vừa bị xoá).' };
  if (op.op === 'remove') { list.splice(i, 1); return { items: list }; }
  if (op.op === 'update') {
    const next = { ...list[i], updated: now };
    if (op.status !== undefined) { if (!(op.status in PLAN_STATUS)) return { error: 'Trạng thái không hợp lệ.' }; next.status = op.status; }
    if (op.note !== undefined) next.note = cleanText(op.note, 500);
    if (op.slug !== undefined) next.slug = op.slug && SLUG.test(op.slug) ? op.slug : '';
    list[i] = next;
    return { items: list };
  }
  return { error: 'Thao tác không hợp lệ.' };
}

export async function planRoute(route, request, env) {
  if (route !== 'plan') return null;
  if (!env.CHAT_KV) return fail(503, 'Chưa gắn Cloudflare KV (CHAT_KV): chưa lưu kế hoạch được.');
  const items = (await env.CHAT_KV.get(PLAN_KEY, 'json')) || [];
  if (request.method === 'GET') return json({ items, statuses: PLAN_STATUS });
  const r = planApply(items, await request.json().catch(() => ({})));
  if (r.error) return fail(400, r.error);
  await env.CHAT_KV.put(PLAN_KEY, JSON.stringify(r.items));
  return json({ items: r.items, statuses: PLAN_STATUS });
}
