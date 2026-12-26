// Lệnh xem/quản lý web qua bot Zalo và tin tự báo (cron 5 phút). Dùng lại chức năng /admin qua adminCall.
// Lệnh đổi web (đăng, hẹn, ẩn, dựng lại) phải trả lời "có" mới chạy.
import { adminCall } from './admin.js';
import { buildStatus } from './admin-flow.js';
import { gh, mainHead, commitFiles, toB64, vnNow, tokenInfo } from './admin-core.js';
import { slugify } from '../app/models/blog.rules.js';
import { ron95, dau } from '../app/models/xang.model.js';
import { list as mocList, vnToday } from '../app/models/moc.model.js';
import { decide } from './bot-viec.js';

export const SITE = 'https://camnangxeviet.com';
const CHO = 'zalo:cho'; // KV: lệnh đang chờ "có"
const CHO_TTL = 300; // 5 phút không trả lời thì bỏ
const XANG_CHO = 'zalo:xang-cho'; // KV: đã bấm cào giá xăng, chờ kết quả
const TOM_TAT = 'zalo:tom-tat'; // KV: "1" = gửi tóm tắt 8:00 mỗi sáng
const SANG = 8; // giờ VN gửi tóm tắt
const TOKEN_BAO = 3 * 864e5; // GH_TOKEN còn dưới 3 ngày thì nhắc (mỗi ngày 1 lần)
const XANG_TU = 15 * 60, XANG_DEN = 16 * 60 + 30; // khung giờ VN xem kết quả cào xăng 15:05

const money = (n) => `${Number(n).toLocaleString('vi-VN')} đ`;
const hhmm = (iso) => (iso ? new Date(Date.parse(iso) + 7 * 3600e3).toISOString().slice(11, 16) : '');
const norm = (s) => slugify(String(s || '')).replace(/-/g, ' ');

// Tách lệnh: trả { cmd, arg } hoặc null (để zalo.js xử lý lệnh viết bài/trợ giúp)
const CMDS = [
  ['cap nhat gia xang', 'cao-xang'], ['gia xang', 'xang'], ['tinh hinh', 'tinh-hinh'], ['luot dung', 'luot'],
  ['google', 'google'], ['bai moi', 'bai-moi'], ['bai nhap', 'nhap'], ['dung lai web', 'dung-lai'],
  ['them viec', 'them-viec'], ['ke hoach', 'ke-hoach'], ['bat tom tat', 'bat-tt'], ['tat tom tat', 'tat-tt'],
  ['duyet', 'duyet'], ['tu choi', 'tu-choi'], ['dang', 'dang'], ['hen', 'hen'], ['an', 'an'],
];
export function parseLenh(text) {
  const raw = String(text || '').normalize('NFC').trim();
  const n = norm(raw);
  if (['co', 'ok', 'dong y', 'chac'].includes(n)) return { cmd: 'co' };
  if (['khong', 'thoi', 'huy'].includes(n)) return { cmd: 'huy' };
  for (const [p, cmd] of CMDS) {
    if (n !== p && !n.startsWith(`${p} `)) continue;
    // Phần sau lệnh giữ nguyên chữ gốc: bỏ đúng số từ của lệnh
    const arg = raw.split(/\s+/).slice(p.split(' ').length).join(' ').replace(/^[:\-–\s]+/, '').trim();
    if (['dang', 'hen', 'an'].includes(cmd) && !arg) return null;
    return { cmd, arg };
  }
  return null;
}

