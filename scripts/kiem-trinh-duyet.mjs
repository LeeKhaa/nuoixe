// Kiểm tra bản build (dist/) bằng trình duyệt thật (Chromium qua Playwright), chạy trong CI sau npm run build.
// Mỗi trang: lỗi JavaScript, vi phạm CSP (đọc từ dist/_headers như Cloudflare), xê dịch bố cục (CLS) quá 0,1,
// link nội bộ trỏ tới trang không có. Điện thoại (390 và 360 px): tràn ngang, vùng chạm < 40 px, chữ < 12 px,
// nút nổi chồng nhau. Thêm vài luồng chính: thi thử, thi khi mất mạng, menu ☰.
// Chạy: node scripts/kiem-trinh-duyet.mjs   (cần gói playwright và Chromium: npx playwright install chromium)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const loadPlaywright = () => {
  for (const base of [import.meta.url, 'file:///opt/node-tools/']) { try { return createRequire(base)('playwright'); } catch { /* thử chỗ khác */ } }
  throw new Error('Chưa có gói playwright: npm i --no-save playwright && npx playwright install chromium');
};

// ----- Máy chủ tĩnh giống Cloudflare: bỏ / cuối, trang lỗi 404.html, header từ _headers -----
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
export function headerRules(text) {
  const rules = []; let cur = null;
  for (const line of text.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { cur = { pattern: line.trim(), headers: {} }; rules.push(cur); continue; }
    const i = line.indexOf(':');
    if (cur && i > 0) cur.headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return rules;
}
const matches = (pattern, p) => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`).test(p);
export function resolveFile(p) {
  const clean = decodeURIComponent(p.split(/[?#]/)[0]).replace(/\/+$/, '') || '/';
  const cands = clean === '/' ? ['index.html'] : [clean.slice(1), `${clean.slice(1)}/index.html`];
  for (const c of cands) { const f = path.join(DIST, c); if (f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile()) return f; }
  return null;
}
function serve() {
  const rules = headerRules(fs.readFileSync(path.join(DIST, '_headers'), 'utf8'));
  const server = http.createServer((req, res) => {
    const p = req.url.split('?')[0];
    if (p.startsWith('/api/')) { res.writeHead(204); res.end(); return; } // đếm lượt, trợ lý: không có ở đây
    let f = resolveFile(p), code = 200;
    if (!f) { f = path.join(DIST, '404.html'); code = 404; }
    const headers = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' };
    for (const r of rules) if (matches(r.pattern, p)) Object.assign(headers, r.headers);
    delete headers['strict-transport-security']; delete headers['upgrade-insecure-requests'];
    if (headers['content-security-policy']) headers['content-security-policy'] = headers['content-security-policy'].replace(/;\s*upgrade-insecure-requests/, '');
    res.writeHead(code, headers);
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

// ----- Danh sách trang: mọi trang trong sitemap trừ trang từng câu thi và bài blog (lấy mẫu) -----
export function pickPages(sitemap) {
  const all = [...sitemap.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1] || '/');
  const blog = all.filter((p) => p.startsWith('/blog/'));
  const cau = all.filter((p) => /\/cau-\d+$/.test(p));
  const xe = all.filter((p) => /^\/(xe|gia-lan-banh)\/[^/]+$/.test(p));
  const oto = all.filter((p) => /^\/o-to\/[^/]+$/.test(p));
  const hang = all.filter((p) => /^\/(o-to\/hang|o-to\/loai|so-sanh-o-to)\/[^/]+$/.test(p));
  const mau = new Set([...blog, ...cau, ...xe, ...oto, ...hang]);
  const rest = all.filter((p) => !mau.has(p));
  const every = (list, n) => list.filter((_, i) => i % Math.max(1, Math.floor(list.length / n)) === 0).slice(0, n);
  return [...rest, ...every(blog, 12), ...every(cau, 4), ...every(xe, 8), ...every(oto, 8), ...every(hang, 4), '/khong-co-trang-nay'];
}

const IGNORE_CONSOLE = /Failed to load resource|net::ERR|cloudflareinsights|challenges\.cloudflare/;
const INIT = () => {
  window.__csp = []; window.__cls = 0;
  addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI || ''} ${e.sourceFile || ''}:${e.lineNumber || ''}`));
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
};

