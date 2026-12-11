// API trang quản trị: hiệu quả trên Google (Search Console), chỉ đọc.
// Dùng tài khoản dịch vụ Google Cloud (miễn phí) được thêm làm người dùng của trang trong Search Console.
//
// Cấu hình (Cloudflare → Worker nuoixe → Settings → Variables and Secrets):
//   GSC_CLIENT_EMAIL  (Secret) email tài khoản dịch vụ, vd. ten@du-an.iam.gserviceaccount.com
//   GSC_PRIVATE_KEY   (Secret) khóa riêng trong tệp JSON tải về (trường private_key, cả dòng BEGIN/END)
//   GSC_SITE          (tùy chọn) tên trang trong Search Console: sc-domain:camnangxeviet.com (mặc định)
//                     hoặc https://camnangxeviet.com/ nếu trang được thêm theo tiền tố URL
// Số liệu Google trễ 2–3 ngày nên kỳ xem kết thúc 3 ngày trước hôm nay. Kết quả giữ trong bộ nhớ 1 giờ.
import { json, fail } from './admin-core.js';

export const DEFAULT_SITE = 'sc-domain:camnangxeviet.com';
const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const LAG_DAYS = 3;
const DAYS = [7, 28, 90];
const CACHE_MS = 3600e3;
// “Sắp lên trang 1”: vị trí trung bình 8–20 và đủ lượt hiển thị (tính theo 28 ngày)
export const NEAR = { from: 8, to: 20, minImpressions28: 20 };

const enc = new TextEncoder();
const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uText = (s) => b64u(enc.encode(s));
const day = (t) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);

export const configured = (env) => !!(env.GSC_CLIENT_EMAIL && env.GSC_PRIVATE_KEY);

// Khóa PEM (dán vào Cloudflare có thể còn "\n" dạng chữ) → khóa ký RS256
async function signingKey(pem) {
  const body = String(pem).replace(/\\n/g, '\n').replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
}
let tokenCache = { email: '', token: '', exp: 0 };
export const resetSeoCache = () => { tokenCache = { email: '', token: '', exp: 0 }; dataCache.clear(); };
async function accessToken(env, now = Date.now()) {
  if (tokenCache.email === env.GSC_CLIENT_EMAIL && tokenCache.exp - 60e3 > now) return tokenCache.token;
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
  if (r.status === 403) throw new SeoError(503, `Tài khoản dịch vụ chưa được thêm vào trang “${site}” trong Search Console. Vào Search Console → Cài đặt → Người dùng và quyền → Thêm người dùng: ${env.GSC_CLIENT_EMAIL} (quyền Hạn chế là đủ).`);
  if (r.status === 404) throw new SeoError(503, `Search Console không có trang “${site}”. Đặt GSC_SITE đúng tên trang (vd. sc-domain:camnangxeviet.com hoặc https://camnangxeviet.com/).`);
  if (!r.ok) throw new SeoError(502, `Search Console báo lỗi ${r.status}: ${d.error?.message || ''}`);
  return d.rows || [];
}

// Khoảng ngày: kỳ đang xem (kết thúc LAG_DAYS ngày trước) và kỳ trước đó cùng độ dài
export function ranges(days, now = Date.now()) {
  const D = 864e5;
  const end = now - LAG_DAYS * D;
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
export async function seoData(env, days, now = Date.now()) {
  const k = `${env.GSC_SITE || DEFAULT_SITE}|${days}`;
  const hit = dataCache.get(k);
  if (hit && now - hit.at < CACHE_MS) return hit.data;
  const token = await accessToken(env, now);
  const range = ranges(days, now);
  const q = (r, extra = {}) => query(env, token, { ...r, type: 'web', dataState: 'final', ...extra });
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
  'Vào console.cloud.google.com, tạo dự án (miễn phí), bật “Google Search Console API”.',
  'IAM và quản trị → Tài khoản dịch vụ → Tạo tài khoản dịch vụ (không cần cấp vai trò) → Khóa → Thêm khóa → JSON, tải tệp về.',
  'Search Console → Cài đặt → Người dùng và quyền → Thêm người dùng: email tài khoản dịch vụ, quyền Hạn chế.',
  'Cloudflare → Worker nuoixe → Settings → Variables and Secrets: thêm Secret GSC_CLIENT_EMAIL (trường client_email) và GSC_PRIVATE_KEY (trường private_key). Trang thêm theo tiền tố URL thì thêm biến GSC_SITE = https://camnangxeviet.com/.',
];

// GET /api/admin/seo?days=28[&path=/blog/slug]
export async function seoRoute(route, request, env) {
  if (route !== 'seo' || request.method !== 'GET') return null;
  if (!configured(env)) return fail(503, 'Chưa kết nối Search Console.', { setup: SETUP });
  const url = new URL(request.url);
  const days = Number(url.searchParams.get('days') || 28);
  if (!DAYS.includes(days)) return fail(400, 'Số ngày không hợp lệ.');
  try {
    const d = await seoData(env, days);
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