// "hen <bài> 20:00" hoặc "… 20h30" → { name, at: 'YYYY-MM-DDTHH:mm' } (giờ đã qua thì sang ngày mai)
export function parseHen(arg, now = new Date()) {
  const m = String(arg).match(/^(.*?)\s+(?:lúc\s+)?(\d{1,2})(?:[:hg](\d{2})?)?$/i);
  if (!m || !m[1].trim()) return null;
  const h = Number(m[2]), mi = Number(m[3] || 0);
  if (h > 23 || mi > 59) return null;
  const vn = new Date(now.getTime() + 7 * 3600e3);
  let day = vn.toISOString().slice(0, 10);
  const at = `${day}T${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
  if (at <= vn.toISOString().slice(0, 16)) day = new Date(vn.getTime() + 864e5).toISOString().slice(0, 10);
  return { name: m[1].trim(), at: `${day}${at.slice(10)}` };
}

// Tìm bài theo tên gõ tay: slug đúng → chứa đủ các chữ trong slug/tiêu đề
export function findPost(posts, name) {
  const s = slugify(name);
  const exact = posts.find((p) => p.slug === s);
  if (exact) return [exact];
  const w = s.split('-').filter(Boolean);
  return posts.filter((p) => { const t = `${p.slug}-${slugify(p.title || '')}`.split('-'); return w.every((x) => t.includes(x)); });
}

const ask = async (env, chat, act, text) => {
  await env.CHAT_KV.put(CHO, JSON.stringify({ chat: String(chat), ...act }), { expirationTtl: CHO_TTL });
  return `${text}\nChắc chưa? Trả lời: có (hoặc: không)`;
};

async function pick(env, name, want) {
  const r = await adminCall(env, 'posts');
  if (r.status !== 200) return { error: r.data.error || `Không đọc được danh sách bài (${r.status}).` };
  const all = (r.data.posts || []).filter(want);
  const found = findPost(all, name);
  if (!found.length) return { error: `Không thấy bài nào khớp "${name}".` };
  if (found.length > 1) return { error: `Có ${found.length} bài khớp, ghi rõ hơn:\n${found.slice(0, 5).map((p) => `- ${p.slug}`).join('\n')}` };
  return { post: found[0] };
}

async function tinhHinh(env) {
  const out = [];
  if (env.GH_TOKEN) {
    const b = await buildStatus(env).catch(() => null);
    if (b) out.push(b.state === 'failed' ? `Bản dựng LỖI: ${b.failed.map((f) => f.name).join(', ')}` : b.state === 'building' ? `Đang dựng: ${b.head.message}` : `Bản dựng ổn${b.onWeb ? '' : `, web chậm ${b.behind ?? '?'} thay đổi`}: ${b.head.message}`);
  }
  const l = await adminCall(env, 'luot-dung?days=7');
  if (l.status === 200) {
    const today = l.data.items.reduce((a, x) => a + (x.dung || 0), 0);
    out.push(`Lượt dùng công cụ 7 ngày: ${today}`, `Link lỗi 404: ${l.data.notFound.length}`);
  }
  const x = ron95();
  out.push(`Giá xăng trên web: ${money(x.price)} (từ ${x.effective.replace('T', ' ')})`);
  return out.join('\n');
}

async function luot(env) {
  const r = await adminCall(env, 'luot-dung?days=7');
  if (r.status !== 200) return r.data.error || 'Chưa đọc được lượt dùng.';
  const top = r.data.items.slice().sort((a, b) => (b.dung || 0) - (a.dung || 0)).slice(0, 8);
  if (!top.length) return 'Chưa có lượt dùng nào trong 7 ngày.';
  return `Lượt dùng 7 ngày (dùng / xem):\n${top.map((x, i) => `${i + 1}. ${x.name}: ${x.dung || 0} / ${x.xem || 0}`).join('\n')}`;
}

async function google(env) {
  const r = await adminCall(env, 'seo?days=7');
  if (r.status !== 200) return r.data.error || 'Chưa đọc được Search Console.';
  const { cur, prev } = r.data.totals;
  const d = (a, b) => (b ? ` (${a >= b ? '+' : ''}${Math.round(((a - b) / b) * 100)}%)` : '');
  const pages = (r.data.pages || []).slice(0, 5).map((p) => `- ${p.page || p.url || p.key}: ${p.clicks} lượt bấm`);
  return [`Google 7 ngày:`, `Lượt bấm: ${cur.clicks}${d(cur.clicks, prev.clicks)}`, `Lượt hiện: ${cur.impressions}${d(cur.impressions, prev.impressions)}`,
    `Vị trí TB: ${cur.position.toFixed(1)}`, ...(pages.length ? ['Trang nhiều lượt bấm:', ...pages] : [])].join('\n');
}

async function baiMoi(env) {
  const r = await adminCall(env, 'posts');
  if (r.status !== 200) return r.data.error || 'Chưa đọc được danh sách bài.';
  const p = (r.data.posts || []).filter((x) => !x.draft).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 5);
  return p.length ? `5 bài mới nhất:\n${p.map((x) => `- ${x.title}\n${SITE}/blog/${x.slug}`).join('\n')}` : 'Chưa có bài nào.';
}

async function nhap(env) {
  const r = await adminCall(env, 'posts');
  if (r.status !== 200) return r.data.error || 'Chưa đọc được danh sách bài.';
  const p = (r.data.posts || []).filter((x) => x.draft);
  return p.length ? `Bài nháp (${p.length}):\n${p.slice(0, 15).map((x) => `- ${x.title || x.slug} (${x.slug})`).join('\n')}` : 'Không có bài nháp.';
}

async function keHoach(env) {
  const r = await adminCall(env, 'plan');
  if (r.status !== 200) return r.data.error || 'Chưa đọc được kế hoạch.';
  const open = (r.data.items || []).filter((x) => x.status === 'can-lam' || x.status === 'dang-lam');
  return open.length ? `Kế hoạch (${open.length} việc chưa xong):\n${open.slice(0, 15).map((x) => `- ${x.status === 'dang-lam' ? '[đang] ' : ''}${x.text}`).join('\n')}` : 'Kế hoạch trống.';
}

async function caoXang(env, chat, now) {
  const r = await adminCall(env, 'run', { method: 'POST', body: { file: 'cap-nhat-xang.yml' } });
  if (r.status !== 200) return r.data.error || `Chưa chạy được (${r.status}).`;
  await env.CHAT_KV.put(XANG_CHO, JSON.stringify({ chat: String(chat), since: now.toISOString() }), { expirationTtl: 3600 });
  return 'Đã bấm cào giá xăng (khoảng 1–2 phút). Xong mình báo.';
}

// Chạy lệnh đã xác nhận
async function lam(env, act) {
  if (act.op === 'dung-lai') {
    const head = await mainHead(env);
    const c = await commitFiles(env, head, 'Dựng lại web (lệnh từ bot Zalo)', [{ path: 'data/dung-lai.txt', content: toB64(`${vnNow()}\n`) }]);
    return `Đã gửi lệnh dựng lại (${c.slice(0, 7)}). Khoảng 3–5 phút web cập nhật.`;
  }
  if (act.op === 'hen') {
    const r = await adminCall(env, 'schedule', { method: 'POST', body: { slug: act.slug, at: act.at } });
    if (r.status !== 200) return `Chưa hẹn được: ${r.data.error || r.status}${r.data.errors ? `\n- ${r.data.errors.slice(0, 5).join('\n- ')}` : ''}`;
    return `Đã hẹn đăng "${act.title}" lúc ${act.at.replace('T', ' ')}.`;
  }
  const g = await adminCall(env, `post?slug=${act.slug}`);
  if (g.status !== 200) return g.data.error || 'Không đọc được bài.';
  const r = await adminCall(env, 'post', { method: 'PUT', body: { slug: act.slug, sha: g.data.sha, action: act.op === 'dang' ? 'publish' : 'hide', post: g.data.post } });
  if (r.status !== 200) return `Chưa ${act.op === 'dang' ? 'đăng' : 'ẩn'} được: ${r.data.error || r.status}${r.data.errors ? `\n- ${r.data.errors.slice(0, 5).join('\n- ')}` : ''}`;
  return act.op === 'dang' ? `Đã đăng "${act.title}". Vài phút nữa lên web:\n${SITE}/blog/${act.slug}` : `Đã ẩn "${act.title}". Vài phút nữa web gỡ bài.`;
}

// Trả câu trả lời, hoặc null nếu không phải lệnh ở đây
export async function lenh(env, chat, text, now = new Date()) {
  const c = parseLenh(text);
  if (!c) return null;
  const needGh = ['duyet', 'tu-choi', 'dang', 'hen', 'an', 'dung-lai', 'cao-xang', 'bai-moi', 'nhap'];
  if (needGh.includes(c.cmd) && !env.GH_TOKEN) return 'Web chưa có GH_TOKEN nên chưa làm được việc này.';
  switch (c.cmd) {
    case 'co': {
      const act = await env.CHAT_KV.get(CHO, 'json');
      if (!act) return 'Không có lệnh nào đang chờ (hoặc đã quá 5 phút).';
      await env.CHAT_KV.delete(CHO);
      return lam(env, act);
    }
    case 'huy': await env.CHAT_KV.delete(CHO); return 'Đã huỷ.';
    case 'duyet': case 'tu-choi': {
      if (c.arg && !/^#?\d+$/.test(c.arg)) return `Ghi số việc, vd. "${c.cmd === 'duyet' ? 'duyệt' : 'từ chối'} 12".`;
      return (await decide(env, c.arg.replace('#', ''), c.cmd === 'duyet', now)).text;
    }
    case 'xang': { const x = ron95(), y = dau(); return `Giá trên web (vùng 1)\n${x.product}: ${money(x.price)}${y ? `\n${y.product}: ${money(y.price)}` : ''}\nÁp dụng từ ${x.effective.replace('T', ' ')}. Nguồn: ${x.source?.name || 'Petrolimex'}`; }
    case 'cao-xang': return caoXang(env, chat, now);
    case 'tinh-hinh': return tinhHinh(env);
    case 'luot': return luot(env);
    case 'google': return google(env);
    case 'bai-moi': return baiMoi(env);
    case 'nhap': return nhap(env);
    case 'ke-hoach': return keHoach(env);
    case 'them-viec': {
      const r = await adminCall(env, 'plan', { method: 'POST', body: { op: 'add', text: c.arg } });
      return r.status === 200 ? `Đã thêm vào kế hoạch: ${c.arg}` : r.data.error || 'Chưa thêm được.';
    }
    case 'bat-tt': await env.CHAT_KV.put(TOM_TAT, '1'); return `Đã bật: ${SANG}:00 mỗi sáng gửi tóm tắt tình hình web.`;
    case 'tat-tt': await env.CHAT_KV.delete(TOM_TAT); return 'Đã tắt tóm tắt mỗi sáng.';
    case 'dung-lai': return ask(env, chat, { op: 'dung-lai' }, 'Dựng lại toàn bộ web.');
    case 'dang': case 'an': {
      const { post, error } = await pick(env, c.arg, (p) => (c.cmd === 'dang' ? p.draft : !p.draft));
      if (error) return error;
      return ask(env, chat, { op: c.cmd, slug: post.slug, title: post.title }, `${c.cmd === 'dang' ? 'Đăng' : 'Ẩn'} bài "${post.title}" (${post.slug}).`);
    }
    case 'hen': {
      const h = parseHen(c.arg, now);
      if (!h) return 'Ghi: hẹn <tên bài> 20:00';
      const { post, error } = await pick(env, h.name, (p) => p.draft);
      if (error) return error;
      return ask(env, chat, { op: 'hen', slug: post.slug, title: post.title, at: h.at }, `Hẹn đăng "${post.title}" lúc ${h.at.replace('T', ' ')}.`);
    }
    default: return null;
  }
}


// ---------- Tin tự báo ----------
// Báo 1 lần cho mỗi khóa (KV nhớ 3 ngày)
async function once(env, key, ttl = 3 * 86400) {
  const k = `zalo:da-bao:${key}`;
  if (await env.CHAT_KV.get(k)) return false;
  await env.CHAT_KV.put(k, '1', { expirationTtl: ttl });
  return true;
}
const lastRun = async (env, file) => (await gh(env, `/actions/workflows/${file}/runs?per_page=1`).catch(() => null))?.workflow_runs?.[0] || null;

// Bài mới lên web (đọc rss.xml của bản đang chạy: có trong rss là đã lên web thật)
export function rssItems(xml) {
  const tag = (s, t) => (s.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [])[1] || '';
  const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  return [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, s]) => ({ title: unxml(tag(s, 'title')), link: tag(s, 'link'), date: tag(s, 'pubDate') }));
}
async function baiMoiDang(env) {
  if (!env.ASSETS) return [];
  const r = await env.ASSETS.fetch(new Request(`${SITE}/rss.xml`)).catch(() => null);
  if (!r?.ok) return [];
  const items = rssItems(await r.text()).filter((x) => x.link);
  const seen = await env.CHAT_KV.get('zalo:bai', 'json');
  await env.CHAT_KV.put('zalo:bai', JSON.stringify(items.map((x) => x.link)));
  if (!seen) return []; // lần đầu chỉ ghi nhớ
  const job = await env.CHAT_KV.get('zalo:viec', 'json'); // bài viết từ lệnh "viết bài": zalo.js tự báo
  return items.filter((x) => !seen.includes(x.link) && !(job && x.link.endsWith(`/blog/${job.slug}`)))
    .map((x) => `Bài mới đã đăng: ${x.title}\n${x.link}\nĐăng lúc: ${new Date(Date.parse(x.date) + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ')}`);
}

// Trả danh sách tin cần gửi (thuần phần so sánh, có test qua env giả)
export async function baoTin(now, env, published = []) {
  const out = [];
  // Giá xăng đổi (số đóng gói theo bản dựng: đổi khi web đã dựng lại với giá mới)
  const x = ron95();
  const xk = `${x.price}|${x.effective}`;
  const old = await env.CHAT_KV.get('zalo:xang');
  if (old !== xk) {
    await env.CHAT_KV.put('zalo:xang', xk);
    const p = Number(String(old || '').split('|')[0]);
    if (old && p) out.push(`Giá xăng đổi: ${money(p)} → ${money(x.price)} (${x.price >= p ? '+' : ''}${money(x.price - p)}), từ ${x.effective.replace('T', ' ')}.`);
  }
  // Mốc quy định mới
  const today = vnToday(now.getTime());
  const mocs = mocList(today).map((m) => `${m.date} ${m.title}`);
  const seen = await env.CHAT_KV.get('zalo:moc', 'json');
  if (!seen) await env.CHAT_KV.put('zalo:moc', JSON.stringify(mocs));
  else {
    const moi = mocs.filter((m) => !seen.includes(m));
    if (moi.length) { out.push(`Mốc quy định mới trên trang chủ:\n${moi.map((m) => `- ${m}`).join('\n')}`); await env.CHAT_KV.put('zalo:moc', JSON.stringify([...new Set([...seen, ...mocs])].slice(-200))); }
  }
  // Bài hẹn giờ
  for (const o of published) {
    if (o.result === 'đã đăng') out.push(`Đã đăng bài hẹn giờ: ${SITE}/blog/${o.slug}`);
    else if (o.result !== 'đã đăng từ trước' && (await once(env, `hen:${o.slug}:${o.result}`, 86400))) out.push(`Bài hẹn giờ "${o.slug}" chưa đăng được: ${o.result}. Xem /admin.`);
  }
  out.push(...(await baiMoiDang(env)));
  if (!env.GH_TOKEN) return out;
  const vn = new Date(now.getTime() + 7 * 3600e3);
  const phut = vn.getUTCHours() * 60 + vn.getUTCMinutes();
  // Token GitHub: hỏi đầu main (1 lần gọi/5 phút) để vừa biết có commit mới, vừa đọc hạn token
  let head;
  try { head = await mainHead(env); } catch (e) {
    if ((e.status === 401 || e.status === 403) && (await once(env, `token-loi:${today}`, 86400))) out.push(`GH_TOKEN không dùng được nữa (${e.status}): bot, hẹn giờ đăng, viết bài đều ngưng. Tạo token mới rồi dán vào Cloudflare.`);
    return out;
  }
  const het = tokenInfo().expires;
  const con = het ? Date.parse(het) - now.getTime() : Infinity;
  if (con < TOKEN_BAO && (await once(env, `token-han:${today}`, 86400))) out.push(`GH_TOKEN ${con > 0 ? `hết hạn lúc ${new Date(Date.parse(het) + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ')} (giờ VN)` : 'đã hết hạn'}. Tạo token mới trên GitHub rồi dán vào Cloudflare (GH_TOKEN), kẻo bot và hẹn giờ đăng ngưng chạy.`);
  // Cào giá xăng: chỉ xem lúc vừa bấm từ bot, hoặc quanh giờ tự chạy 15:05 (tới 16:30)
  const cho = await env.CHAT_KV.get(XANG_CHO, 'json');
  if (cho || (phut >= XANG_TU && phut <= XANG_DEN)) {
    const run = await lastRun(env, 'cap-nhat-xang.yml');
    if (run?.status === 'completed') {
      const mine = cho && Date.parse(run.created_at) >= Date.parse(cho.since) - 60e3;
      if (mine) { await env.CHAT_KV.delete(XANG_CHO); await once(env, `xang-run:${run.id}`); out.push(run.conclusion === 'success' ? 'Cào giá xăng xong. Giá đổi thì web tự dựng lại, vài phút nữa mình báo giá mới.' : `Cào giá xăng lỗi: ${run.html_url}`); }
      else if (run.conclusion === 'failure' && (await once(env, `xang-run:${run.id}`))) out.push(`Cào giá xăng ${hhmm(run.created_at)} bị lỗi: ${run.html_url}`);
    }
  }
  // Web sập (canh-web chạy :07 và :37, GitHub hay trễ): xem 4 lần mỗi giờ
  if (vn.getUTCMinutes() % 15 < 5) {
    const canh = await lastRun(env, 'canh-web.yml');
    if (canh?.status === 'completed' && canh.conclusion === 'failure' && (await once(env, `canh:${canh.id}`))) out.push(`Canh web báo lỗi lúc ${hhmm(canh.created_at)}: web có thể đang sập. ${canh.html_url}`);
  }
  // Bản dựng lỗi (1 lần mỗi commit): chỉ kiểm khi main có commit chưa xem xong
  if ((await env.CHAT_KV.get('zalo:build-xong')) !== head) {
    const b = await buildStatus(env).catch(() => null);
    if (b && b.state !== 'building') await env.CHAT_KV.put('zalo:build-xong', head);
    if (b?.state === 'failed' && (await once(env, `build:${b.head.sha}`))) out.push(`Bản dựng lỗi (${b.head.sha}: ${b.head.message}):\n${b.failed.map((f) => `- ${f.name}: ${f.url}`).join('\n')}`);
  }
  // Tóm tắt sáng
  if (vn.getUTCHours() === SANG && (await env.CHAT_KV.get(TOM_TAT)) && (await once(env, `sang:${today}`))) out.push(`Chào buổi sáng! Tình hình web:\n${await tinhHinh(env)}`);
  return out;
}
