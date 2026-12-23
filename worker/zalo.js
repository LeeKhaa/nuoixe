// Bot Zalo (Zalo Bot Platform) cho chủ web: nhắn "viết bài" → AI viết (GitHub Action viet-nhap.yml) → đạt kiểm tra thì
// đăng luôn → bot nhắn link bài. Zalo gửi tin tới POST /api/zalo; cron 5 phút (index.js) theo dõi việc đang chạy.
// Cloudflare → Worker nuoixe → Settings → Variables and Secrets:
//   ZALO_BOT_TOKEN       mã bot lấy ở Zalo Bot Platform
//   ZALO_WEBHOOK_SECRET  chuỗi ngẫu nhiên tự đặt (chữ, số, 16–64 ký tự): Zalo gửi kèm mỗi tin, sai thì bỏ
//   ZALO_ADMIN_ID        mã Zalo của chủ web (nhắn bot 1 tin khi chưa đặt, bot trả mã). Chỉ người này ra lệnh được.
// Nối bot với web: đăng nhập /admin rồi mở /api/admin/zalo/ket-noi (gọi setWebhook).
// GH_TOKEN dùng chung với nhắc giờ (quyền Actions: Read and write).
import { REPO } from './nhac-gio.js';
import { slugify, guessCategory } from '../app/models/blog.rules.js';
import { lenh, baoTin } from './zalo-lenh.js';

const API = 'https://bot-api.zaloplatforms.com';
export const SITE = 'https://camnangxeviet.com';
const WORKFLOW = 'viet-nhap.yml';
const JOB = 'zalo:viec'; // KV: việc viết bài đang chạy (mỗi lúc 1 việc)
const TITLE = [30, 60]; // giống LIMITS.title ở app/models/blog.check.js: báo sớm, khỏi đợi AI viết 3 lần rồi trượt
const TEXT_MAX = 2000; // Zalo giới hạn 2000 ký tự mỗi tin
const WAIT_RUN = 30 * 60e3; // GitHub Action quá lâu → báo lỗi
const WAIT_WEB = 20 * 60e3; // bài đã lên main mà web chưa dựng lại xong

export async function zaloApi(env, method, body) {
  const r = await fetch(`${API}/bot${env.ZALO_BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.ok) throw new Error(`Zalo ${method}: ${d.description || r.status}`);
  return d.result;
}
export const send = (env, chatId, text) => zaloApi(env, 'sendMessage', { chat_id: String(chatId), text: String(text).slice(0, TEXT_MAX) });

// So chuỗi bí mật không lộ thời gian
function same(a, b) {
  const x = new TextEncoder().encode(String(a)), y = new TextEncoder().encode(String(b));
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}

// "viết bài, key: …, title: …": nhãn key/từ khóa, title/tiêu đề, xe; giá trị kéo tới nhãn sau (tiêu đề có dấu phẩy vẫn đúng)
const LABELS = { key: 'key', keyword: 'key', 'tu khoa': 'key', title: 'title', 'tieu de': 'title', xe: 'xe' };
export function parseCommand(text) {
  const t = String(text || '').normalize('NFC').trim();
  // Bỏ dấu, giữ nguyên độ dài chuỗi (mỗi chữ có dấu dựng sẵn → 1 chữ) để vị trí trên 2 chuỗi khớp nhau
  const f = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  if (f.length !== t.length) return { cmd: 'help' };
  // "xe" chỉ nhận dạng "xe:" (tiêu đề hay có "xe là …"); key/title nhận cả "key là …"
  const found = [...f.matchAll(/(^|[\s,;.])(?:(keyword|key|tu khoa|title|tieu de|xe)\s*[:=]|(keyword|key|tu khoa|title|tieu de)\s+la\s)/g)]
    .map((m) => ({ k: LABELS[m[2] || m[3]], at: m.index + m[1].length, from: m.index + m[0].length }));
  const out = {};
  found.forEach((x, i) => {
    const v = t.slice(x.from, found[i + 1]?.at ?? t.length).trim().replace(/^["“”']+|["“”']+$/g, '').replace(/[\s,;]+$/, '').replace(/^["“”']+|["“”']+$/g, '').trim();
    if (!out[x.k]) out[x.k] = v;
  });
  if (/^(viet bai|dang bai|viet)\b/.test(f) || out.key) return { cmd: 'viet', key: out.key || '', title: out.title || '', xe: out.xe || '' };
  if (/^(viec|tinh trang|trang thai)\b/.test(f)) return { cmd: 'viec' };
  return { cmd: 'help' };
}

const words = (s) => slugify(String(s || '')).split('-').filter(Boolean);
export function checkCommand({ key, title }) {
  const e = [];
  if (!key) e.push('Thiếu từ khóa. Ghi: key: <từ khóa>');
  if (!title) e.push('Thiếu tiêu đề. Ghi: title: <tiêu đề>');
  if (title && (title.length < TITLE[0] || title.length > TITLE[1])) e.push(`Tiêu đề dài ${title.length} ký tự, cần ${TITLE[0]}–${TITLE[1]} ký tự.`);
  if (key && title && !words(key).every((w) => words(title).includes(w))) e.push(`Tiêu đề phải chứa đủ các chữ của từ khóa "${key}".`);
  return e;
}

const HELP_THEM = `• Xem: tình hình · lượt dùng · google · giá xăng · bài mới · bài nháp · kế hoạch
• Làm: cập nhật giá xăng · thêm việc: <việc>
• Bài bot viết (giao ở Kế hoạch bài): duyệt <số> · từ chối <số>
• Đổi web (hỏi lại "có"): đăng <tên bài> · hẹn <tên bài> 20:00 · ẩn <tên bài> · dựng lại web
• Tóm tắt 8:00 sáng: bật tóm tắt / tắt tóm tắt`;
const HELP = `Lệnh cho bot Cẩm Nang Xe Việt:
• Viết và đăng bài:
viết bài
key: thay lốp xe máy bao nhiêu tiền
title: Thay lốp xe máy hết bao nhiêu tiền? Giá từng loại
(có thể thêm dòng xe: vision lead-125)
• Xem việc viết bài đang chạy: việc
${HELP_THEM}`;

const gh = (env, path, init = {}) => fetch(`https://api.github.com/repos/${REPO}${path}`, {
  ...init,
  headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'nuoixe-zalo', 'x-github-api-version': '2022-11-28', ...(init.body ? { 'content-type': 'application/json' } : {}) },
});
const live = async (env, slug) => (await env.ASSETS.fetch(new Request(`${SITE}/blog/${slug}`))).status === 200;

