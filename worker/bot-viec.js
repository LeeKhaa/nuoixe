// Giao bot: việc trong Kế hoạch bài → GitHub Action viet-nhap.yml (Gemini/Groq) viết bài mới hoặc thêm đoạn cho bài cũ,
// lưu ở nhánh nhap/<…> (không lên web) → bot Zalo nhắn link xem trước → chủ web "duyệt N" / "từ chối N" (Zalo hoặc /admin).
// Hàng đợi nằm ngay trong việc của kế hoạch (trường bot), cron 5 phút chạy từng việc một.
import { gh, json, fail, readText, mainHead, commitFiles, toB64, SLUG } from './admin-core.js';
import { PLAN_KEY } from './admin-flow.js';
import { approve, slugify, guessCategory } from '../app/models/blog.rules.js';
import { send, SITE } from './zalo.js';
import { REPO } from './nhac-gio.js';

const WORKFLOW = 'viet-nhap.yml';
const SO = 'bot:so'; // số thứ tự việc giao bot (để nhắn "duyệt 12")
export const PER_DAY = 5; // giữ trong hạn mức miễn phí của Gemini/Groq
const WAIT_RUN = 40 * 60e3;
export const BOT_STATE = { cho: 'Chờ bot', lam: 'Bot đang làm', duyet: 'Chờ duyệt', xong: 'Đã đăng', 'tu-choi': 'Đã từ chối', loi: 'Lỗi' };
// ---------- Thống kê bot: mỗi lần chạy một dòng (KV, giữ 200 dòng gần nhất) ----------
const NK = 'bot:nhat-ky';
const NK_MAX = 200;
// Nhóm lỗi kiểm bài (chữ lỗi ở app/models/blog.check.js, scripts/sua-bai.js) để đếm
export const NHOM = [
  [/bài dài \d+ chữ|body \d+–\d+ chữ/, 'Độ dài bài'], [/số tự viết|số tiền tự viết/i, 'Số tự viết (không qua ô)'],
  [/link nội bộ|link/i, 'Link'], [/tiêu đề|title|heading/i, 'Tiêu đề'], [/mô tả|description|sapo|summary/i, 'Mô tả / sapo'],
  [/từ khóa|từ khoá/i, 'Từ khoá'], [/faq|câu hỏi/i, 'Câu hỏi thường gặp'], [/\{\{|ô /, 'Ô số sai'], [/JSON/, 'Sai định dạng'],
];
export const nhomLoi = (e) => (NHOM.find(([re]) => re.test(e)) || [0, 'Khác'])[1];
// Đọc nhật ký lần chạy GitHub: số lần thử, AI nào, lỗi của lần thử cuối (thuần, có test)
export function docLog(text) {
  const lines = String(text || '').split('\n').map((l) => l.replace(/^\S+Z /, ''));
  let tries = 0, provider = '', errors = [];
  for (const l of lines) {
    const m = l.match(/Lần (\d+) \(([^)]+)\): (đạt|\d+ lỗi)/);
    if (m) { tries = Number(m[1]); provider = m[2]; errors = []; continue; }
    const e = l.match(/^\s{4}- (.+)$/);
    if (e && tries) errors.push(e[1].trim());
  }
  return { tries, provider, errors: errors.slice(0, 10) };
}
async function runLog(env, run) {
  try {
    const jobs = await gh(env, `/actions/runs/${run.id}/jobs`);
    const id = jobs.jobs?.[0]?.id;
    if (!id) return {};
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/jobs/${id}/logs`, { headers: { authorization: `Bearer ${env.GH_TOKEN}`, 'user-agent': 'nuoixe-admin' } });
    return r.ok ? docLog(await r.text()) : {};
  } catch { return {}; }
}
async function ghiNhatKy(env, so, patch) {
  const list = (await env.CHAT_KV.get(NK, 'json')) || [];
  const i = list.findIndex((x) => x.so === so);
  if (i >= 0) list[i] = { ...list[i], ...patch }; else list.unshift({ so, ...patch });
  await env.CHAT_KV.put(NK, JSON.stringify(list.slice(0, NK_MAX)));
}
// Gom thống kê (thuần, có test)
export function thongKe(list) {
  const kq = { dat: 0, truot: 0, loi: 0, duyet: 0, 'tu-choi': 0 };
  const nhom = {};
  let tries = 0, ok = 0;
  for (const x of list) {
    kq[x.kq] = (kq[x.kq] || 0) + 1;
    if (x.duyet) kq[x.duyet] += 1;
    if (x.kq === 'dat' && x.tries) { tries += x.tries; ok += 1; }
    if (x.kq === 'truot') for (const g of new Set((x.errors || []).map(nhomLoi))) nhom[g] = (nhom[g] || 0) + 1;
  }
  return { kq, tbLanThu: ok ? Math.round((tries / ok) * 10) / 10 : null, nhom: Object.entries(nhom).sort((a, b) => b[1] - a[1]) };
}

const vnDay = (now) => new Date(now.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
const clean = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

const load = async (env) => (await env.CHAT_KV.get(PLAN_KEY, 'json')) || [];
const save = (env, items) => env.CHAT_KV.put(PLAN_KEY, JSON.stringify(items));
export const branchOf = (b) => `nhap/${b.loai === 'sua' ? `sua-${b.slug}` : b.slug}`;

// Kiểm yêu cầu giao bot (thuần, có test). Trả { bot } hoặc { error }
export function makeJob(item, body, posts = {}) {
  if (!item) return { error: 'Không thấy việc này (có thể vừa bị xoá).' };
  if (item.bot && ['cho', 'lam', 'duyet'].includes(item.bot.state)) return { error: 'Việc này đang giao bot rồi.' };
  const loai = body.loai === 'sua' ? 'sua' : 'viet';
  const key = clean(body.key || item.text, 100);
  if (key.length < 6) return { error: 'Từ khoá quá ngắn.' };
  if (loai === 'sua') {
    const slug = body.slug || item.slug;
    if (!slug || !SLUG.test(slug) || !posts[slug]) return { error: 'Chọn bài cần sửa.' };
    return { bot: { loai, key, slug, title: posts[slug].title, yeu_cau: clean(body.yeu_cau, 300) } };
  }
  const slug = slugify(key).slice(0, 80).replace(/-$/, '');
  if (posts[slug]) return { error: `Đã có bài /blog/${slug}. Đổi từ khoá hoặc chọn "Sửa bài cũ".` };
  const title = clean(body.title, 70);
  if (title && (title.length < 30 || title.length > 60)) return { error: 'Tiêu đề 30–60 ký tự (hoặc để trống cho bot tự đặt).' };
  const xe = clean(body.xe, 80).split(/\s+/).filter((x) => SLUG.test(x)).join(' ');
  return { bot: { loai, key, slug, title, xe, yeu_cau: clean(body.yeu_cau, 300) } };
}

// Tin Zalo khi có bản nháp chờ duyệt
export const tinDuyet = (b) => `📝 Bot viết xong ${b.loai === 'sua' ? 'đoạn thêm cho bài' : 'bài nháp'}, chờ duyệt (#${b.so})
${b.title || b.key}
Xem trước: ${SITE}/admin/#/duyet/${b.so}
Trả lời "duyệt ${b.so}" để đăng · "từ chối ${b.so}" để bỏ`;

async function deleteBranch(env, branch) {
  await gh(env, `/git/refs/heads/${branch}`, { method: 'DELETE' }).catch((e) => { if (e.status !== 404 && e.status !== 422) throw e; });
}

// Duyệt / từ chối việc số so. Trả { ok, text } (text: câu báo cho người bấm)
export async function decide(env, so, ok, now = new Date()) {
  const items = await load(env);
  const waiting = items.filter((x) => x.bot?.state === 'duyet');
  const it = so ? items.find((x) => x.bot?.so === Number(so)) : waiting.length === 1 ? waiting[0] : null;
  if (!it) return { ok: false, text: so ? `Không thấy việc #${so}.` : waiting.length ? `Có ${waiting.length} bài chờ duyệt, ghi kèm số: ${waiting.map((x) => `duyệt ${x.bot.so}`).join(', ')}.` : 'Không có bài nào chờ duyệt.' };
  const b = it.bot;
  if (b.state !== 'duyet') return { ok: false, text: `Việc #${b.so} đang ở trạng thái "${BOT_STATE[b.state]}", không duyệt được.` };
  const branch = branchOf(b);
  if (ok) {
    const path = `content/blog/${b.slug}.md`;
    const text = (await readText(env, path, branch))?.text;
    if (!text) return { ok: false, text: `Không thấy bản nháp trên nhánh ${branch} (có thể đã bị xoá).` };
    const vn = new Date(now.getTime() + 7 * 3600e3).toISOString();
    const out = b.loai === 'sua' ? text.replace(/^reviewed:.*$/m, `reviewed: ${vn.slice(0, 10)}`) : approve(text, vn.slice(0, 10), vn.slice(0, 16));
    if (!out) return { ok: false, text: 'Bản nháp không đúng dạng (thiếu draft: true).' };
    await commitFiles(env, await mainHead(env), `${b.loai === 'sua' ? 'Sửa bài' : 'Đăng bài'}: ${b.title || b.key}\n\nBot viết (giao từ Kế hoạch bài #${b.so}), chủ web đã duyệt.`, [{ path, content: toB64(out) }]);
  }
  await deleteBranch(env, branch);
  await ghiNhatKy(env, b.so, { duyet: ok ? 'duyet' : 'tu-choi' });
  // Đọc lại trước khi ghi: lúc commit có thể đã có thay đổi khác trong kế hoạch
  const fresh = await load(env);
  const j = fresh.findIndex((x) => x.id === it.id);
  if (j >= 0) fresh[j] = { ...fresh[j], status: ok ? 'xong' : 'can-lam', updated: now.toISOString(), bot: { ...fresh[j].bot, state: ok ? 'xong' : 'tu-choi', since: now.toISOString() } };
  await save(env, fresh);
  return { ok: true, text: ok ? `Đã duyệt #${b.so}. Vài phút nữa lên web:\n${SITE}/blog/${b.slug}` : `Đã từ chối #${b.so}, bản nháp đã xoá.` };
}

// /api/admin/bot/…: giao (POST), duyet (POST {so, ok}), viec?so= (GET)
export async function botRoute(route, request, env, posts) {
  if (!route.startsWith('bot/')) return null;
  if (!env.CHAT_KV) return fail(503, 'Chưa gắn Cloudflare KV (CHAT_KV).');
  const url = new URL(request.url);
  if (route === 'bot/thong-ke' && request.method === 'GET') {
    const list = (await env.CHAT_KV.get(NK, 'json')) || [];
    return json({ ...thongKe(list), list: list.slice(0, 30) });
  }
  // Bảng theo dõi ở Kế hoạch bài: trạng thái việc + mã lần chạy GitHub (đang chạy mà chưa ghi thì tìm và ghi luôn)
  if (route === 'bot/theo-doi' && request.method === 'GET') {
    const items = await load(env);
    const it = items.find((x) => x.bot?.so === Number(url.searchParams.get('so')));
    if (!it) return fail(404, 'Không thấy việc này.');
    let b = it.bot;
    if (b.state === 'lam' && !b.run && env.GH_TOKEN) {
      const created = new Date(Date.parse(b.since) - 2 * 60e3).toISOString().slice(0, 19);
      const r = await gh(env, `/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=20&created=${encodeURIComponent(`>=${created}Z`)}`).catch(() => null);
      const run = (r?.workflow_runs || []).find((x) => String(x.display_title || '').includes(`#${b.so}:`));
      if (run) { b = { ...b, run: run.html_url }; it.bot = b; await save(env, items); }
    }
    const runId = Number((String(b.run || '').match(/\/runs\/(\d+)/) || [])[1]) || null;
    const queue = items.filter((x) => x.bot?.state === 'cho').sort((x, y) => x.bot.at.localeCompare(y.bot.at)).map((x) => x.bot.so);
    return json({ item: it, runId, states: BOT_STATE, queue: queue.indexOf(b.so) + 1, busy: items.some((x) => x.bot?.state === 'lam' && x.bot.so !== b.so) });
  }
  if (route === 'bot/viec' && request.method === 'GET') {
    const it = (await load(env)).find((x) => x.bot?.so === Number(url.searchParams.get('so')));
    return it ? json({ item: it, branch: branchOf(it.bot), states: BOT_STATE }) : fail(404, 'Không thấy việc này.');
  }
  if (request.method !== 'POST') return fail(405, 'Sai phương thức.');
  const body = await request.json().catch(() => ({}));
  if (route === 'bot/giao') {
    if (!env.GH_TOKEN) return fail(503, 'Web chưa có GH_TOKEN nên chưa giao bot được.');
    const items = await load(env);
    const i = items.findIndex((x) => x.id === body.id);
    const r = makeJob(items[i], body, await posts());
    if (r.error) return fail(400, r.error);
    const so = Number((await env.CHAT_KV.get(SO)) || 0) + 1;
    await env.CHAT_KV.put(SO, String(so));
    const now = new Date().toISOString();
    items[i] = { ...items[i], status: 'dang-lam', updated: now, bot: { ...r.bot, so, state: 'cho', at: now, since: now } };
    await save(env, items);
    // Chạy luôn nếu bot đang rảnh, khỏi đợi cron 5 phút (bận hoặc hết lượt ngày thì cron làm sau)
    await botCron(new Date(), env).catch((e) => console.log('giao bot chạy ngay lỗi', e?.stack || e));
    return json({ items: await load(env), so });
  }
  if (route === 'bot/duyet') {
    if (!env.GH_TOKEN) return fail(503, 'Web chưa có GH_TOKEN.');
    const r = await decide(env, body.so, !!body.ok);
    return r.ok ? json({ text: r.text, items: await load(env) }) : fail(400, r.text);
  }
  return fail(404, 'Không có.');
}

// Cron 5 phút: theo dõi việc đang làm, xong thì nhắn Zalo; rảnh thì chạy việc chờ tiếp theo
export async function botCron(now, env) {
  if (!env.CHAT_KV || !env.GH_TOKEN) return null;
  const items = await load(env);
  const tell = (t) => (env.ZALO_BOT_TOKEN && env.ZALO_ADMIN_ID ? send(env, env.ZALO_ADMIN_ID, t).catch((e) => console.log('zalo gửi lỗi', e?.message)) : null);
  const set = async (id, patch) => {
    const fresh = await load(env);
    const j = fresh.findIndex((x) => x.id === id);
    if (j < 0) return;
    fresh[j] = { ...fresh[j], updated: now.toISOString(), bot: { ...fresh[j].bot, since: now.toISOString(), ...patch } };
    if (patch.state === 'loi') fresh[j].status = 'can-lam';
    await save(env, fresh);
    return fresh[j].bot;
  };
  const lam = items.find((x) => x.bot?.state === 'lam');
  if (lam) {
    const b = lam.bot;
    const created = new Date(Date.parse(b.since) - 2 * 60e3).toISOString().slice(0, 19);
    const r = await gh(env, `/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=20&created=${encodeURIComponent(`>=${created}Z`)}`).catch(() => null);
    const run = (r?.workflow_runs || []).find((x) => String(x.display_title || '').includes(`#${b.so}:`));
    if (run?.status === 'completed') {
      const log = await runLog(env, run);
      const base = { key: b.key, loai: b.loai, at: now.toISOString(), run: run.html_url, tries: log.tries || 0, provider: log.provider || '' };
      if (run.conclusion !== 'success') {
        // Có dòng "Lần N" = AI viết được nhưng trượt kiểm bài; không có = lỗi khác (mạng, khoá AI, build)
        const truot = !!log.tries;
        await ghiNhatKy(env, b.so, { ...base, kq: truot ? 'truot' : 'loi', errors: log.errors || [] });
        const why = truot && log.errors.length ? `bài chưa đạt kiểm tra:\n- ${log.errors.slice(0, 3).join('\n- ')}` : 'việc bị lỗi (không phải lỗi kiểm bài)';
        await set(lam.id, { state: 'loi', loi: truot ? `Chưa đạt kiểm tra: ${log.errors.slice(0, 3).join('; ')}` : 'Việc bị lỗi (không phải lỗi kiểm bài).', run: run.html_url });
        await tell(`Bot chưa làm được việc #${b.so} "${b.title || b.key}": ${why}\nGiao lại ở Kế hoạch bài. Chi tiết: ${run.html_url}`);
        return 'loi';
      }
      await ghiNhatKy(env, b.so, { ...base, kq: 'dat', errors: [] });
      const md = (await readText(env, `content/blog/${b.slug}.md`, branchOf(b)).catch(() => null))?.text;
      const title = (md?.match(/^title:\s*"?(.*?)"?\s*$/m) || [])[1] || b.title;
      const nb = await set(lam.id, { state: 'duyet', title, run: run.html_url });
      if (nb) await tell(tinDuyet(nb));
      return 'duyet';
    }
    if (now.getTime() - Date.parse(b.since) > WAIT_RUN) {
      await ghiNhatKy(env, b.so, { key: b.key, loai: b.loai, at: now.toISOString(), kq: 'loi', errors: ['Chạy quá 40 phút'] });
      await set(lam.id, { state: 'loi', loi: 'Chạy quá 40 phút.', run: run?.html_url || '' });
      await tell(`Việc #${b.so} "${b.title || b.key}" chạy quá 40 phút, đã dừng theo dõi. Xem tab Actions trên GitHub.`);
      return 'loi';
    }
    // Thấy lần chạy rồi thì ghi lại, để Kế hoạch bài mở bảng theo dõi đúng lần chạy
    if (run && !b.run) await set(lam.id, { run: run.html_url, since: b.since });
    return 'dang-lam';
  }
  const next = items.filter((x) => x.bot?.state === 'cho').sort((a, b) => a.bot.at.localeCompare(b.bot.at))[0];
  if (!next) return null;
  const dayKey = `bot:ngay:${vnDay(now)}`;
  const n = Number((await env.CHAT_KV.get(dayKey)) || 0);
  if (n >= PER_DAY) return 'het-luot';
  const b = next.bot;
  const category = guessCategory(`${b.title} ${b.key}`);
  // Yêu cầu thêm: ô trong hộp Giao bot, chưa ghi thì lấy ghi chú của việc (ghi chú sửa sau khi giao vẫn kịp nếu bot chưa chạy)
  const inputs = { tu_khoa: b.key, ma: `#${b.so}`, che_do: b.loai === 'sua' ? 'sua-bot' : 'nhap-bot', yeu_cau: clean(b.yeu_cau || next.note, 300) };
  if (b.loai === 'sua') inputs.bai = b.slug;
  else Object.assign(inputs, { tieu_de: b.title || '', chu_de: b.title || b.key, chuyen_muc: category, xe: b.xe || '', cong_cu: category === 'tra-gop' ? '/tra-gop-xe-may' : '/chi-phi-nuoi-xe' });
  await gh(env, `/actions/workflows/${WORKFLOW}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs }) });
  await env.CHAT_KV.put(dayKey, String(n + 1), { expirationTtl: 2 * 86400 });
  await set(next.id, { state: 'lam' });
  return 'bat-dau';
}
