// Phần dùng chung của API trang quản trị: trả JSON, gọi GitHub, commit nhiều tệp một lần, dữ liệu build.
import { REPO } from './nhac-gio.js';

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const dec = new TextDecoder();
const enc = new TextEncoder();
export const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
export const fail = (status, error, extra = {}) => json({ error, ...extra }, status);

// ---------- GitHub ----------
export class GhError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
// Hạn token GitHub: GitHub gửi kèm mỗi lần gọi (header github-authentication-token-expiration), token không đặt hạn thì không có
let tokenSeen = { expires: undefined };
export const tokenInfo = () => tokenSeen;
// "2027-01-31 00:00:00 UTC" | "2027-01-31 07:00:00 +0700" → ISO
export function parseTokenExpiry(v) {
  const m = String(v || '').match(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)\s*(UTC|Z|[+-]\d\d:?\d\d)?$/);
  if (!m) return null;
  const z = !m[3] || m[3] === 'UTC' || m[3] === 'Z' ? 'Z' : m[3].replace(/^([+-]\d\d)(\d\d)$/, '$1:$2');
  const t = Date.parse(`${m[1]}T${m[2]}${z}`);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}
export async function gh(env, path, init = {}) {
  const r = await fetch(path.startsWith('https://') ? path : `https://api.github.com/repos/${REPO}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'nuoixe-admin',
      'x-github-api-version': '2022-11-28', ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  if (r.ok) tokenSeen = { expires: parseTokenExpiry(r.headers.get('github-authentication-token-expiration')) };
  if (r.status === 204) return null;
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    const hint = r.status === 401 || r.status === 403 ? ' Kiểm tra GH_TOKEN còn hạn và có quyền Contents + Actions (read and write).' : '';
    throw new GhError(r.status, `GitHub báo lỗi ${r.status}: ${data?.message || ''}.${hint}`);
  }
  return data;
}
export const graphql = async (env, query, variables) => {
  const d = await gh(env, 'https://api.github.com/graphql', { method: 'POST', body: JSON.stringify({ query, variables }) });
  if (d?.errors?.length) throw new GhError(502, `GitHub báo lỗi: ${d.errors[0].message}`);
  return d.data;
};
// Base64 ↔ UTF-8 (tiếng Việt có dấu)
export const toB64 = (s) => {
  const bytes = enc.encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
export const fromB64 = (s) => dec.decode(Uint8Array.from(atob(String(s).replace(/\s/g, '')), (c) => c.charCodeAt(0)));

// ---------- Dữ liệu build (ô số, xe, đường dẫn) ----------
// dist/admin/meta.json do bản build sinh ra: cùng bản với web đang chạy
let metaCache = null;
export async function meta(env) {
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


// ---------- Commit nhiều tệp một lần (Git Data API) ----------
// Cách dùng: head = await mainHead(env) → đọc tệp ở đúng bản head → commitFiles(env, head, message, changes).
// changes: [{ path, content }] (base64) | [{ path, sha }] (blob có sẵn, vd. khôi phục) | [{ path, delete: true }]
// Nhánh main đã đổi từ lúc đọc (có commit khác chen vào) thì GitHub từ chối → báo 409, không ghi đè thay đổi của người khác.
export const mainHead = async (env) => (await gh(env, '/git/ref/heads/main')).object.sha;
// Lệnh từ bot Zalo (adminCall) chạy chung code với trang quản trị: ghi rõ nguồn vào commit để nhật ký phân biệt được
export const sign = (env, message) => (env?.VIA_BOT ? `${message}\n\nQua bot Zalo.` : message);
export async function commitFiles(env, head, message, changes) {
  message = sign(env, message);
  const base = await gh(env, `/git/commits/${head}`);
  const tree = await Promise.all(changes.map(async (c) => {
    if (c.delete) return { path: c.path, mode: '100644', type: 'blob', sha: null };
    const sha = c.sha || (await gh(env, '/git/blobs', { method: 'POST', body: JSON.stringify({ content: c.content, encoding: 'base64' }) })).sha;
    return { path: c.path, mode: '100644', type: 'blob', sha };
  }));
  const t = await gh(env, '/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: base.tree.sha, tree }) });
  const next = await gh(env, '/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [head] }) });
  await gh(env, '/git/refs/heads/main', { method: 'PATCH', body: JSON.stringify({ sha: next.sha, force: false }) }).catch((e) => {
    if (e.status === 422 || e.status === 409) throw new GhError(409, 'Vừa có thay đổi khác lên GitHub cùng lúc. Tải lại rồi làm lại.');
    throw e;
  });
  return next.sha;
}
// Đọc tệp văn bản ở một bản (ref); không có thì null
export async function readText(env, path, ref = 'main') {
  const d = await gh(env, `/contents/${path}?ref=${encodeURIComponent(ref)}`).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
  if (!d) return null;
  // Tệp > 1 MB: API contents không kèm nội dung, lấy qua blob
  const content = d.content || (await gh(env, `/git/blobs/${d.sha}`)).content;
  return { text: fromB64(content), sha: d.sha };
}
// Danh sách tệp trong một thư mục ở một bản; không có thư mục thì []
export async function listDir(env, path, ref = 'main') {
  const d = await gh(env, `/contents/${path}?ref=${encodeURIComponent(ref)}`).catch((e) => (e.status === 404 ? [] : Promise.reject(e)));
  return Array.isArray(d) ? d.filter((x) => x.type === 'file').map((x) => ({ path: x.path, name: x.name, sha: x.sha, size: x.size })) : [];
}
export const commitInfo = (c) => ({ sha: c.sha, short: c.sha.slice(0, 7), message: c.commit.message.split('\n')[0], body: c.commit.message.split('\n').slice(2).join('\n'), author: c.commit.author?.name || '', at: c.commit.author?.date, url: c.html_url });