// Điện thoại: vùng chạm < 40px (trừ link nằm trong dòng chữ), chữ < 12px (logo 11px), nút nổi chồng nhau
export const MOBILE_UI = () => {
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden], .visually-hidden, [aria-hidden="true"], .site-nav:not(.is-open)'); };
  const name = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : ''} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)}"`;
  const tap = [];
  for (const el of document.querySelectorAll('a[href], button, select, input:not([type=hidden]), summary, [role=button]')) {
    if (!vis(el) || el.disabled) continue;
    const cs = getComputedStyle(el);
    if (el.tagName === 'A' && cs.display === 'inline') continue; // link trong câu chữ (WCAG 2.5.8 cho phép)
    if (el.tagName === 'INPUT' && /checkbox|radio/.test(el.type) && el.closest('label')) continue; // bấm cả nhãn
    const r = el.getBoundingClientRect();
    const after = parseFloat(getComputedStyle(el, '::after').getPropertyValue('inset')) || 0; // vùng chạm nới bằng ::after
    if (Math.min(r.height, r.width) - 2 * after < 40) tap.push(`${name(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  const small = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() ? 1 : 2) });
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement;
    if (!el || !vis(el) || el.closest('svg, script, style, noscript')) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < (el.closest('.logo__t') ? 11 : 12)) small.push(`${name(el)} ${fs}px`);
  }
  const fixed = [...document.querySelectorAll('.chat-launcher, .to-top.is-on, .result-bar')].filter(vis).map((el) => [el, el.getBoundingClientRect()]);
  const overlap = [];
  for (let i = 0; i < fixed.length; i++) for (let j = i + 1; j < fixed.length; j++) {
    const [a, A] = fixed[i], [b, B] = fixed[j];
    if (A.left < B.right && B.left < A.right && A.top < B.bottom && B.top < A.bottom) overlap.push(`${name(a)} chồng ${name(b)}`);
  }
  return { tap: [...new Set(tap)], small: [...new Set(small)], overlap };
};

async function checkPage(ctx, base, p, mobile, problems, links) {
  const pg = await ctx.newPage();
  const err = [];
  pg.on('pageerror', (e) => err.push(`lỗi JS: ${e.message}`));
  pg.on('console', (m) => { if (m.type() === 'error' && !IGNORE_CONSOLE.test(m.text())) err.push(`console: ${m.text()}`); });
  let status = 0;
  try { status = (await pg.goto(base + p, { waitUntil: 'load', timeout: 30000 }))?.status() || 0; } catch (e) { err.push(`không mở được: ${e.message.split('\n')[0]}`); }
  await pg.waitForTimeout(mobile ? 1200 : 400);
  const info = await pg.evaluate(() => ({
    csp: window.__csp || [], cls: window.__cls || 0,
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    links: [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')),
  })).catch(() => ({ csp: [], cls: 0, over: 0, links: [] }));
  const where = `${p} (${mobile ? `điện thoại ${ctx.__w || ''}`.trim() : 'máy tính'})`;
  if (p === '/khong-co-trang-nay' ? status !== 404 : status !== 200) err.push(`mã trả về ${status}`);
  for (const c of info.csp) err.push(`CSP chặn: ${c}`);
  if (mobile && info.over > 1) err.push(`tràn ngang ${info.over}px`);
  if (mobile && info.cls > 0.1) err.push(`xê dịch bố cục CLS ${info.cls.toFixed(3)}`);
  if (mobile) {
    const ui = await pg.evaluate(MOBILE_UI).catch(() => ({ tap: [], small: [], overlap: [] }));
    if (ui.tap.length) err.push(`vùng chạm < 40px: ${ui.tap.slice(0, 4).join(', ')}${ui.tap.length > 4 ? ` (+${ui.tap.length - 4})` : ''}`);
    if (ui.small.length) err.push(`chữ < 12px: ${ui.small.slice(0, 4).join(', ')}`);
    for (const o of ui.overlap) err.push(`nút nổi chồng nhau: ${o}`);
  }
  for (const e of err) problems.push(`${where}: ${e}`);
  for (const l of info.links) links.add(l);
  await pg.close();
}

// Bấm tới khi trang phản hồi: máy chậm thì nút dựng sẵn hiện trước khi React gắn sự kiện, cú bấm đầu bị mất.
// Nút hỏng thật thì hết giờ và báo lỗi.
async function clickUntil(pg, button, shown, timeout = 30000) {
  for (const end = Date.now() + timeout; ;) {
    await pg.click(button, { timeout: 2000 }).catch(() => {}); // cú trước đã ăn thì nút ẩn đi
    if (await pg.waitForSelector(shown, { timeout: 2000 }).then(() => true, () => false)) return;
    if (Date.now() > end) throw new Error(`bấm ${button} không có phản hồi`);
  }
}

// Thi thử: bắt đầu, chọn ý, nộp bài, có kết quả
async function flowExam(ctx, base, problems) {
  const pg = await ctx.newPage();
  const err = []; pg.on('pageerror', (e) => err.push(e.message));
  await pg.goto(`${base}/thi-bang-lai-xe-may/thi-thu`);
  await clickUntil(pg, '#gx-start', '#gx-exam:not([hidden])');
  await pg.locator('.gx-main button, .gx-main [role="radio"], .gx-main label').first().click().catch(() => err.push('không chọn được ý'));
  pg.once('dialog', (d) => d.accept());
  await pg.click('[data-r="submit"]');
  await pg.waitForSelector('#gx-result:not([hidden])', { timeout: 10000 }).catch(() => err.push('nộp bài không ra kết quả'));
  for (const e of err) problems.push(`Luồng thi thử: ${e}`);
  await pg.close();
}

// Menu ☰ trên điện thoại khi đã cuộn giữa bài: đầu trang (nút ✕) vẫn ở trên cùng, bấm ✕ đóng được, giữ chỗ đang đọc
async function flowMenu(browser, base, problems) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
  const pg = await ctx.newPage();
  try {
    // bài dài nhất (trang bài viết, không phải trang chủ đề) để chắc chắn cuộn được tới giữa bài
    const post = fs.readdirSync(path.join(DIST, 'blog'), { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(DIST, 'blog', d.name, 'index.html')))
      .map((d) => ({ n: d.name, html: fs.readFileSync(path.join(DIST, 'blog', d.name, 'index.html'), 'utf8') }))
      .filter((d) => d.html.includes('class="bl-art"'))
      .sort((a, b) => b.html.length - a.html.length)[0].n;
    await pg.goto(`${base}/blog/${post}`);
    await pg.evaluate(() => window.scrollTo(0, 2000));
    const y = await pg.evaluate(() => window.scrollY);
    await pg.tap('.site-header__menu');
    const top = await pg.evaluate(() => document.querySelector('.site-header__menu').getBoundingClientRect().top);
    if (top < 0 || top > 60) throw new Error(`nút ✕ nằm ở ${Math.round(top)}px, không thấy trên màn hình`);
    await pg.tap('.site-header__menu', { timeout: 3000 });
    const after = await pg.evaluate(() => ({ open: document.getElementById('site-nav').classList.contains('is-open'), y: window.scrollY }));
    if (after.open) throw new Error('bấm ✕ không đóng menu');
    if (Math.abs(after.y - y) > 2) throw new Error(`đóng menu làm trang nhảy từ ${y} về ${after.y}`);
  } catch (e) { problems.push(`Luồng menu điện thoại: ${e.message.split('\n')[0]}`); }
  await ctx.close();
}

// Thi khi mất mạng: lưu vào máy, tắt mạng, mở lại trang thi thử
async function flowOffline(browser, base, problems) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
  const pg = await ctx.newPage();
  try {
    await pg.goto(`${base}/thi-bang-lai-xe-may/thi-thu`);
    await clickUntil(pg, '[data-r="off-save"]', '[data-r="off-save"][disabled], #gx-off.is-done');
    await pg.waitForSelector('#gx-off.is-done', { timeout: 60000 });
    await ctx.setOffline(true);
    await pg.goto(`${base}/thi-bang-lai-xe-may/thi-thu`);
    await clickUntil(pg, '#gx-start', '#gx-exam:not([hidden])');
  } catch (e) { problems.push(`Luồng thi khi mất mạng: ${e.message.split('\n')[0]}`); }
  await ctx.close();
}

// Chạy n việc cùng lúc; số xê dịch bố cục không đổi vì mỗi trang mở ở tab riêng
async function pool(list, n, fn) {
  const queue = [...list];
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) await fn(queue.shift()); }));
}

export async function main() {
  const { chromium } = loadPlaywright();
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const pages = pickPages(fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8'));
  const redirects = new Set(fs.readFileSync(path.join(DIST, '_redirects'), 'utf8').split('\n').filter((l) => l.trim() && !l.trim().startsWith('#')).map((l) => l.trim().split(/\s+/)[0]));
  const browser = await chromium.launch();
  const problems = [], links = new Set();
  const t = Date.now();
  const main = pages.filter((p) => !p.startsWith('/blog/') && !/\/cau-\d+$/.test(p));
  // Điện thoại 390 (mọi trang) + 360 (máy nhỏ, trang chính) + máy tính 1440
  const pass = async ([w, h, mobile, list]) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    ctx.__w = w;
    await ctx.addInitScript(INIT);
    await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort()); // không gọi ra ngoài (Cloudflare Analytics, Turnstile)
    await pool(list, 3, (p) => checkPage(ctx, base, p, mobile, problems, links));
    if (!mobile) await flowExam(ctx, base, problems);
    await ctx.close();
  };
  await Promise.all([[390, 844, true, pages], [360, 740, true, main], [1440, 900, false, main]].map(pass));
  await flowOffline(browser, base, problems);
  await flowMenu(browser, base, problems);
  for (const l of links) {
    const p = l.split(/[?#]/)[0];
    if (!p || p.startsWith('/api/') || p.startsWith('/cdn-cgi/')) continue;
    if (!resolveFile(p) && !redirects.has(p.replace(/\/+$/, ''))) problems.push(`Link hỏng: ${p}`);
  }
  await browser.close(); server.close();
  console.log(`Đã kiểm ${pages.length} trang (điện thoại 390 + 360, máy tính), ${links.size} link nội bộ, 3 luồng, trong ${Math.round((Date.now() - t) / 1000)} giây.`);
  if (problems.length) { console.log(`\n${problems.length} lỗi:\n- ${[...new Set(problems)].join('\n- ')}`); process.exitCode = 1; } else console.log('Không có lỗi.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
