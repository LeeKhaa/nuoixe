// Build: chạy mọi route trong app/routes.js → ghi ra dist/ thành HTML tĩnh.
//   1. Xoá dist/, chép public/ sang, sinh css/tokens.css từ design/tokens.json
//   2. Mỗi route: controller trả { view, data } → render → dist/<path>/index.html
//   3. Trang 404 → dist/404.html; sitemap.xml, robots.txt, rss.xml
//   4. Gắn ?v=<mã> vào mọi link CSS/JS (đổi code là trình duyệt tải bản mới, nên CSS/JS được cache lâu)
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { routes, notFound, browserModels } from '../app/routes.js';
import { render } from '../app/core/render.js';
import { tokensCss } from './tokens.js';
import { site } from '../app/config.js';
import { sitemap, robots, adsTxt } from '../app/controllers/seo.controller.js';
import { rss, aiBrief, searchIndex } from '../app/controllers/blog.controller.js';
import * as blog from '../app/models/blog.model.js';
import { checkPost } from '../app/models/blog.check.js';
import * as adminCtrl from '../app/controllers/admin.controller.js';
import { summarize } from '../worker/admin.js';
import { gopReact } from './gop-react.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

function outFile(urlPath) {
  return urlPath === '/' ? path.join(DIST, 'index.html') : path.join(DIST, urlPath, 'index.html');
}

function write(file, html) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

// Rút gọn CSS khi chép vào dist/ (bỏ chú thích, khoảng trắng thừa); bản gốc trong public/ giữ nguyên để đọc, sửa.
// Chuỗi trong nháy để nguyên (không có chuỗi nào chứa /*). Không đụng dấu cách quanh + - trong calc(), quanh : (selector "a :hover" khác "a:hover").
export function minCss(css) {
  const keep = [];
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '') // chú thích bỏ trước: trong chú thích có dấu ' lẻ
    .replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (m) => `\u0000${keep.push(m) - 1}\u0000`)
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>])\s*/g, '$1')
    .replace(/;}/g, '}')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i])
    .trim();
}

export async function build({ react = false } = {}) {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true });
  write(path.join(DIST, 'css', 'tokens.css'), tokensCss());
  for (const f of fs.readdirSync(path.join(DIST, 'css')).filter((f) => f.endsWith('.css'))) {
    const file = path.join(DIST, 'css', f);
    fs.writeFileSync(file, minCss(fs.readFileSync(file, 'utf8')));
  }
  // Model thuần dùng lại trên trình duyệt: một công thức, không chép tay
  for (const f of browserModels) fs.cpSync(path.join(ROOT, 'app/models', f), path.join(DIST, 'js/models', f));

  // Bài blog sai (tiêu đề, mô tả, link, xe) thì dừng build: web giữ bản cũ, bài lỗi không lên
  const paths = new Set(routes.map((r) => r.path));
  const bad = blog.all().flatMap((p) => checkPost(p, { paths }).map((m) => `- Bài "${p.slug}": ${m}`));
  if (bad.length) throw new Error(`Bài blog chưa đạt, chưa đăng được:\n${bad.join('\n')}`);
  const redirErr = checkRedirects(fs.readFileSync(path.join(ROOT, 'public/_redirects'), 'utf8'), paths);
  if (redirErr.length) throw new Error(`public/_redirects sai:\n${redirErr.join('\n')}`);

  const pages = [];
  for (const route of routes) {
    const { view, data } = await route.handler();
    write(outFile(route.path), render(view, data));
    if (!route.draft && !route.nositemap && !route.noindex) pages.push(route.lastmod ? { path: route.path, lastmod: route.lastmod } : route.path); // bài nháp, trang trùng (canonical nơi khác), trang noindex không vào sitemap
  }
  const { view, data } = await notFound();
  write(path.join(DIST, '404.html'), render(view, data));
  write(path.join(DIST, 'sitemap.xml'), sitemap(pages));
  write(path.join(DIST, 'robots.txt'), robots());
  if (adsTxt()) write(path.join(DIST, 'ads.txt'), adsTxt());
  write(path.join(DIST, 'rss.xml'), rss());
  write(path.join(DIST, 'blog', 'tim-bai.json'), searchIndex()); // ô tìm bài khi blog nhiều trang
  write(path.join(DIST, 'huong-dan-ai.md'), aiBrief());
  // Mã commit của bản đang chạy: Action IndexNow đọc file này để biết Cloudflare đã deploy xong chưa
  write(path.join(DIST, 'ban-dung.txt'), `${commitSha()}\n`);
  // Trang quản trị: giao diện + dữ liệu cho trình soạn bài; marked chạy trên trình duyệt để xem trước bài
  const ad = adminCtrl.page();
  write(path.join(DIST, 'admin', 'index.html'), render(ad.view, ad.data, 'layouts/admin'));
  write(path.join(DIST, 'admin', 'meta.json'), JSON.stringify(adminMeta(paths)));
  fs.cpSync(path.join(ROOT, 'node_modules/marked/lib/marked.esm.js'), path.join(DIST, 'js/vendor/marked.js'));
  const v = assetVersion();
  if (react) console.log(`Bản React: ${gopReact(DIST, { v })} trang`);
  versionAssets(DIST, v);
  writeServiceWorker(routes.map((r) => r.path));
  addCsp();
  return pages.map((p) => p.path || p);
}

