// API trang quản trị: hiệu quả trên Google (Search Console), chỉ đọc.
// Hai cách đăng nhập Google (miễn phí), có cách 1 thì dùng cách 1:
// 1. Tài khoản Google của chủ trang (OAuth, chỉ quyền đọc): không cần thêm người dùng trong Search Console.
//   GSC_OAUTH_CLIENT_ID      (Secret) Client ID của OAuth client (Google Cloud → Google Auth Platform → Clients)
//   GSC_OAUTH_CLIENT_SECRET  (Secret) Client secret của client đó
//   GSC_REFRESH_TOKEN        (Secret) mã làm mới lấy một lần ở OAuth Playground, quyền webmasters.readonly
// 2. Tài khoản dịch vụ được thêm làm người dùng của trang trong Search Console:
//   GSC_CLIENT_EMAIL  (Secret) email tài khoản dịch vụ, vd. ten@du-an.iam.gserviceaccount.com
//   GSC_PRIVATE_KEY   (Secret) khóa riêng trong tệp JSON tải về (trường private_key, cả dòng BEGIN/END)
// Chung:
//   GSC_SITE          (tùy chọn) tên trang trong Search Console: sc-domain:camnangxeviet.com (mặc định)
//                     hoặc https://camnangxeviet.com/ nếu trang được thêm theo tiền tố URL
// Lấy số giống mặc định của Search Console (gồm số mới chưa chốt, dataState 'all'): kỳ xem kết thúc ở ngày
// mới nhất Google đã có số, nên khớp với "28 ngày qua" trên Search Console. Số 1–2 ngày cuối có thể còn tăng nhẹ.
// Kết quả giữ trong bộ nhớ 1 giờ (nút Làm mới lấy lại ngay).
import { json, fail } from './admin-core.js';

export const DEFAULT_SITE = 'sc-domain:camnangxeviet.com';
const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const LAG_DAYS = 3; // chỉ dùng khi Google chưa có số ngày nào gần đây
const DAYS = [7, 28, 90];
const CACHE_MS = 3600e3;
// “Sắp lên trang 1”: vị trí trung bình 8–20 và đủ lượt hiển thị (tính theo 28 ngày)
export const NEAR = { from: 8, to: 20, minImpressions28: 20 };

const enc = new TextEncoder();
const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uText = (s) => b64u(enc.encode(s));
const day = (t) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);

const useOauth = (env) => !!(env.GSC_OAUTH_CLIENT_ID && env.GSC_OAUTH_CLIENT_SECRET && env.GSC_REFRESH_TOKEN);
export const configured = (env) => useOauth(env) || !!(env.GSC_CLIENT_EMAIL && env.GSC_PRIVATE_KEY);
const who = (env) => (useOauth(env) ? 'oauth' : env.GSC_CLIENT_EMAIL);