async function startPost(env, chatId, c, now) {
  const errs = checkCommand(c);
  if (errs.length) return `Chưa viết được:\n- ${errs.join('\n- ')}\n\n${HELP}`;
  const job = await env.CHAT_KV.get(JOB, 'json');
  if (job) return `Đang viết bài "${job.title}", đợi xong rồi gửi bài tiếp nhé.`;
  const slug = slugify(c.key).slice(0, 80).replace(/-$/, '');
  if (await live(env, slug)) return `Đã có bài ${SITE}/blog/${slug}. Đổi từ khóa khác nhé.`;
  if (!env.GH_TOKEN) return 'Web chưa có GH_TOKEN nên chưa chạy được việc viết bài.';
  const category = guessCategory(`${c.title} ${c.key}`);
  const r = await gh(env, `/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST',
    body: JSON.stringify({ ref: 'main', inputs: { tu_khoa: c.key, tieu_de: c.title, chu_de: c.title, chuyen_muc: category, xe: c.xe || '', cong_cu: category === 'tra-gop' ? '/tra-gop-xe-may' : '/chi-phi-nuoi-xe', dang_luon: true } }),
  });
  if (!r.ok) return `GitHub không nhận lệnh (${r.status}). Thử lại sau ít phút.`;
  await env.CHAT_KV.put(JOB, JSON.stringify({ chat: String(chatId), key: c.key, title: c.title, slug, since: now.toISOString(), state: 'viet' }), { expirationTtl: 86400 });
  return `Đã nhận. AI đang viết bài "${c.title}" (khoảng 5–10 phút). Đạt kiểm tra là đăng luôn, xong mình nhắn link.`;
}

async function status(env) {
  const job = await env.CHAT_KV.get(JOB, 'json');
  if (!job) return 'Không có việc nào đang chạy.';
  return job.state === 'viet' ? `Đang viết bài "${job.title}" (từ ${new Date(Date.parse(job.since) + 7 * 3600e3).toISOString().slice(11, 16)}).` : `Bài "${job.title}" đã viết xong, đang đợi web cập nhật.`;
}

// POST /api/zalo: tin nhắn từ Zalo
export async function zaloWebhook(request, env, now = new Date()) {
  if (request.method !== 'POST') return new Response('Không có', { status: 404 });
  if (!env.ZALO_BOT_TOKEN || !env.ZALO_WEBHOOK_SECRET || !same(request.headers.get('x-bot-api-secret-token') || '', env.ZALO_WEBHOOK_SECRET)) return new Response('Không có quyền', { status: 403 });
  let u = await request.json().catch(() => null);
  if (u?.ok === true && u.result) u = u.result;
  const m = u?.message;
  if (u?.event_name !== 'message.text.received' || !m?.chat?.id || !m?.from?.id) return Response.json({ ok: true });
  const reply = async (text) => send(env, m.chat.id, text).catch((e) => console.log('zalo gửi lỗi', e?.message));
  // Chưa đặt chủ: trả mã Zalo để chủ web dán vào ZALO_ADMIN_ID. Đã đặt: người khác nhắn thì im lặng.
  if (!env.ZALO_ADMIN_ID) { await reply(`Mã Zalo của bạn: ${m.from.id}\nDán vào Cloudflare (Worker nuoixe → Settings → Variables and Secrets) tên ZALO_ADMIN_ID để bot nhận lệnh của bạn.`); return Response.json({ ok: true }); }
  if (String(m.from.id) !== String(env.ZALO_ADMIN_ID)) return Response.json({ ok: true });
  const c = parseCommand(m.text);
  try {
    const l = c.cmd === 'viet' ? null : await lenh(env, m.chat.id, m.text, now);
    if (l) await reply(l);
    else if (c.cmd === 'viet') await reply(await startPost(env, m.chat.id, c, now));
    else if (c.cmd === 'viec') await reply(await status(env));
    else await reply(HELP);
  } catch (e) {
    console.log('zalo lỗi', e?.stack || e);
    await reply('Bot gặp lỗi, thử lại sau ít phút.');
  }
  return Response.json({ ok: true });
}

// Cron 5 phút: việc viết bài xong chưa → bài lên web chưa → nhắn chủ web
export async function zaloCron(now, env, published = []) {
  if (!env.ZALO_BOT_TOKEN) return null;
  if (env.ZALO_ADMIN_ID && env.CHAT_KV) {
    const tin = await baoTin(now, env, published).catch((e) => { console.log('zalo báo tin lỗi', e?.stack || e); return []; });
    for (const t of tin) await send(env, env.ZALO_ADMIN_ID, t).catch((e) => console.log('zalo gửi lỗi', e?.message));
  }
  if (!env.GH_TOKEN) return null;
  const job = await env.CHAT_KV.get(JOB, 'json');
  if (!job) return null;
  const age = now.getTime() - Date.parse(job.since);
  const done = async (text) => { await env.CHAT_KV.delete(JOB); await send(env, job.chat, text); return text; };
  if (job.state === 'viet') {
    const created = new Date(Date.parse(job.since) - 2 * 60e3).toISOString().slice(0, 19);
    const r = await gh(env, `/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=10&created=${encodeURIComponent(`>=${created}Z`)}`);
    if (!r.ok) return null;
    const run = ((await r.json()).workflow_runs || []).find((x) => String(x.display_title || '').includes(job.key));
    if (run?.status === 'completed') {
      if (run.conclusion !== 'success') return done(`Chưa đăng được bài "${job.title}": AI viết chưa đạt kiểm tra hoặc việc bị lỗi. Xem chi tiết: ${run.html_url}`);
      await env.CHAT_KV.put(JOB, JSON.stringify({ ...job, state: 'web', since: now.toISOString() }), { expirationTtl: 86400 });
      return 'cho-web';
    }
    if (age > WAIT_RUN) return done(`Việc viết bài "${job.title}" chạy quá 30 phút, đã bỏ theo dõi. Xem tab Actions trên GitHub.`);
    return 'dang-viet';
  }
  if (await live(env, job.slug)) return done(`Đã đăng bài: ${job.title}\n${SITE}/blog/${job.slug}`);
  if (age > WAIT_WEB) return done(`Bài "${job.title}" đã lưu nhưng web chưa cập nhật sau 20 phút. Xem trạng thái bản dựng trong /admin. Link sẽ là: ${SITE}/blog/${job.slug}`);
  return 'cho-web';
}

// /api/admin/zalo/ket-noi (sau Cloudflare Access): báo Zalo gửi tin về web
export async function zaloConnect(env, origin) {
  if (!env.ZALO_BOT_TOKEN || !env.ZALO_WEBHOOK_SECRET) return { ok: false, error: 'Thiếu ZALO_BOT_TOKEN hoặc ZALO_WEBHOOK_SECRET trong Cloudflare.' };
  await zaloApi(env, 'setWebhook', { url: `${origin}/api/zalo`, secret_token: env.ZALO_WEBHOOK_SECRET });
  const info = await zaloApi(env, 'getWebhookInfo').catch(() => null);
  return { ok: true, webhook: `${origin}/api/zalo`, info, coChu: !!env.ZALO_ADMIN_ID };
}