// Chuyển hướng không được che trang đang có (vd. khôi phục bài mà còn dòng 301 cũ) và phải trỏ tới trang có thật
export function checkRedirects(text, paths) {
  const errs = [];
  for (const line of text.split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const [from, to] = t.split(/\s+/);
    if (paths.has(from)) errs.push(`- ${from} đang có trang nhưng vẫn bị chuyển hướng tới ${to}: xoá dòng này.`);
    if (to?.startsWith('/') && !/[*:]/.test(to) && !paths.has(to.split(/[?#]/)[0])) errs.push(`- ${from} chuyển tới ${to} nhưng ${to} không có trang.`);
  }
  return errs;
}

// Script viết thẳng trong HTML được chạy (không tính khối dữ liệu JSON, JSON-LD)
const RUNNABLE = /<script(?![^>]*\bsrc=)(?![^>]*type="application\/(?:ld\+)?json")[^>]*>([\s\S]*?)<\/script>/g;
export function inlineHashes(htmls) {
  const set = new Set();
  for (const h of htmls) for (const m of h.matchAll(RUNNABLE)) set.add(`'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
  return [...set].sort();
}

// Content-Security-Policy: trình duyệt chỉ chạy script của web, các đoạn script trong trang có mã băm khớp,
// Cloudflare Web Analytics và Turnstile (chống spam trợ lý). Lỡ ai chèn được mã lạ vào trang thì mã đó không chạy.
// Mã băm tính lại mỗi lần build nên sửa đoạn script trong layout không cần sửa tay ở đây.
// Trang React nhúng dữ liệu riêng từng trang trong <script> nên CSP đặt trong <meta> của từng trang (mã băm của
// chính trang đó); header chỉ giữ frame-ancestors (thẻ meta không nhận chỉ thị này).
export function cspValue(hashes, { meta = false } = {}) {
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(' ')} https://static.cloudflareinsights.com https://challenges.cloudflare.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self' https://cloudflareinsights.com https://static.cloudflareinsights.com",
    'frame-src https://challenges.cloudflare.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    !meta && "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].filter(Boolean).join('; ');
}

function addCsp() {
  // Bật quảng cáo AdSense thì quảng cáo cần tải từ rất nhiều tên miền Google: bỏ CSP thay vì chặn nhầm quảng cáo
  if (site.adsenseClient) return;
  for (const f of fs.readdirSync(DIST, { recursive: true }).filter((f) => f.endsWith('.html'))) {
    const file = path.join(DIST, f);
    const html = fs.readFileSync(file, 'utf8');
    const tag = `<meta http-equiv="Content-Security-Policy" content="${cspValue(inlineHashes([html]), { meta: true })}">`;
    const out = html.replace(/<meta charset="utf-8"\s*\/?>/i, (m) => m + tag);
    if (out === html) throw new Error(`${f}: không có <meta charset> để chèn CSP`);
    fs.writeFileSync(file, out);
  }
  fs.appendFileSync(path.join(DIST, '_headers'), "\n# Tạo lúc build (scripts/build.js → addCsp); phần còn lại của CSP nằm trong <meta> từng trang\n/*\n  Content-Security-Policy: frame-ancestors 'none'\n");
}

// Dữ liệu trang quản trị + tóm tắt sẵn từng bài (kèm sha tệp trong git): danh sách bài chỉ tính lại bài đã đổi sau bản build
function adminMeta(paths) {
  const m = adminCtrl.meta(paths);
  const dir = path.join(ROOT, 'content/blog');
  m.posts = {};
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md') && !x.startsWith('_'))) {
    const buf = fs.readFileSync(path.join(dir, f));
    const slug = f.replace(/\.md$/, '');
    m.posts[slug] = { sha: crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf])).digest('hex'), ...summarize(buf.toString('utf8'), slug, m) };
  }
  return m;
}

// Cloudflare Workers Builds đặt WORKERS_CI_COMMIT_SHA; chạy máy khác thì hỏi git
function commitSha() {
  if (process.env.WORKERS_CI_COMMIT_SHA) return process.env.WORKERS_CI_COMMIT_SHA;
  try { return execSync('git rev-parse HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'unknown'; }
}

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));

// Một mã phiên bản cho cả bản build = băm nội dung mọi file CSS/JS.
// Trang thi bằng lái lưu sẵn để dùng khi mất mạng (tổng quan, thi thử, ôn tập, sa hình, mẹo) của mỗi loại bằng
export const OFFLINE_PAGE = /^\/thi-bang-lai-[a-z0-9-]+?(\/(thi-thu|on-tap|luyen-sa-hinh|meo-nho))?$/;
// Danh sách tệp cho service worker: các trang trên + CSS/JS/font chúng dùng (theo cả import trong JS và url() trong CSS)
export function offlineFiles(paths, dist = DIST) {
  const pages = paths.filter((p) => OFFLINE_PAGE.test(p) && fs.existsSync(path.join(dist, p, 'index.html')));
  const files = new Set(['/favicon.svg']);
  const seen = new Set();
  const visit = (url) => {
    if (seen.has(url)) return;
    seen.add(url);
    const local = path.join(dist, new URL(url, 'https://x').pathname);
    if (!fs.existsSync(local)) return;
    files.add(url);
    const text = fs.readFileSync(local, 'utf8');
    const base = new URL(url, 'https://x');
    const refs = url.split('?')[0].endsWith('.js')
      ? [...text.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)].map((m) => m[1])
      : url.split('?')[0].endsWith('.css') ? [...text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:')) : [];
    for (const r of refs) { const u = new URL(r, base); visit(u.pathname + u.search); }
  };
  for (const p of pages) {
    const html = fs.readFileSync(path.join(dist, p, 'index.html'), 'utf8');
    for (const m of html.matchAll(/(?:href|src)="(\/(?:css|js|fonts|assets)\/[^"]+)"/g)) visit(m[1]);
  }
  return [...pages, ...[...files].sort()];
}
export function writeServiceWorker(paths, dist = DIST) {
  const list = offlineFiles(paths, dist);
  const hash = crypto.createHash('sha256');
  for (const f of list) { const local = path.join(dist, f.split('?')[0], f.includes('.') ? '' : 'index.html'); if (fs.existsSync(local)) hash.update(fs.readFileSync(local)); }
  const src = fs.readFileSync(path.join(ROOT, 'app/offline/sw.js'), 'utf8')
    .replace("const VERSION = '__VERSION__';", 'const VERSION = ' + JSON.stringify(hash.digest('hex').slice(0, 10)) + ';')
    .replace('const PRECACHE = __PRECACHE__;', `const PRECACHE = ${JSON.stringify(list, null, 2)};`);
  fs.writeFileSync(path.join(dist, 'sw.js'), src);
  return list;
}

// Mã ?v: băm mọi tệp /css, /js (trừ /assets của Vite, tên tệp đã có băm)
export function assetVersion(dist = DIST) {
  const assets = walk(dist).filter((f) => /\.(css|js)$/.test(f) && !f.includes(`${path.sep}assets${path.sep}`)).sort();
  const hash = crypto.createHash('sha256');
  for (const f of assets) hash.update(fs.readFileSync(f));
  return hash.digest('hex').slice(0, 10);
}

export function versionAssets(dist = DIST, v = assetVersion(dist)) {
  const files = walk(dist);
  const assets = files.filter((f) => /\.(css|js)$/.test(f) && !f.includes(`${path.sep}assets${path.sep}`)).sort();
  for (const f of assets.filter((f) => f.endsWith('.js'))) {
    const src = fs.readFileSync(f, 'utf8');
    const out = src.replace(/((?:from|import)\s*\(?\s*)(['"])(\.{1,2}\/[^'"?]+\.js)\2/g, `$1$2$3?v=${v}$2`);
    if (out !== src) fs.writeFileSync(f, out);
  }
  for (const f of files.filter((f) => f.endsWith('.html'))) {
    const src = fs.readFileSync(f, 'utf8');
    const out = src.replace(/((?:href|src)=")(\/(?:css|js)\/[^"?]+\.(?:css|js))"/g, `$1$2?v=${v}"`);
    if (out !== src) fs.writeFileSync(f, out);
  }
  return v;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t = Date.now();
  // Lệnh build (Cloudflare, CI) dựng cả bản React; test gọi build() chỉ dựng bản cũ. NO_REACT=1 để bỏ qua.
  const pages = await build({ react: process.env.NO_REACT !== '1' });
  console.log(`Đã build ${pages.length} trang + 404 vào dist/ (${Date.now() - t} ms)`);
}