// Khóa PEM (dán vào Cloudflare có thể còn "\n" dạng chữ) → khóa ký RS256
async function signingKey(pem) {
  const body = String(pem).replace(/\\n/g, '\n').replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
}
let tokenCache = { email: '', token: '', exp: 0 };
export const resetSeoCache = () => { tokenCache = { email: '', token: '', exp: 0 }; dataCache.clear(); };
// Cách 1: đổi mã làm mới lấy mã truy cập
async function oauthToken(env, now) {
  const r = await fetch(TOKEN_URL, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: env.GSC_OAUTH_CLIENT_ID, client_secret: env.GSC_OAUTH_CLIENT_SECRET, refresh_token: env.GSC_REFRESH_TOKEN }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) {
    const why = d.error === 'invalid_grant'
      ? 'Mã làm mới (GSC_REFRESH_TOKEN) hết hạn hoặc đã bị thu hồi. Lấy mã mới ở OAuth Playground; nhớ để ứng dụng ở trạng thái “In production” để mã không hết hạn sau 7 ngày.'
      : d.error === 'invalid_client' || d.error === 'unauthorized_client'
        ? 'GSC_OAUTH_CLIENT_ID hoặc GSC_OAUTH_CLIENT_SECRET sai, hoặc mã làm mới được lấy bằng client khác.'
        : `Google không cấp quyền (${d.error_description || d.error || r.status}).`;
    throw new SeoError(503, why);
  }
  tokenCache = { email: who(env), token: d.access_token, exp: now + (d.expires_in || 3600) * 1000 };
  return d.access_token;
}
async function accessToken(env, now = Date.now()) {
  if (tokenCache.email === who(env) && tokenCache.exp - 60e3 > now) return tokenCache.token;
  if (useOauth(env)) return oauthToken(env, now);
  let key;
  try { key = await signingKey(env.GSC_PRIVATE_KEY); } catch { throw new SeoError(503, 'GSC_PRIVATE_KEY không đọc được. Dán đúng giá trị private_key trong tệp JSON (cả dòng BEGIN PRIVATE KEY và END PRIVATE KEY).'); }
  const iat = Math.floor(now / 1000);
  const unsigned = `${b64uText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64uText(JSON.stringify({ iss: env.GSC_CLIENT_EMAIL, scope: SCOPE, aud: TOKEN_URL, iat, exp: iat + 3600 }))}`;
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(unsigned));
  const r = await fetch(TOKEN_URL, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${b64u(sig)}` }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new SeoError(503, `Google không cấp quyền (${d.error_description || d.error || r.status}). Kiểm tra GSC_CLIENT_EMAIL và GSC_PRIVATE_KEY cùng một tài khoản dịch vụ.`);
  tokenCache = { email: env.GSC_CLIENT_EMAIL, token: d.access_token, exp: now + (d.expires_in || 3600) * 1000 };
  return d.access_token;
}
export class SeoError extends Error { constructor(status, message) { super(message); this.status = status; } }

async function query(env, token, body) {
  const site = env.GSC_SITE || DEFAULT_SITE;
  const r = await fetch(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
    method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 403 && useOauth(env)) throw new SeoError(503, `Tài khoản Google đã bấm “Cho phép” ở OAuth Playground không có quyền với trang “${site}” trong Search Console. Lấy lại mã bằng tài khoản là chủ sở hữu trang.`);
  if (r.status === 403) throw new SeoError(503, `Tài khoản dịch vụ chưa được thêm vào trang “${site}” trong Search Console. Vào Search Console → Cài đặt → Người dùng và quyền → Thêm người dùng: ${env.GSC_CLIENT_EMAIL} (quyền Hạn chế là đủ).`);
  if (r.status === 404) throw new SeoError(503, `Search Console không có trang “${site}”. Đặt GSC_SITE đúng tên trang (vd. sc-domain:camnangxeviet.com hoặc https://camnangxeviet.com/).`);
  if (!r.ok) throw new SeoError(502, `Search Console báo lỗi ${r.status}: ${d.error?.message || ''}`);
  return d.rows || [];
}

// Khoảng ngày: kỳ đang xem kết thúc ở endDate ('YYYY-MM-DD', ngày mới nhất có số) và kỳ trước đó cùng độ dài.
// Không có endDate thì lùi LAG_DAYS ngày từ hôm nay.
export function ranges(days, endDate, now = Date.now()) {
  const D = 864e5;
  const end = endDate ? Date.parse(`${endDate}T00:00:00Z`) - 7 * 3600e3 : now - LAG_DAYS * D;
  return {
    cur: { startDate: day(end - (days - 1) * D), endDate: day(end) },
    prev: { startDate: day(end - (2 * days - 1) * D), endDate: day(end - days * D) },
  };
}
const pathOf = (url) => { try { return decodeURI(new URL(url).pathname).replace(/(.)\/$/, '$1'); } catch { return url; } };
const metrics = (r) => ({ clicks: r?.clicks || 0, impressions: r?.impressions || 0, ctr: r?.ctr || 0, position: r?.position || 0 });

// Gộp các bảng Google trả về thành số liệu cho trang Hiệu quả
export function shape({ totCur, totPrev, pagesCur, pagesPrev, pq }, days, range) {
  const prev = new Map(pagesPrev.map((r) => [pathOf(r.keys[0]), metrics(r)]));
  const byPage = new Map();
  for (const r of pq) {
    const p = pathOf(r.keys[0]);
    if (!byPage.has(p)) byPage.set(p, []);
    byPage.get(p).push({ query: r.keys[1], ...metrics(r) });
  }
  const pages = pagesCur.map((r) => {
    const path = pathOf(r.keys[0]);
    const queries = (byPage.get(path) || []).sort((a, b) => b.impressions - a.impressions);
    return { path, ...metrics(r), prev: prev.get(path) || null, queries: queries.slice(0, 15) };
  }).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
  const minImp = Math.max(5, Math.round((NEAR.minImpressions28 * days) / 28));
  const near = [...byPage].flatMap(([path, qs]) => qs.map((q) => ({ path, ...q })))
    .filter((q) => q.position >= NEAR.from && q.position <= NEAR.to && q.impressions >= minImp)
    .sort((a, b) => b.impressions - a.impressions).slice(0, 20);
  return { days, range, totals: { cur: metrics(totCur[0]), prev: metrics(totPrev[0]) }, pages, near, nearRule: { ...NEAR, minImpressions: minImp } };
}

const dataCache = new Map();
export async function seoData(env, days, now = Date.now(), { fresh = false } = {}) {
  const k = `${env.GSC_SITE || DEFAULT_SITE}|${days}`;
  const hit = dataCache.get(k);
  if (hit && !fresh && now - hit.at < CACHE_MS) return hit.data;
  const token = await accessToken(env, now);
  const q = (r, extra = {}) => query(env, token, { ...r, type: 'web', dataState: 'all', ...extra });
  // Ngày mới nhất Google đã có số (thường hôm qua hoặc hôm kia), như Search Console dùng cho "28 ngày qua"
  const recent = await q({ startDate: day(now - 10 * 864e5), endDate: day(now) }, { dimensions: ['date'] });
  // Bỏ ngày hôm nay theo giờ Mỹ (giờ của Search Console): số trong ngày chưa đủ, Search Console cũng không tính vào "28 ngày qua"
  const todayPT = new Date(now - 8 * 3600e3).toISOString().slice(0, 10);
  const latest = recent.map((r) => r.keys[0]).filter((d) => d < todayPT).sort().pop() || '';
  const range = ranges(days, latest, now);
  const [totCur, totPrev, pagesCur, pagesPrev, pq] = await Promise.all([
    q(range.cur), q(range.prev),
    q(range.cur, { dimensions: ['page'], rowLimit: 1000 }),
    q(range.prev, { dimensions: ['page'], rowLimit: 1000 }),
    q(range.cur, { dimensions: ['page', 'query'], rowLimit: 5000 }),
  ]);
  const data = { ...shape({ totCur, totPrev, pagesCur, pagesPrev, pq }, days, range), site: env.GSC_SITE || DEFAULT_SITE, at: new Date(now).toISOString() };
  dataCache.set(k, { at: now, data });
  return data;
}

const SETUP = [
  'Google Cloud (console.cloud.google.com), dự án của bạn: bật “Google Search Console API”.',
  'Google Auth Platform → Branding/Get started: đặt tên ứng dụng, chọn External. Mục Audience → Publish app (In production) để mã không hết hạn sau 7 ngày.',
  'Google Auth Platform → Clients → Create client → Web application; Authorized redirect URIs: https://developers.google.com/oauthplayground. Giữ Client ID và Client secret (không gửi qua chat).',
  'Mở developers.google.com/oauthplayground → bánh răng → “Use your own OAuth credentials”, dán Client ID, Client secret. Ô Step 1 gõ https://www.googleapis.com/auth/webmasters.readonly → Authorize APIs → đăng nhập tài khoản chủ trang → Advanced → Go to … → Continue. Bấm “Exchange authorization code for tokens”, chép Refresh token.',
  'Cloudflare → Worker nuoixe → Settings → Variables and Secrets: thêm 3 Secret GSC_OAUTH_CLIENT_ID, GSC_OAUTH_CLIENT_SECRET, GSC_REFRESH_TOKEN. Trang thêm theo tiền tố URL thì thêm biến GSC_SITE = https://camnangxeviet.com/.',
];

// GET /api/admin/seo?days=28[&path=/blog/slug]
export async function seoRoute(route, request, env) {
  if (route !== 'seo' || request.method !== 'GET') return null;
  if (!configured(env)) return fail(503, 'Chưa kết nối Search Console.', { setup: SETUP });
  const url = new URL(request.url);
  const days = Number(url.searchParams.get('days') || 28);
  if (!DAYS.includes(days)) return fail(400, 'Số ngày không hợp lệ.');
  try {
    const d = await seoData(env, days, Date.now(), { fresh: url.searchParams.get('fresh') === '1' });
    const path = url.searchParams.get('path');
    if (path) {
      const p = d.pages.find((x) => x.path === path) || null;
      return json({ days, range: d.range, at: d.at, page: p });
    }
    return json(d);
  } catch (e) {
    if (e instanceof SeoError) return fail(e.status, e.message, e.status === 503 ? { setup: SETUP } : {});
    throw e;
  }
}
