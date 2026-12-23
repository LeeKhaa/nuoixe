// Nhật ký thay đổi (/admin → Nhật ký) và dò link ngoài còn sống (/admin → Kiểm bài).
// Nhật ký đọc commit của main: ai đổi (trang quản trị, bot Zalo, việc tự động, Claude Code, chủ web), đổi gì, lúc nào.
import { json, fail, gh } from './admin-core.js';

// Nguồn của một commit, đoán theo tác giả + chữ trong commit (code web tự ghi, xem sign() và các workflow)
export function sourceOf(c) {
  const name = c.commit.author?.name || '';
  const msg = c.commit.message || '';
  if (/AI viết|^Bài nháp: /m.test(msg) && name === 'github-actions[bot]') return 'ai';
  if (/Qua bot Zalo|lệnh từ bot Zalo/.test(msg)) return 'bot';
  if (/trang quản trị/.test(msg)) return 'admin';
  if (name === 'dependabot[bot]') return 'deps';
  if (name === 'github-actions[bot]') return 'auto';
  if (/^Claude-Session:/m.test(msg) || name === 'Claude') return 'claude';
  return 'owner';
}
export const SOURCES = { admin: 'Trang quản trị', bot: 'Bot Zalo', ai: 'AI viết bài', auto: 'Việc tự động', claude: 'Claude Code', owner: 'Chủ web (GitHub)', deps: 'Cập nhật thư viện' };

async function nhatKy(env, url) {
  const page = Math.min(20, Math.max(1, Number(url.searchParams.get('page')) || 1));
  const list = await gh(env, `/commits?sha=main&per_page=50&page=${page}`);
  return json({
    page, more: list.length === 50, sources: SOURCES,
    items: list.map((c) => {
      const [title, , ...rest] = c.commit.message.split('\n');
      return {
        sha: c.sha.slice(0, 7), title, note: rest.filter((l) => l && !/^(Co-Authored-By|Claude-Session):/.test(l)).join('\n').slice(0, 400),
        author: c.commit.author?.name || '', at: c.commit.author?.date, url: c.html_url, source: sourceOf(c),
      };
    }),
  });
}

// Dò link ngoài: HEAD (không được thì GET), theo chuyển hướng, tối đa 8 giây mỗi link. Nhớ kết quả 3 ngày (KV).
// Worker miễn phí cho 50 lần gọi ra ngoài mỗi yêu cầu → mỗi lần dò tối đa 40 link, trang tự chia lượt.
const MAX = 40, TTL = 3 * 86400;
async function probe(u) {
  const go = (method) => fetch(u, { method, redirect: 'follow', signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; camnangxeviet-linkcheck)' } });
  try {
    let r = await go('HEAD');
    if ([403, 405, 501].includes(r.status)) r = await go('GET');
    return { status: r.status, ok: r.status < 400 || r.status === 403 || r.status === 429 };
  } catch (e) { return { status: 0, ok: false, error: e?.name === 'TimeoutError' ? 'quá 8 giây' : 'không kết nối được' }; }
}
async function kiemLink(env, body) {
  const urls = [...new Set((Array.isArray(body?.urls) ? body.urls : []).map(String))].filter((u) => /^https?:\/\/[^/\s]+/.test(u) && u.length < 500).slice(0, MAX);
  if (!urls.length) return fail(400, 'Không có link để dò.');
  const fresh = !!body.fresh;
  const out = await Promise.all(urls.map(async (u) => {
    const k = `link:${u}`;
    const hit = !fresh && env.CHAT_KV ? await env.CHAT_KV.get(k, 'json') : null;
    if (hit) return { url: u, ...hit, cached: true };
    const r = { ...(await probe(u)), at: new Date().toISOString() };
    if (env.CHAT_KV) await env.CHAT_KV.put(k, JSON.stringify(r), { expirationTtl: TTL });
    return { url: u, ...r };
  }));
  return json({ items: out });
}

export async function logRoute(route, request, env, url) {
  if (route === 'nhat-ky' && request.method === 'GET') return nhatKy(env, url);
  if (route === 'kiem-link' && request.method === 'POST') return kiemLink(env, await request.json());
  return null;
}
