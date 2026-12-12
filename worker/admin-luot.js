// Trang quản trị "Lượt dùng": số đếm công cụ, link lỗi 404 (worker/so-lieu.js), thêm chuyển hướng cho link lỗi,
// và bản sao lưu dữ liệu KV (worker/sao-luu.js).
import { json, fail, mainHead, commitFiles, meta } from './admin-core.js';
import { addRedirect, redirectChange, MARK_404, REDIRECTS } from './admin-flow.js';
import { stub, vnDay, PATH } from './so-lieu.js';
import { listBackups, backupKey, saoLuu } from './sao-luu.js';

export const PERIODS = [7, 28, 90];

// Gom số đếm theo tên cho kỳ này và kỳ trước (cùng độ dài)
export function summarize(rows, days, today) {
  const start = vnDay(Date.parse(`${today}T00:00:00Z`) - 7 * 3600e3 - (days - 1) * 864e5);
  const prevStart = vnDay(Date.parse(`${start}T00:00:00Z`) - 7 * 3600e3 - days * 864e5);
  const by = {};
  for (const r of rows) {
    if (r.day < prevStart) continue;
    const [kind, ...rest] = r.name.split(':');
    const name = rest.join(':');
    const x = (by[name] ||= { name, xem: 0, dung: 0, ev: 0, prev: { xem: 0, dung: 0, ev: 0 }, daily: {} });
    const bucket = r.day >= start ? x : x.prev;
    bucket[kind] = (bucket[kind] || 0) + r.n;
    if (r.day >= start) x.daily[r.day] = (x.daily[r.day] || 0) + (kind === 'xem' ? 0 : r.n);
  }
  return { start, prevStart, items: Object.values(by) };
}

export async function luotRoute(route, request, env, url) {
  if (route === 'luot-dung' && request.method === 'GET') {
    if (!env.SO_LIEU) return fail(503, 'Chưa gắn bộ đếm (Durable Object SO_LIEU). Bản deploy tiếp theo trên main sẽ tự tạo.');
    const days = PERIODS.includes(Number(url.searchParams.get('days'))) ? Number(url.searchParams.get('days')) : 28;
    const today = vnDay();
    const from = vnDay(Date.now() - (2 * days) * 864e5);
    const d = await (await stub(env).fetch(`https://so-lieu/doc?from=${from}`)).json();
    const { start, items } = summarize(d.ev, days, today);
    return json({ days, today, start, items, notFound: d.nf.filter((x) => x.last >= start) });
  }
  if (route === 'redirect' && request.method === 'POST') {
    if (!env.GH_TOKEN) return fail(503, 'Chưa có GH_TOKEN: chưa ghi được GitHub.');
    const b = await request.json().catch(() => ({}));
    const from = String(b.from || '').trim(), to = String(b.to || '').trim();
    const m = await meta(env);
    const paths = new Set(m.paths || []);
    if (!PATH.test(from) || from === '/' || from.startsWith('/api/') || from.startsWith('/admin')) return fail(400, 'Đường dẫn lỗi không hợp lệ.');
    if (paths.has(from)) return fail(409, `${from} đang có trang, không cần chuyển hướng.`);
    if (!paths.has(to)) return fail(400, `Trang đích ${to || '(trống)'} không có trên web. Chọn một trang đang có, vd. /blog hoặc /chi-phi-nuoi-xe.`);
    const head = await mainHead(env);
    const change = await redirectChange(env, head, (t) => addRedirect(t, from, to, MARK_404));
    if (!change) return json({ ok: true, unchanged: true });
    const commit = await commitFiles(env, head, `Chuyển hướng link lỗi 404: ${from} → ${to}`, [change]);
    if (env.SO_LIEU) await stub(env).fetch('https://so-lieu/quen-404', { method: 'POST', body: JSON.stringify({ path: from }) }).catch(() => {});
    return json({ ok: true, commit: commit.slice(0, 7), from, to, file: REDIRECTS });
  }
  if (route === 'backup' && request.method === 'GET') {
    if (!env.CHAT_KV) return fail(503, 'Chưa gắn Cloudflare KV (CHAT_KV).');
    const key = url.searchParams.get('key'), day = url.searchParams.get('day');
    if (key || day) {
      const k = backupKey(key, day);
      if (!k) return fail(400, 'Bản sao lưu không hợp lệ.');
      const v = await env.CHAT_KV.get(k);
      return v == null ? fail(404, 'Không thấy bản sao lưu này (có thể đã quá 60 ngày).') : json({ key, day, data: JSON.parse(v) });
    }
    return json({ items: await listBackups(env) });
  }
  if (route === 'backup/restore' && request.method === 'POST') {
    if (!env.CHAT_KV) return fail(503, 'Chưa gắn Cloudflare KV (CHAT_KV).');
    const b = await request.json().catch(() => ({}));
    const k = backupKey(b.key, b.day);
    if (!k) return fail(400, 'Bản sao lưu không hợp lệ.');
    const v = await env.CHAT_KV.get(k);
    if (v == null) return fail(404, 'Không thấy bản sao lưu này.');
    // Giữ lại bản hiện tại trước khi ghi đè, để khôi phục nhầm vẫn quay lại được
    await saoLuu(new Date(), env, { force: true });
    await env.CHAT_KV.put(b.key, v);
    return json({ ok: true, key: b.key, day: b.day });
  }
  return null;
}
