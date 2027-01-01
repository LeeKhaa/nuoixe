import { test } from 'node:test';
import assert from 'node:assert/strict';
import { site } from '../app/config.js';
import * as xe from '../app/models/xe.model.js';
import * as xeCtrl from '../app/controllers/xe.controller.js';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { build } from '../scripts/build.js';
import { routes } from '../app/routes.js';
import { vnToday } from '../app/models/moc.model.js';
import { ron95, dau } from '../app/models/xang.model.js';
import { fuelMonthly } from '../app/models/chiphi.model.js';
import { formatSo, formatVND } from '../app/models/so.js';

// Giá xăng cập nhật tự động mỗi ngày → số kỳ vọng tính từ giá hiện tại, không viết cứng
const PRICE = ron95().price;
const re = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fuelVnd = (km, l100) => formatSo(Math.round(fuelMonthly({ kmPerDay: km, daysPerMonth: 26, l100, fuelPrice: PRICE }).cost));

// Dựng đủ như Cloudflare (bản cũ + React gộp vào dist)
const pages = await build({ react: true });
// HTML do React dựng: bỏ <!-- --> React chèn giữa các đoạn chữ, thẻ tự đóng "/>" viết lại như HTML thường,
// charSet → charset, &#x27; → ' để test đọc được như bản Mustache cũ
const tidy = (s) => s.replace(/<!-- -->/g, '').replace(/\s*\/>/g, '>').replace(/&#x27;/g, "'").replace(/ (hidden|data-[a-z-]+)=""/g, ' $1');
const read = (p) => { const s = fs.readFileSync(new URL(`../dist${p}`, import.meta.url), 'utf8'); return p.endsWith('.html') ? tidy(s) : s; };

test('mỗi route có đường dẫn riêng, bắt đầu bằng /', () => {
  const paths = routes.map((r) => r.path);
  assert.equal(new Set(paths).size, paths.length);
  for (const p of paths) assert.match(p, /^\//);
});

test('build ra trang chủ, 404 và file tĩnh', () => {
  assert.deepEqual(pages, routes.filter((r) => !r.draft && !r.nositemap && !r.noindex).map((r) => r.path));
  for (const f of ['/index.html', '/404.html', '/css/tokens.css', '/css/components.css', '/css/main.css', '/js/chat.js', '/favicon.svg', '/_headers', '/robots.txt']) {
    assert.ok(fs.existsSync(new URL(`../dist${f}`, import.meta.url)), `thiếu ${f}`);
  }
});

test('trang chủ có tiêu đề, mô tả, canonical, ngôn ngữ vi', () => {
  const html = read('/index.html');
  assert.match(html, /<html lang="vi"[ >]/);
  assert.match(html, /<title>Cẩm Nang Xe Việt – .+<\/title>/);
  assert.match(html, /<meta name="description" content=".{50,}">/);
  assert.ok(html.includes(`<link rel="canonical" href="${site.url}/">`));
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, 'đúng 1 thẻ h1');
});

test('trang chủ: giá xăng kỳ này, thuế phí khi mua xe, mốc quy định (dữ liệu có nguồn, trang không ghi chú nguồn)', async () => {
  const html = read('/index.html');
  const moc = await import('../app/models/moc.model.js');
  const fees = JSON.parse(fs.readFileSync(new URL('../data/phi-lan-banh.json', import.meta.url), 'utf8'));
  const x = ron95();
  assert.ok(html.includes(`<strong>${formatSo(x.price)}</strong>`), 'giá xăng');
  assert.match(html, /<p class="hm-fuel__foot">Áp dụng từ <b>\d{2}\/\d{2}\/\d{4}<\/b>|<p class="hm-fuel__foot">Áp dụng từ <span>xăng /);
  if (dau()) assert.ok(html.includes(`<strong>${formatSo(dau().price)}</strong>`), 'giá dầu');
  assert.doesNotMatch(html, /Kỳ trước|<dt>Vùng 2/);
  assert.doesNotMatch(html, /hm-next|Kỳ điều chỉnh tới/);
  assert.doesNotMatch(html, /Ví dụ: |hm-fuel__imp|Đi 30 km\/ngày bằng/);
  assert.ok(html.includes(`${fees.baoHiem.fee.toLocaleString('vi-VN').replace(/,/g, '.')}`), 'bảo hiểm');
  assert.deepEqual(moc.validate(), []);
  for (const m of moc.list('2026-12-06')) assert.ok(m.sources.length > 0, `${m.title}: dữ liệu vẫn có nguồn`);
  // Trang chủ hiện tối đa 5 mốc: 2 mốc vừa áp dụng + các mốc sắp tới gần nhất
  const shown = [...html.matchAll(/<li data-date="([\d-]+)">/g)].map((m) => m[1]);
  assert.ok(shown.length > 0 && shown.length <= 5, 'số mốc');
  const today = moc.vnToday();
  const next = moc.list(today).find((m) => !m.done);
  if (next) assert.ok(html.includes(next.title), 'mốc sắp tới gần nhất');
  assert.doesNotMatch(html, /Chưa gồm chênh giá đại lý|Xe của bạn có phải kiểm định khí thải\?|bài và công cụ/, 'bỏ ghi chú dưới bảng, mốc và chủ đề');
  assert.doesNotMatch(html, /Ăn xăng ít nhất|car-row|class="hm-tool"/);
  assert.doesNotMatch(html, /Nguồn: |lấy từ trang chính thức/);
});

test('mốc quy định: thiếu nguồn hoặc chưa duyệt thì báo lỗi; trạng thái theo ngày', async () => {
  const moc = await import('../app/models/moc.model.js');
  const item = { date: '2028-01-01', title: 'a', desc: 'b', sources: [{ name: 'x', url: 'https://x' }], reviewed: '2026-12-06' };
  assert.deepEqual(moc.validate({ items: [item] }), []);
  assert.match(moc.validate({ items: [{ ...item, sources: [] }] }).join(), /nguồn/);
  assert.match(moc.validate({ items: [{ ...item, reviewed: '' }] }).join(), /duyệt/);
  assert.deepEqual(moc.list('2027-12-31', { items: [item] }).map((m) => m.done), [false]);
  assert.deepEqual(moc.list('2028-01-01', { items: [item] }).map((m) => m.done), [true]);
});

test('giá xăng: kỳ điều chỉnh tới là thứ Năm sau kỳ đang áp dụng', async () => {
  const { nextAdjustment } = await import('../app/models/xang.model.js');
  assert.equal(nextAdjustment('2026-12-03T15:00', '2026-12-06'), '2026-12-10');
  assert.equal(nextAdjustment('2026-12-03T15:00', '2026-12-03'), '2026-12-10');
  assert.equal(nextAdjustment('2026-12-03T15:00', '2026-12-11'), '2026-12-17');
});

test('trang 404 không cho Google index', () => {
  const html = read('/404.html');
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(html, /rel="canonical"/);
});

test('không còn sót thẻ {{ }} chưa thay trong HTML', () => {
  // Bỏ JSON-LD: JSON lồng nhau có "}}" hợp lệ
  // Bỏ mọi <script> (JSON-LD, dữ liệu React: JSON lồng nhau có "}}" hợp lệ)
  const html = (p) => read(p).replace(/<script[^>]*>[\s\S]*?<\/script>/g, '');
  for (const p of ['/index.html', '/404.html']) assert.doesNotMatch(html(p), /\{\{|\}\}/, p);
});

test('trang câu có giải thích và câu liên quan; ôn câu sai, lệ phí thi hiện đúng', () => {
  for (const base of ['/thi-bang-lai-xe-may', '/thi-bang-lai-o-to']) {
    const html = read(`${base}/cau-303/index.html`);
    assert.match(html, /Vì sao đáp án 2 đúng\?/, base);
    assert.match(html, /Câu hỏi liên quan/, base);
    assert.match(read(`${base}/on-tap/index.html`), /data-v="sai" aria-pressed="true"/, base);
  }
  assert.match(read('/le-phi-thi-bang-lai/index.html'), /Thông tư 154\/2025\/TT-BTC/);
});

test('tokens.css sinh từ design/tokens.json, có theme sáng và tối', () => {
  const css = read('/css/tokens.css');
  assert.match(css, /--primary: #c2410c;/);
  assert.match(css, /\[data-theme="dark"\]/);
  assert.match(css, /\.t-h1 ?\{/);
});

test('CSS trong dist/ được rút gọn, giữ nguyên chuỗi và calc()', async () => {
  const { minCss } = await import('../scripts/build.js');
  assert.equal(minCss('/* chú thích của tôi */\n.a > .b ,\n.c {\n  content: "  x ; y  ";\n  width: calc(100% - 2px);\n}\n'), '.a>.b,.c{content: "  x ; y  ";width: calc(100% - 2px)}');
  assert.equal(minCss('a :hover{color: red}'), 'a :hover{color: red}', 'dấu cách trước : là selector con, phải giữ');
  const src = fs.readFileSync(new URL('../public/css/main.css', import.meta.url), 'utf8');
  const out = read('/css/main.css');
  assert.ok(out.length < src.length * 0.9 && !out.includes('/*'));
});

test('CSS trang chỉ dùng biến, không viết mã màu trực tiếp', () => {
  for (const f of ['main.css', 'mobile.css']) {
    const css = fs.readFileSync(new URL(`../public/css/${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, f);
  }
});

// ---------- GĐ2: trang Chi phí nuôi xe ----------
test('trang chi phí: thông số chung, chọn tới 4 xe, bảng so tính sẵn, dữ liệu cho JS', () => {
  const html = read('/chi-phi-nuoi-xe/index.html');
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1);
  for (const id of ['km', 'days', 'weekend', 'price', 'parking', 'wash', 'oilCost', 'oilKm', 'service', 'insurance', 'l100', 'cp-add', 'cp-pick', 'cp-q', 'cp-table']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.equal((html.match(/class="cp-car"/g) || []).length, 1, 'mặc định 1 xe');
  // Hàng xăng và hàng tổng của bảng mặc định (Air Blade 160, 30 km/ngày) đã tính sẵn lúc build
  assert.match(html, new RegExp(`cp-row--xang"[^>]*><th scope="row">Xăng</th><td class="is-num"><span class="cp-v">${re(fuelVnd(30, 2.23))}\u00a0đ<`), 'tiền xăng mặc định');
  assert.match(html, /cp-row--total cp-total"[^>]*><th scope="row">Tổng mỗi tháng<\/th>/);
  assert.doesNotMatch(html, /cp-row--diff/, '1 xe thì không có hàng chênh lệch');
  assert.match(html, /tối đa 4 xe · đã chọn 1/);
  for (const k of ['Honda', 'Yamaha']) assert.match(html, new RegExp(`data-brand="${k}">${k}</button>`), k);
  assert.ok(html.includes(`<link rel="canonical" href="${site.url}/chi-phi-nuoi-xe">`));
});

test('mọi ô nhập có nhãn, chỗ báo lỗi và gợi ý', () => {
  const html = read('/chi-phi-nuoi-xe/index.html') + read('/tra-gop-xe-may/index.html');
  for (const [, id] of html.matchAll(/<input class="field__input" id="([^"]+)"/g)) {
    assert.match(html, new RegExp(`<label class="field__label[^"]*" for="${id}"`), `nhãn ${id}`);
    assert.match(html, new RegExp(`id="${id}-err"`), `lỗi ${id}`);
  }
});

test('không còn JS trang cũ: công cụ, trình soạn bài /admin chạy trong bản React', () => {
  assert.ok(!fs.existsSync(new URL('../dist/js/models', import.meta.url)), 'không chép model ra /js/models');
  assert.ok(!fs.existsSync(new URL('../dist/js/admin', import.meta.url)), 'màn hình /admin đã là React');
  for (const js of ['chi-phi.js', 'tra-gop.js', 'nuoixe.js']) assert.ok(!fs.existsSync(new URL(`../dist/js/${js}`, import.meta.url)), `${js} đã bỏ`);
});

test('link nội bộ không gãy', () => {
  const pagesHtml = ['/index.html', '/chi-phi-nuoi-xe/index.html', '/tra-gop-xe-may/index.html', '/404.html', '/xe/index.html',
    ...fs.readdirSync(new URL('../dist/xe/', import.meta.url)).filter((d) => !d.includes('.')).map((d) => `/xe/${d}/index.html`)].map(read).join('\n');
  for (const [, href] of pagesHtml.matchAll(/href="(\/[^"#?]*)"/g)) {
    const file = href.endsWith('/') ? `${href}index.html` : /\.[a-z0-9]+$/.test(href) ? href : `${href}/index.html`;
    assert.ok(fs.existsSync(new URL(`../dist${file}`, import.meta.url)), `gãy: ${href}`);
  }
});

// ---------- GĐ3: trang Trả góp ----------
test('trang trả góp: bảng nhập các gói (mỗi gói 1 cột), bảng so tính sẵn, câu kết luận, giải thích', () => {
  const html = read('/tra-gop-xe-may/index.html');
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1);
  for (const id of ['xe', 'price', 'ten', 'ten2', 'method', 'method2', 'down', 'downU', 'down2', 'months', 'rate', 'rateU', 'rate2', 'insurance', 'processing', 'collection2', 'tg-add', 'tg-in', 'tg-out']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.doesNotMatch(html, /id="down3"/, 'mặc định 2 gói');
  assert.match(html, /tối đa 3 gói · đã có 2/);
  assert.match(html, /cp-row--monthly tg-big"><th scope="row">Trả mỗi tháng<\/th><td class="is-num is-best"><span class="cp-v">3\.345\.250\u00a0đ</, 'gói A mặc định, rẻ nhất');
  assert.match(html, /<span class="cp-v">3\.663\.808\u00a0đ</, 'gói B mặc định');
  assert.match(html, /Gói A · Ví dụ 0% có phí<\/span><span class="cp-tag">Rẻ nhất</);
  assert.match(html, /<span class="cp-v">\+1\.824\.541\u00a0đ</, 'đắt hơn gói rẻ nhất');
  assert.match(html, /Gói A rẻ nhất cả kỳ\./);
  assert.match(html, /quảng cáo 0% nhưng lãi suất thật/);
  assert.match(html, /Bảo hiểm khoản vay 1\.998\.150/);
  assert.match(html, /Hợp đồng thật có thể khác/);
  assert.match(html, /data-schedule="1"/);
});

test('menu và trang chủ dẫn tới trang trả góp', () => {
  assert.match(read('/index.html'), /href="\/tra-gop-xe-may"/);
  assert.match(read('/chi-phi-nuoi-xe/index.html'), /class="site-nav__item" href="\/tra-gop-xe-may"/);
});

// ---------- GĐ4: trang xe, danh sách, trang chủ ----------
test('mỗi xe đủ dữ liệu có 1 trang; xe thiếu dữ liệu không có trang', () => {
  const slugs = xe.withPage().map((m) => m.slug);
  assert.ok(slugs.length >= 10, `cần ≥ 10 trang xe, có ${slugs.length}`);
  for (const s of slugs) assert.ok(fs.existsSync(new URL(`../dist/xe/${s}/index.html`, import.meta.url)), s);
  assert.ok(!fs.existsSync(new URL('../dist/xe/winner-150/index.html', import.meta.url)), 'winner-150 thiếu số, không tạo trang');
});

test('mỗi trang xe có ≥ 6 số liệu riêng, nguồn có link + ngày, structured data Product + FAQPage', () => {
  for (const m of xe.withPage()) {
    assert.ok(xeCtrl.facts(m).length >= 6, `${m.slug}: ${xeCtrl.facts(m).length} số`);
    const html = read(`/xe/${m.slug}/index.html`);
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1, m.slug);
    assert.ok(html.includes(`<link rel="canonical" href="${site.url}/xe/${m.slug}">`), m.slug);
    for (const s of m.sources) assert.ok(html.includes(`href="${s.url}"`), `${m.slug}: thiếu link nguồn ${s.url}`);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].flatMap((x) => JSON.parse(x[1]));
    assert.deepEqual(ld.map((x) => x['@type']).sort(), ['BreadcrumbList', 'FAQPage', 'Product'], m.slug);
    assert.ok(ld.find((x) => x['@type'] === 'FAQPage').mainEntity.length >= 3);
  }
});

test('trang Air Blade 160: số khớp model (xăng 30 km/ngày, đổ đầy bình, trả góp 12 tháng)', () => {
  const html = read('/xe/air-blade-160/index.html');
  assert.match(html, new RegExp(`${re(fuelVnd(30, 2.23))}\u00a0đ`));
  assert.match(html, new RegExp(`${re(formatSo(Math.round(4.4 * PRICE)))}\u00a0đ`));
  assert.match(html, /3\.663\.808\u00a0đ/);
  assert.match(html, /href="\/chi-phi-nuoi-xe\?xe=air-blade-160"/);
});

test('trang Winner R ghi rõ cách đo mới; Winner X ghi ngừng bán', () => {
  assert.match(read('/xe/winner-r/index.html'), /cách mới \(UDC\)/);
  assert.match(read('/xe/winner-x/index.html'), /Xe đã ngừng bán/);
});

test('danh sách /xe: đủ xe, link tới từng trang; trang chủ và menu dẫn tới /xe', () => {
  const html = read('/xe/index.html');
  for (const m of xe.withPage()) assert.match(html, new RegExp(`href="/xe/${m.slug}"`), m.slug);
  assert.match(read('/index.html'), /href="\/xe"/);
  assert.match(read('/tra-gop-xe-may/index.html'), /class="site-nav__item" href="\/xe"/);
  assert.ok(!html.includes('Tiền xăng/tháng'), 'bỏ cột tiền xăng');
  assert.match(html, /Giá niêm yết hãng \(tr\)/);
  for (const b of new Set(xe.withPage().map((m) => m.brand))) assert.match(html, new RegExp(`>${b} · <span[^>]*>\\d+</span>`), b);
  assert.match(html, /aria-label="Lọc theo loại xe và hãng"/);
});

// ---------- GĐ5: SEO + trang pháp lý ----------
test('sitemap.xml có mọi trang (trừ 404), robots.txt trỏ tới sitemap', async () => {
  const { routes } = await import('../app/routes.js');
  const xml = read('/sitemap.xml');
  for (const r of routes.filter((x) => !x.draft && !x.nositemap && !x.noindex)) assert.ok(xml.includes(`<loc>${site.url}${r.path}</loc>`), r.path);
  assert.ok(!/<loc>[^<]*\/404(\.html)?<\/loc>/.test(xml)); // trang 404 (không phải /cau-404)
  assert.equal((xml.match(/<url>/g) || []).length, routes.filter((x) => !x.draft && !x.nositemap && !x.noindex).length);
  for (const r of routes.filter((x) => x.nositemap || x.noindex)) assert.ok(!xml.includes(`<loc>${site.url}${r.path}</loc>`), r.path);
  assert.ok(read('/robots.txt').includes(`Sitemap: ${site.url}/sitemap.xml`));
});

test('mọi trang: 1 thẻ h1, title, description, canonical khớp đường dẫn, lang vi', async () => {
  const { routes } = await import('../app/routes.js');
  for (const r of routes.filter((x) => !x.draft)) {
    const html = read(r.path === '/' ? '/index.html' : `${r.path}/index.html`);
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1, r.path);
    assert.match(html, /<title>[^<]{10,}<\/title>/, r.path);
    assert.match(html, /<meta name="description" content="[^"]{30,}">/, r.path);
    // Trang ôn tập chỉ có khung (noindex): có robots noindex, follow, không canonical
    if (r.noindex) {
      assert.ok(html.includes('<meta name="robots" content="noindex, follow">'), r.path);
      assert.ok(!html.includes('rel="canonical"'), r.path);
      assert.match(html, /<html lang="vi"/, r.path);
      continue;
    }
    // Trang trùng (nositemap) trỏ canonical về bản gốc bên xe máy
    const canon = r.nositemap ? r.path.replace('/thi-bang-lai-o-to/', '/thi-bang-lai-xe-may/') : r.path;
    assert.ok(html.includes(`<link rel="canonical" href="${site.url}${canon}">`), r.path);
    assert.match(html, /<html lang="vi"/, r.path);
  }
});

test('không hiện đường dẫn (breadcrumb) trên trang (yêu cầu chủ web 15/12/2026); BreadcrumbList cho Google vẫn khớp; JSON-LD hợp lệ', async () => {
  const { routes } = await import('../app/routes.js');
  for (const r of routes.filter((x) => x.path !== "/" && !x.draft)) {
    const html = read(`${r.path}/index.html`);
    assert.doesNotMatch(html, /class="breadcrumb"/, r.path);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].flatMap((x) => JSON.parse(x[1]));
    const bc = ld.find((x) => x['@type'] === 'BreadcrumbList');
    assert.ok(bc, r.path);
    assert.equal(bc.itemListElement.at(-1).item, site.url + r.path, r.path);
  }
});

test('trang pháp lý có trong chân trang; font lưu tại chỗ, không gọi Google Fonts', () => {
  const home = read('/index.html');
  for (const p of ['/gioi-thieu', '/lien-he', '/chinh-sach-bao-mat', '/dieu-khoan']) assert.match(home, new RegExp(`href="${p}"`), p);
  assert.ok(!home.includes('fonts.googleapis.com'));
  for (const [, href] of read('/css/fonts.css').matchAll(/url\((\/fonts\/[^)]+)\)/g)) {
    assert.ok(fs.existsSync(new URL(`../dist${href}`, import.meta.url)), href);
  }
  assert.match(read('/dieu-khoan/index.html'), /id="lien-ket-tiep-thi"/);
});

// ---------- GĐ6: Blog ----------
test('4 bài blog có trang, có trong sitemap và RSS; không còn {{ }} chưa điền', async () => {
  const blog = await import('../app/models/blog.model.js');
  const posts = blog.all();
  assert.ok(posts.length >= 4, `cần ≥ 4 bài, có ${posts.length}`);
  const xml = read('/sitemap.xml');
  const rssXml = read('/rss.xml');
  for (const p of posts) {
    const html = read(`/blog/${p.slug}/index.html`);
    assert.ok(!html.includes('{{'), p.slug);
    assert.ok(xml.includes(`<loc>${site.url}/blog/${p.slug}</loc>`), p.slug);
    assert.ok(rssXml.includes(`<link>${site.url}/blog/${p.slug}</link>`), p.slug);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].flatMap((x) => JSON.parse(x[1]));
    assert.ok(ld.some((x) => x['@type'] === 'BlogPosting'), p.slug);
    assert.ok(p.toc.length >= 2, `${p.slug}: mục lục`);
    for (const t of p.toc) assert.match(html, new RegExp(`<h2 id="${t.id}">`), `${p.slug}#${t.id}`);
  }
  // Bài cũ có thể đã sang trang 2, 3… của danh sách (bài mới đăng mỗi ngày)
  // Cạnh thư mục 2, 3… còn có tệp 2.data của React Router: chỉ lấy thư mục số
  const nums = fs.readdirSync(new URL('../dist/blog/trang/', import.meta.url)).filter((n) => /^\d+$/.test(n));
  const lists = ['/blog/index.html', ...nums.map((n) => `/blog/trang/${n}/index.html`)];
  assert.ok(lists.some((f) => read(f).includes('href="/blog/lai-phang-va-lai-giam-dan"')), 'danh sách blog thiếu bài lãi phẳng');
});

test('số trong bài lãi phẳng khớp model trả góp', () => {
  const html = read('/blog/lai-phang-va-lai-giam-dan/index.html');
  for (const n of ['3.929.695', '7.193.340', '3.663.808', '4.002.691', '31,7%', '2,64%', '7.919.805']) assert.ok(html.includes(n), n);
  const zero = read('/blog/tra-gop-0-phan-tram-co-that-khong/index.html');
  for (const n of ['2.178.150', '10,4%', '1.824.541', '1.998.150']) assert.ok(zero.includes(n), n);
  assert.ok(read('/blog/cach-tinh-tien-xang-di-lam/index.html').includes(fuelVnd(25, 2.0)));
});

test('bài có khóa số lạ thì build báo lỗi', async () => {
  const { fill } = await import('../app/models/blog.numbers.js');
  assert.throws(() => fill('Giá {{khong-co}}', {}, 'x.md'), /khong-co/);
  assert.equal(fill('A {{ a.b }}', { 'a.b': '1' }), 'A 1');
});

test('trang /blog kiểu báo: tab theo cụm chủ đề, khối nổi bật, xem theo chủ đề', async () => {
  const blog = await import('../app/models/blog.model.js');
  const cum = await import('../app/models/cum.model.js');
  const posts = blog.all();
  const html = read('/blog/index.html');
  assert.match(html, /id="bl-q"/);
  assert.match(html, new RegExp(`href="/blog" aria-current="page"><span>Tất cả bài</span><span class="bl-n">${posts.length}<`));
  assert.match(html, /id="bn-top"/);
  assert.match(html, /Xem theo chủ đề/);
  // Tab là cụm chủ đề, link tới trang trụ cột; trang chuyên mục cũ không còn (chuyển 301 trong _redirects)
  for (const h of cum.all()) {
    const n = posts.filter((p) => p.hub.slug === h.slug).length;
    if (!n) { assert.ok(!html.includes(`href="${h.path}"><span>`), `${h.slug} không có bài thì không có tab`); continue; }
    assert.match(html, new RegExp(`href="${h.path}"><span>${h.short}</span><span class="bl-n">${n}<`), h.short);
  }
  assert.ok(!fs.existsSync(new URL('../dist/blog/chuyen-muc', import.meta.url)));
  const redirects = fs.readFileSync(new URL('../dist/_redirects', import.meta.url), 'utf8');
  for (const [cat, hub] of Object.entries(cum.CATEGORY_HUB)) assert.match(redirects, new RegExp(`^/blog/chuyen-muc/${cat} /${hub} 301$`, 'm'));
  // Trang 1 chỉ có PER_PAGE bài đầu, phần còn lại sang /blog/trang/2…
  const { PER_PAGE } = await import('../app/controllers/blog.controller.js');
  assert.equal((html.match(/<article class="bn-item"/g) || []).length, Math.min(posts.length, PER_PAGE));
  assert.doesNotMatch(html, /phút đọc|\?muc=/);
  // Bài mới cập nhật nhất nằm đầu danh sách
  const dates = [...html.matchAll(/<article class="bn-item" data-muc="[^"]*" data-find="[^"]*" data-date="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(dates, [...dates].sort().reverse());
  const post = read('/blog/tra-gop-0-phan-tram-co-that-khong/index.html');
  assert.doesNotMatch(post, /AI soạn nháp|Số liệu tính bằng công cụ/);
  assert.doesNotMatch(post, /class="bn-kicker"|class="breadcrumb"/, "bài viết không còn đường dẫn trên đầu");
  assert.match(post, /class="bn-hub"[\s\S]*href="\/mua-xe-tra-gop"/);
  assert.match(post, /<h1 class="bl-art__title">Trả góp 0% có thật là 0% không\? Cách tính lãi thật</);
  assert.match(post, /class="bn-art__sapo"/);
  assert.match(post, /class="bl-toc"[\s\S]*href="#hoi-dap"/);
  assert.match(post, /class="bn-cta" href="\/tra-gop-xe-may"/);
  assert.match(post, /href="\/xe\/air-blade-160"/);
  assert.match(post, /Xem thêm/);
  assert.match(post, />Sao chép link</);
  assert.doesNotMatch(post, /phút đọc/);
});

test('bài blog: chỉ cần tiêu đề, ngày, chuyên mục, mô tả (hai cái sau build tự lấy nếu thiếu)', async () => {
  const blog = await import('../app/models/blog.model.js');
  const base = { title: 'T', description: 'x'.repeat(60), date: '2026-12-06', category: 'chi-phi' };
  assert.deepEqual(blog.validate(base, 'a.md'), []);
  assert.ok(blog.validate({ ...base, reviewed: '8/12' }, 'a.md').length);
});

test('mọi link CSS/JS có mã phiên bản ?v= (vì CSS/JS được cache 1 năm)', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  const files = walk(new URL('../dist', import.meta.url).pathname);
  for (const f of files.filter((f) => f.endsWith('.html'))) {
    const refs = [...fs.readFileSync(f, 'utf8').matchAll(/(?:href|src)="(\/(?:css|js)\/[^"]+)"/g)].map((m) => m[1]);
    for (const r of refs) assert.match(r, /\?v=[0-9a-f]{10}$/, `${f}: ${r}`);
  }
  // /assets của Vite: tên tệp đã có mã băm, không gắn ?v
  for (const f of files.filter((f) => f.endsWith('.js') && !f.includes('/assets/'))) {
    const refs = [...fs.readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)].map((m) => m[1]);
    for (const r of refs) assert.match(r, /\.js\?v=[0-9a-f]{10}$/, `${f}: ${r}`);
  }
  assert.match(read('/_headers'), /\/js\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/);
});

test('trang /so-sanh-xe: có kết quả dựng sẵn, nút So sánh trên trang xe và trang chủ dẫn tới', () => {
  const html = read('/so-sanh-xe/index.html');
  assert.match(html, /<h1[^>]*>So sánh 2 xe máy<\/h1>/);
  assert.match(html, /data-r="summary"[^>]*>Sau 3 năm, /);
  assert.equal((html.match(/<tr data-row=/g) || []).length, 17);
  assert.equal((html.match(/class="ss-group"/g) || []).length, 4);
  assert.match(html, /Chưa gồm chênh lệch giá đại lý/);
  assert.match(html, /Chưa gồm nhớt, bảo dưỡng/);
  assert.match(html, /honda\.com\.vn\/xe-may\/san-pham\/air-blade-160125/);
  assert.match(read('/index.html'), /href="\/tim-xe"/);
  assert.match(read('/xe/air-blade-160/index.html'), /href="\/so-sanh-xe\?a=air-blade-160&amp;b=/);
});

test('3 trang công cụ có kết quả dựng sẵn, nguồn; trang chủ và trang xe dẫn tới', () => {
  const lb = read('/gia-lan-banh/index.html');
  const vis = xe.bySlug('vision').versions[0].price;
  assert.ok(lb.includes(`data-r="total" aria-live="polite">${formatVND(vis + Math.round(vis * 0.02) + 1400000 + 66000)}<`));
  assert.match(lb, /Chưa gồm chênh giá đại lý/);
  const tx = read('/tim-xe/index.html');
  assert.equal((tx.match(/<li class="tk-car/g) || []).length, 5);
  assert.match(tx, /xe-kind[\s\S]*href="\/tim-o-to"/);
  const txo = read('/tim-o-to/index.html');
  assert.equal((txo.match(/<li class="tk-car/g) || []).length, 5);
  assert.match(txo, /thiếu số liệu/);
  const kt = read('/kiem-dinh-khi-thai/index.html');
  assert.match(kt, /Có\. Phải kiểm định khí thải từ 01\/07\/2027/);
  assert.match(kt, /ketoananpha\.vn\/quyet-dinh-13-2026-qd-ttg/);
  const home = read('/index.html');
  for (const h of ['/gia-lan-banh', '/tim-xe', '/kiem-dinh-khi-thai']) assert.match(home, new RegExp(`href="${h}"`));
  assert.match(read('/xe/vision/index.html'), /href="\/gia-lan-banh\/vision"/);
});

test('trang giá xăng, xe điện, phí sang tên: kết quả dựng sẵn, có nguồn; trang chủ dẫn tới', async () => {
  const gx = read('/gia-xang/index.html');
  assert.match(gx, /class="gx-chart gx-chart--d"/);
  assert.match(gx, /class="gx-s gx-s--xang"/);
  assert.match(gx, /class="gx-s gx-s--dau"/); // giá dầu chung biểu đồ, màu khác
  assert.match(gx, /petrolimex\.com\.vn\/ndi\/thong-cao-bao-chi/);
  // Bảng đổ N nghìn được bao nhiêu lít, đổ đầy bình từng xe (link tới trang xe)
  assert.match(gx, /id="gx-lit"/);
  assert.match(gx, /<th scope="row">20\.000\sđ<\/th><td class="is-num"[^>]*>[\d,]+<\/td>/);
  assert.match(gx, /<h1[^>]*>Giá xăng, dầu hôm nay/);
  assert.doesNotMatch(gx, /[Vv]ùng 2/); // chủ web 26/12: chỉ dùng giá vùng 1
  assert.match(gx, /id="gx-tank"/);
  assert.match(gx, /<a href="\/xe\/vision">Honda Vision<\/a><\/th><td class="is-num"[^>]*>4,8<\/td><td class="is-num"[^>]*>khoảng [\d.]+\s?đ</);
  const xd = read('/xe-dien-hay-xe-xang/index.html');
  assert.match(xd, /data-r="save"[^>]*>[\d.]+\sđ</);
  assert.match(xd, /yamaha-motor\.com\.vn\/xe\/neos/);
  assert.match(xd, /cand\.vn/);
  const st = read('/phi-sang-ten-xe/index.html');
  assert.match(st, /data-r="total"[^>]*>[\d.]+\sđ</);
  assert.match(st, /Thông tư 155\/2025\/TT-BTC/);
  const home = read('/index.html');
  for (const h of ['/gia-xang', '/xe-dien-hay-xe-xang', '/phi-sang-ten-xe']) assert.match(home, new RegExp(`href="${h}"`));
  const mp = read('/muc-phat-xe-may/index.html');
  const mpData = JSON.parse(fs.readFileSync(new URL('../data/phat-xe-may.json', import.meta.url)));
  assert.equal((mp.match(/<tr data-i[ >]/g) || []).length, mpData.items.length);
  assert.match(mp, /Đi vào đường cao tốc[\s\S]*?4–6 triệu[\s\S]*?−6 điểm/);
  assert.match(mp, /Vượt đèn đỏ[\s\S]*?4–6 triệu[\s\S]*?−4 điểm/);
  assert.match(mp, /congbao\.chinhphu\.vn\/van-ban\/nghi-dinh-so-168-2024/);
  // Ô tô: đủ mọi lỗi trong tệp, nút chuyển Xe máy | Ô tô ở cả 2 trang, lọc loại xe chỉ có ở trang ô tô
  const oto = read('/muc-phat-o-to/index.html');
  const otoData = JSON.parse(fs.readFileSync(new URL('../data/phat-o-to.json', import.meta.url)));
  assert.equal((oto.match(/<tr data-i[ >]/g) || []).length, otoData.items.length);
  assert.ok(otoData.items.length > 200);
  for (const [page, on] of [[mp, '/muc-phat-xe-may'], [oto, '/muc-phat-o-to']]) {
    const tabs = [...page.matchAll(/<nav class="mp-veh"[\s\S]*?<\/nav>/g)][0][0];
    assert.deepEqual([...tabs.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), ['/muc-phat-xe-may', '/muc-phat-o-to']);
    assert.match(tabs, new RegExp(`href="${on}" aria-current="page"`));
    assert.match(page, /class="site-nav__link" href="\/muc-phat-xe-may" aria-current="page"/);
  }
  assert.match(oto, /data-k="xe"[\s\S]*?Xe con[\s\S]*?Xe khách[\s\S]*?Xe tải/);
  assert.doesNotMatch(mp, /data-k="xe"/);
  assert.match(oto, /Không chấp hành hiệu lệnh của đèn tín hiệu giao thông[\s\S]*?18–20 triệu[\s\S]*?−4 điểm[\s\S]*?điểm b khoản 9 Điều 6/);
  assert.match(oto, /chở người có thu tiền[^<]*<span class="mp-tag">Sửa theo NĐ 238<\/span>[\s\S]*?12–14 triệu[\s\S]*?−6 điểm/);
  assert.match(oto, /Chở quá số người[\s\S]*?400\.000–600\.000 đ \/ người vượt[\s\S]*?−4–10 điểm/);
  assert.match(oto, /Đua xe ô tô trái phép[\s\S]*?Không phạt tiền[\s\S]*?Tước bằng 22–24 tháng[\s\S]*?Tịch thu xe/);
  assert.match(oto, /Áp dụng từ 01\/01\/2029/);
  assert.match(home, /class="site-nav__link" href="\/muc-phat-xe-may"[^>]*>Mức phạt</);
  const homeNav = [...home.matchAll(/class="site-nav__link" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(homeNav, ['/thi-bang-lai', '/muc-phat-xe-may', '/blog']);
  // Mọi trang: mục "Công cụ" (thả xuống) có đủ công cụ, giống nhau ở trang chủ và trang khác; chân trang có đủ trang
  const blog = read('/blog/index.html');
  const { MENU } = await import('../app/controllers/shared.js');
  for (const page of [home, blog]) {
    assert.match(page, /class="site-nav__link site-nav__dd-btn[^"]*" type="button" aria-expanded="false" aria-controls="nav-tools">Công cụ/);
    for (const l of MENU.flatMap((g) => [...g.links, ...(g.more || [])])) assert.ok(page.includes(`<li><a href="${l.href}">`), `chân trang thiếu ${l.href}`);
    for (const l of MENU.flatMap((g) => g.links)) assert.ok(page.includes(`class="site-nav__item" href="${l.href}"`), `menu thiếu ${l.href}`);
  }
  const blogDesk = [...blog.matchAll(/class="site-nav__link" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(blogDesk, ['/thi-bang-lai', '/muc-phat-xe-may', '/blog']);
  // Điện thoại: không còn thanh tab dưới đáy, mọi trang nằm trong nút ☰; nút trợ lý tròn ở góc dưới
  assert.doesNotMatch(home, /tabbar/);
  assert.doesNotMatch(read('/css/main.css'), /tabbar|site-header__menu \{ display: none/);
});

test('giá lăn bánh riêng từng xe: 1 trang cho mỗi xe đang bán, số khớp model, có nguồn và link', async () => {
  const { rollOn } = await import('../app/models/lanbanh.model.js');
  const fees = JSON.parse(fs.readFileSync(new URL('../data/phi-lan-banh.json', import.meta.url), 'utf8'));
  const sale = xe.withPage().filter((m) => m.status === 'dang-ban');
  assert.ok(sale.length >= 30);
  for (const m of sale) assert.ok(fs.existsSync(new URL(`../dist/gia-lan-banh/${m.slug}/index.html`, import.meta.url)), m.slug);
  const m = xe.bySlug('vision');
  const v0 = m.versions[0];
  const html = read('/gia-lan-banh/vision/index.html');
  // Năm trong tiêu đề theo ngày dựng web (site.year), sang năm mới tự đổi
  assert.match(html, new RegExp(`<h1[^>]*>Giá lăn bánh Honda Vision ${site.year}<\\/h1>`));
  assert.ok(html.includes(formatVND(rollOn(v0.price, 'kv1', fees).total)));
  assert.ok(html.includes(formatVND(rollOn(v0.price, 'kv2', fees).total)));
  assert.ok(html.includes(`<b>${formatSo(rollOn(m.versions.at(-1).price, 'kv1', fees).total)}<span class="lbx-u">`));
  assert.match(html, /rel="canonical" href="[^"]*\/gia-lan-banh\/vision"/);
  assert.ok(html.includes(fees.truocBa.source.url.replace(/&/g, '&amp;')));
  for (const href of ['/gia-lan-banh?xe=vision', '/tra-gop-xe-may', '/xe/vision', '/gia-lan-banh/lead-125']) assert.ok(html.includes(`href="${href}"`), href);
  assert.ok(!html.includes('href="/gia-lan-banh/vision"'), 'không tự link tới chính mình');
  assert.ok(read('/xe/vision/index.html').includes('href="/gia-lan-banh/vision"'));
  assert.ok(read('/sitemap.xml').includes('/gia-lan-banh/vision<'));
});

// Từ 01/03/2027 (Thông tư 108) trang tự đổi sang đề mới theo ngày dựng web
const DE_MOI = vnToday() >= '2027-03-01';
const coDe = (html, [cau, phut, dat]) => {
  for (const [dt, dd] of [['Đề thi', `${cau} câu`], ['Thời gian', `${phut} phút`], ['Đạt khi đúng', `${dat}/${cau}`]]) assert.ok(html.includes(`<dt>${dt}</dt><dd>${dd}</dd>`), `${dt}: ${dd}`);
};

test('thi bằng lái: tổng quan, thi thử, 6 chương, 250 trang câu; đáp án đúng theo dữ liệu, có nguồn', () => {
  const D = JSON.parse(fs.readFileSync(new URL('../data/thi-bang-lai.json', import.meta.url), 'utf8'));
  assert.equal(D.questions.length, 250);
  for (const q of D.questions) assert.ok(fs.existsSync(new URL(`../dist/thi-bang-lai-xe-may/cau-${q.id}/index.html`, import.meta.url)), `cau-${q.id}`);
  for (const s of ['quy-dinh-chung', 'bien-bao', 'sa-hinh', 'ky-thuat-lai-xe', 'van-hoa-giao-thong', 'cau-diem-liet']) assert.ok(fs.existsSync(new URL(`../dist/thi-bang-lai-xe-may/${s}/index.html`, import.meta.url)), s);
  const hub = read('/thi-bang-lai-xe-may/index.html');
  // Trang gốc xe máy là trang ôn tập hạng A1; hạng A ở /hang-a (noindex vì chung bộ câu)
  assert.match(hub, /<h1 class="pg-h1">Ôn thi bằng lái hạng A1<\/h1>/);
  coDe(hub, DE_MOI ? [40, 27, 36] : [25, 19, 21]);
  assert.match(hub, /href="\/thi-bang-lai-xe-may\/250-cau"/);
  assert.match(hub, /href="\/thi-bang-lai-xe-may\/thi-thu\?hang=A1"/);
  const hA = read('/thi-bang-lai-xe-may/hang-a/index.html');
  coDe(hA, DE_MOI ? [40, 27, 36] : [25, 19, 23]);
  assert.ok(hA.includes('<meta name="robots" content="noindex, follow">'));
  // Trang 250 câu: đủ câu, có đáp án trong HTML (ẩn tới khi bật), mỗi câu dẫn tới trang câu
  const bo = read('/thi-bang-lai-xe-may/250-cau/index.html');
  assert.equal((bo.match(/<li data-id="/g) || []).length, 250);
  assert.match(bo, /<li data-id="1"><a href="\/thi-bang-lai-xe-may\/cau-1"><b>Câu 1<\/b>/);
  assert.match(bo, /<em class="gb-ans">Đáp án 2\. Phần đường xe chạy\.<\/em>/);
  assert.equal((bo.match(/data-liet/g) || []).length, D.questions.filter((q) => q.liet).length);
  assert.ok(hub.includes(D.sources.bank.url));
  assert.match(read('/thi-bang-lai-xe-may/cau-diem-liet/index.html'), /20 câu dùng cho thi bằng lái hạng A1, A/);
  const c = read('/thi-bang-lai-xe-may/cau-1/index.html');
  assert.match(c, /class="gx-opt is-right"><kbd>2<\/kbd><span>Phần đường xe chạy\./);
  assert.match(c, /href="\/thi-bang-lai-xe-may\/cau-2"/);
  const img = D.questions.find((q) => q.img);
  assert.ok(fs.existsSync(new URL(`../dist/img/thi-bang-lai/c${img.id}.webp`, import.meta.url)));
  const thi = read('/thi-bang-lai-xe-may/thi-thu/index.html');
  assert.match(thi, /class="gx-intro"/);
});

test('thi bằng lái ô tô hạng B: 600 trang câu, 7 chương, quy tắc 30 câu/20 phút/đạt 27, nút chuyển xe máy – ô tô', async () => {
  const D = JSON.parse(fs.readFileSync(new URL('../data/thi-bang-lai-b.json', import.meta.url), 'utf8'));
  assert.equal(D.questions.length, 600);
  for (const q of D.questions) assert.ok(fs.existsSync(new URL(`../dist/thi-bang-lai-o-to/cau-${q.id}/index.html`, import.meta.url)), `cau-${q.id}`);
  for (const q of D.questions.filter((x) => x.img)) assert.ok(fs.existsSync(new URL(`../dist/img/thi-bang-lai/c${q.id}.webp`, import.meta.url)), `hình ${q.id}`);
  for (const s of ['quy-dinh-chung', 'bien-bao', 'sa-hinh', 'ky-thuat-lai-xe', 'cau-tao-sua-chua', 'van-hoa-giao-thong', 'cau-diem-liet']) assert.ok(fs.existsSync(new URL(`../dist/thi-bang-lai-o-to/${s}/index.html`, import.meta.url)), s);
  const hub = read('/thi-bang-lai-o-to/index.html');
  assert.match(hub, /<h1 class="pg-h1">Ôn thi bằng lái hạng B<\/h1>/);
  coDe(hub, DE_MOI ? [50, 33, 45] : [30, 20, 27]);
  assert.match(hub, /<dt>Bộ đề<\/dt><dd>600 câu<\/dd>/);
  assert.match(hub, /không còn thi mô phỏng/);
  if (!DE_MOI) assert.match(hub, /Từ 01\/03\/2027: đề 50 câu, 33 phút, đúng từ 45\/50 câu/);
  assert.match(hub, /data-gx-store="motomath:gplx-b"/);
  assert.match(hub, /href="\/thi-bang-lai-o-to\/thi-thu\?hang=B"/);
  assert.match(hub, /<form class="gh-find"[^>]* action="\/thi-bang-lai-o-to\/600-cau"/);
  assert.doesNotMatch(hub, /Đề thi lý thuyết các hạng bằng/);
  for (const h of ['A1', 'B1', 'C1', 'DE']) assert.match(hub, new RegExp(`class="gh-hangs">.*>${h}</a>`, 's'));
  // Menu: vẫn sáng mục "Thi bằng lái"
  assert.match(hub, /href="\/thi-bang-lai"[^>]*aria-current="page"/);
  const c1 = read('/thi-bang-lai-o-to/hang-c1/index.html');
  assert.match(c1, /<dt>Đề thi<\/dt><dd>35 câu<\/dd>/);
  assert.match(c1, /href="\/thi-bang-lai-o-to\/thi-thu\?hang=C1"/);
  assert.match(c1, DE_MOI ? /Đề thi thử sẽ chuyển sang cấu trúc mới khi bộ đề mới được ban hành/ : /số liệu hạng C1 sẽ cập nhật/);
  // Trang chọn hạng: nút Ôn tập vào đúng trang của hạng
  const chung = read('/thi-bang-lai/index.html');
  assert.match(chung, /href="\/thi-bang-lai-o-to\/hang-c1" aria-label="Ôn tập hạng C1"/);
  assert.match(chung, /href="\/thi-bang-lai-o-to" aria-label="Ôn tập hạng B"/);
  assert.match(chung, /href="\/thi-bang-lai-mo-to-b1" aria-label="Ôn tập hạng B1"/);
  const bo = read('/thi-bang-lai-o-to/600-cau/index.html');
  assert.equal((bo.match(/<li data-id="/g) || []).length, 600);
  assert.match(bo, /<h1 class="pg-h1">600 câu hỏi thi bằng lái ô tô<\/h1>/);
  // B1 không có trang từng câu: danh sách 300 câu dẫn về trang gốc
  const b1 = read('/thi-bang-lai-mo-to-b1/300-cau/index.html');
  assert.equal((b1.match(/<li data-id="/g) || []).length, 300);
  assert.doesNotMatch(b1, /href="\/thi-bang-lai-mo-to-b1\/cau-/);
  assert.match(read('/thi-bang-lai-o-to/cau-diem-liet/index.html'), /60 câu dùng cho thi bằng lái hạng B/);
  const c = read('/thi-bang-lai-o-to/cau-264/index.html');
  assert.match(c, /href="\/thi-bang-lai-o-to\/cau-265"/);
  assert.match(c, /href="\/thi-bang-lai-o-to\/thi-thu"/);
  const thi = read('/thi-bang-lai-o-to/thi-thu/index.html');
  assert.match(thi, /class="gx-intro"/);
  // Dữ liệu màn thi thử (bản React nhận qua loader): lấy thẳng từ controller
  const data = JSON.parse((await routes.find((r) => r.path === '/thi-bang-lai-o-to/thi-thu').handler()).data.clientJson);
  assert.deepEqual(data.hangs, ['B', 'C1', 'C', 'D1', 'D2', 'D', 'BE', 'C1E', 'CE', 'D1E', 'D2E', 'DE']);
  assert.equal(data.base, '/thi-bang-lai-o-to');
  assert.equal(data.questions.length, 600);
});

test('trang chủ: khung Tính nhanh tiền xăng tính sẵn bằng model chi phí, không trùng ô Chi phí nuôi xe ở Công cụ khác', async () => {
  const html = read('/index.html');
  const { quickBlock } = await import('../app/controllers/page.controller.js');
  const { fuelMonthly } = await import('../app/models/chiphi.model.js');
  const xe = await import('../app/models/xe.model.js');
  const cars = xe.withPage().filter((m) => m.status === 'dang-ban');
  const q = quickBlock(cars, 18580);
  const ab = cars.find((m) => m.slug === 'air-blade-160');
  const r = fuelMonthly({ kmPerDay: 30, daysPerMonth: 26, l100: ab.fuel.l100, fuelPrice: 18580 });
  assert.equal(q.monthly, formatSo(Math.round(r.cost)));
  assert.equal(q.brands.flatMap((b) => b.cars).length, cars.length, 'đủ xe đang bán');
  assert.ok(html.includes('id="tinh-nhanh"') && html.includes('data-qk-r="monthly"'));
  assert.ok(html.includes('class="visually-hidden">Nuôi xe máy mỗi tháng hết bao nhiêu?'));
  assert.doesNotMatch(html, /class="hm-tool" href="\/chi-phi-nuoi-xe"/);
  assert.doesNotMatch(html, /Miễn phí, không cần đăng ký<\/span>/);
});

test('trang ẩn /bang-so-lieu: đủ mọi ô số liệu, noindex, không vào sitemap', async () => {
  const html = read('/bang-so-lieu/index.html');
  const { numbers } = await import('../app/models/blog.numbers.js');
  const n = numbers();
  // Ô chung và xe đầu dựng sẵn; số các xe khác nằm trong dữ liệu trang (carJson), dựng bảng khi đổi xe
  const car = JSON.parse((await import('../app/controllers/blog.controller.js')).soLieu().data.carJson);
  for (const k of Object.keys(n)) {
    const [slug, ...rest] = k.split('.');
    const i = car.values[slug] ? car.keys.indexOf(rest.join('.')) : -1;
    if (i >= 0) assert.equal(String(car.values[slug][i]), String(n[k]).replace(/&amp;/g, '&'), k);
    else assert.ok(html.includes(`data-copy="${k}"`), k);
  }
  // Ngày tra nằm chung dòng với số, không thành dòng riêng
  const nNgay = Object.keys(n).filter((k) => k.startsWith('sl.') && k.endsWith('.ngay'));
  for (const k of nNgay) {
    assert.ok(!html.includes(`<code>{{${k}}}</code>`), `${k} không được thành dòng riêng`);
    const row = html.slice(html.indexOf(`<code>{{${k.slice(0, -5)}}}</code>`)).split('</tr>')[0].replace(/<!-- -->/g, '');
    assert.ok(row.includes(`tra ${n[k]}`) && row.includes(`data-copy="${k}"`), k);
  }
  // Mỗi số research mới (data/so-lieu-blog.json) thêm khoảng 0,9 KB và 1 dòng; trang ẩn, noindex, chỉ dùng khi viết bài
  // Bản React gửi kèm dữ liệu trang để hydrate nên nặng gần gấp đôi HTML
  assert.ok(Buffer.byteLength(html) < 900_000, `trang nặng ${Buffer.byteLength(html)} byte`);
  assert.ok((html.match(/<tr/g) || []).length < 1800, 'trang ẩn quá nhiều dòng');
  assert.ok(html.includes('<meta name="robots" content="noindex">'));
  assert.doesNotMatch(fs.readFileSync(new URL('../dist/sitemap.xml', import.meta.url), 'utf8'), /bang-so-lieu/);
});

test('tên miền chính camnangxeviet.com: canonical, sitemap; địa chỉ cũ tự chuyển về', () => {
  const html = read('/index.html');
  assert.match(html, /<link rel="canonical" href="https:\/\/camnangxeviet\.com\/?">/);
  assert.match(html, /\["nuoixe\.dieuphoixe\.workers\.dev","www\.camnangxeviet\.com"\]\.includes\(location\.hostname\)\)location\.replace\("https:\/\/camnangxeviet\.com"/);
  assert.match(read('/sitemap.xml'), /<loc>https:\/\/camnangxeviet\.com\//);
  assert.match(read('/robots.txt'), /Sitemap: https:\/\/camnangxeviet\.com\/sitemap\.xml/);
  assert.doesNotMatch(html, /MotoMath/);
});

test('SEO: tiêu đề ≤ 75 ký tự, mô tả không trùng giữa các trang', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  const un = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'");
  const seen = new Map();
  for (const f of walk(new URL('../dist', import.meta.url).pathname).filter((f) => f.endsWith('index.html'))) {
    const h = fs.readFileSync(f, 'utf8');
    if (/name="robots" content="noindex/.test(h)) continue;
    const t = un(h.match(/<title>([^<]*)/)[1]), d = un(h.match(/name="description" content="([^"]*)/)[1]);
    assert.ok(t.length <= 75, `${f}: tiêu đề ${t.length} ký tự`);
    assert.ok(!seen.has(d), `${f} trùng mô tả với ${seen.get(d)}`);
    seen.set(d, f);
  }
});

test('ảnh chia sẻ link: mọi trang có og:image trỏ tới ảnh có thật; trang xe dùng ảnh xe, trang con dùng ảnh mục cha', () => {
  const og = (p) => read(p).match(/<meta property="og:image" content="https:\/\/camnangxeviet\.com(\/img\/og\/[^"]+)">/)[1];
  assert.equal(og('/index.html'), '/img/og/trang-chu.jpg');
  assert.equal(og('/xe/vision/index.html'), '/img/og/xe-vision.jpg');
  assert.equal(og('/gia-lan-banh/vision/index.html'), '/img/og/xe-vision.jpg');
  assert.equal(og('/gia-lan-banh/index.html'), '/img/og/gia-lan-banh.jpg');
  assert.equal(og('/thi-bang-lai-o-to/cau-1/index.html'), '/img/og/thi-bang-lai-o-to.jpg');
  assert.match(read('/blog/mua-xe-may-cho-sinh-vien/index.html'), /<meta property="og:image" content="https:\/\/camnangxeviet\.com\/img\/blog\/mua-xe-may-cho-sinh-vien\/cover\.jpg">/);
  assert.equal(og('/gioi-thieu/index.html'), '/img/og/trang-chu.jpg');
  assert.match(read('/index.html'), /<meta name="twitter:card" content="summary_large_image">/);
});

test('trang chủ có Organization với sameAs trỏ trang Facebook, chân trang có link Facebook', () => {
  const html = read('/index.html');
  assert.match(html, /"@type":"Organization"[^<]*"sameAs":\["https:\/\/www\.facebook\.com\/camnangxeviet"\]/);
  assert.match(html, /<a href="https:\/\/www\.facebook\.com\/camnangxeviet" rel="noopener me"/);
});

test('trang trụ cột cụm chủ đề: nội dung, công cụ, mọi bài của cụm, schema, breadcrumb', async () => {
  const blog = await import('../app/models/blog.model.js');
  const cum = await import('../app/models/cum.model.js');
  const routes = new Set((await import('../app/routes.js')).routes.map((r) => r.path));
  const sitemapXml = read('/sitemap.xml');
  for (const h of cum.pages()) {
    const html = read(`${h.path}/index.html`);
    assert.doesNotMatch(html, /\{\{|\[\[/, `${h.slug}: còn ô số hoặc bảng chưa điền`);
    assert.match(html, new RegExp(`<h1[^>]*>${h.h1}</h1>`));
    assert.ok(sitemapXml.includes(`/${h.slug}</loc>`), `${h.slug} có trong sitemap`);
    // Trang trụ cột có nội dung thật, không chỉ là danh sách link
    const text = html.replace(/<script[\s\S]*?<\/script>/g, '').match(/<article class="post__body cm-guide">([\s\S]*?)<\/article>/)[1].replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean);
    assert.ok(text.length >= 300, `${h.slug}: nội dung ${text.length} chữ`);
    assert.ok(h.hoi.length >= 3, `${h.slug}: có mục Trả lời nhanh`);
    for (const t of h.tools) { assert.ok(routes.has(t), `${h.slug}: công cụ ${t}`); assert.match(html, new RegExp(`href="${t}"`)); }
    for (const q of h.hoi) assert.ok(routes.has(q.link), `${h.slug}: link ${q.link}`);
    for (const p of blog.all().filter((x) => x.hub.slug === h.slug)) assert.match(html, new RegExp(`href="/blog/${p.slug}"`), `${h.slug} link tới bài ${p.slug}`);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const types = ld.map((x) => x['@type']);
    for (const t of ['CollectionPage', 'BreadcrumbList', 'FAQPage']) assert.ok(types.includes(t), `${h.slug}: ${t}`);
    // Bài trong cụm: breadcrumb Trang chủ › cụm › bài
    for (const p of blog.all().filter((x) => x.hub.slug === h.slug)) {
      const post = read(`/blog/${p.slug}/index.html`);
      assert.match(post, new RegExp(`"position":2,"name":"${h.short}","item":"https://camnangxeviet.com${h.path}"`));
    }
    // Công cụ trong cụm: breadcrumb có cấp cụm và cuối trang link về trụ cột
    for (const t of h.tools) {
      const tool = read(`${t}/index.html`);
      assert.match(tool, new RegExp(`"position":2,"name":"${h.short}","item":"https://camnangxeviet.com${h.path}"`), `${t}: BreadcrumbList có ${h.short}`);
    }
  }
  // Mỗi bài thuộc đúng một cụm
  for (const p of blog.all()) assert.ok(p.hub, `${p.slug} có cụm`);
  assert.match(read('/index.html'), /Cẩm nang theo chủ đề/);
});

// ---------- SEO kỹ thuật (scripts/kiem-seo.js, lệnh /seo-ky-thuat) ----------
// Chạy trong file này vì cần dist/ vừa build ở trên (các file test chạy song song, không build hai lần).
import { audit } from '../scripts/kiem-seo.js';

const seo = audit();

test('SEO kỹ thuật: không có lỗi P0/P1 trên bản build (canonical, sitemap, robots, redirect, link, H1, JSON-LD, ảnh, title/description trùng)', () => {
  const bad = seo.issues.filter((i) => i.level !== 'P2');
  assert.deepEqual(bad.slice(0, 20).map((i) => `[${i.level}] ${i.code} ${i.url || ''}: ${i.msg}`), []);
});

test('SEO kỹ thuật: mọi trang trong sitemap đi tới được từ trang chủ, trang chính ≤ 3 click', () => {
  assert.equal(seo.stats.sitemap > 0, true);
  for (const p of ['/chi-phi-nuoi-xe', '/tra-gop-xe-may', '/so-sanh-xe', '/gia-lan-banh', '/chon-xe-may', '/nuoi-xe-may', '/mua-xe-tra-gop', '/luat-xe-may', '/thi-bang-lai-xe-may']) {
    assert.ok(seo.depth.get(p) <= 3, `${p} cách trang chủ ${seo.depth.get(p)} click`);
  }
});

test('SEO kỹ thuật: title trang câu hỏi thi và giá lăn bánh ≤ 60 ký tự, mô tả giá lăn bánh ≤ 160', () => {
  for (const [u, pg] of seo.pages) {
    if (/\/cau-\d+$|^\/gia-lan-banh\//.test(u)) assert.ok([...pg.title].length <= 60, `${u}: "${pg.title}"`);
    if (/^\/gia-lan-banh\//.test(u)) assert.ok([...pg.description].length <= 160, `${u}: "${pg.description}"`);
  }
});

// ---------- Trang quản trị /admin ----------
test('trang quản trị: noindex, không vào sitemap, robots chặn, có dữ liệu cho trình soạn bài', () => {
  const html = read('/admin/index.html');
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /href="\/css\/admin\.css\?v=/);
  assert.doesNotMatch(html, /importmap|\/js\/vendor\//);
  assert.doesNotMatch(read('/sitemap.xml'), /\/admin/);
  assert.match(read('/robots.txt'), /^Disallow: \/admin$/m);
  const m = JSON.parse(read('/admin/meta.json'));
  assert.equal(m.numbers['xang.gia'], formatVND(PRICE));
  assert.ok(m.paths.includes('/chi-phi-nuoi-xe') && m.paths.includes('/blog'));
  assert.ok(m.cars.some((c) => c.slug === 'vision'));
  assert.deepEqual(Object.keys(m.categories), ['chi-phi', 'tra-gop', 'chon-xe', 'kien-thuc', 'luat-xe', 'o-to']);
  // Kiểm bài cũ: link + số tiền gõ tay của từng bài tính sẵn lúc dựng
  const one = Object.values(m.posts)[0];
  assert.ok(Array.isArray(one.links.in) && Array.isArray(one.links.out) && typeof one.fixed.n === 'number');
});

test('fuelTables: số lít = tiền ÷ giá, tiền đổ đầy = bình × giá làm tròn 100 đ', async () => {
  const { fuelTables } = await import('../app/controllers/thongtin.controller.js');
  const t = fuelTables(20000, { priceDau: 25000, models: [
    { slug: 'vision', fullName: 'Honda Vision', tank: 4.8, fuel: { l100: 1.88 } },
    { slug: 'wave-alpha-110', fullName: 'Honda Wave Alpha 110', tank: 3.7, fuel: { l100: 1.72 } },
    { slug: 'khong-binh', fullName: 'Xe X', tank: null, fuel: { l100: 2 } },
  ] });
  assert.equal(t.byAmount[0].lit, '1');
  assert.equal(t.byAmount[0].litDau, '0,8');
  assert.deepEqual(t.byAmount[0].km.map((k) => k.v), [53, 58]);
  assert.deepEqual(t.fullTank.map((x) => x.slug), ['wave-alpha-110', 'vision']);
  assert.match(t.fullTank[1].money, /^96\.000\s?đ$/);
});

test('blog phân trang: quá 30 bài sang /blog/trang/2; ô tìm có danh sách mọi bài', async () => {
  const b = await import('../app/controllers/blog.controller.js');
  const blog = await import('../app/models/blog.model.js');
  assert.equal(b.PER_PAGE, 30);
  assert.equal(b.pageCount(30), 1);
  assert.equal(b.pageCount(31), 2);
  assert.equal(b.pagePath(1), '/blog');
  assert.equal(b.pagePath(3), '/blog/trang/3');
  assert.equal(b.pager(1, 1), null);
  const p = b.pager(6, 12);
  assert.deepEqual(p.items.map((i) => (i.gap ? '…' : i.n)), [1, '…', 5, 6, 7, '…', 12]);
  assert.equal(p.prev, '/blog/trang/5');
  assert.equal(p.next, '/blog/trang/7');
  assert.equal(b.pager(1, 3).prev, null);
  // Số trang trong build khớp số bài
  const n = b.pageCount(blog.all().length);
  for (let i = 2; i <= n; i++) assert.ok(fs.existsSync(new URL(`../dist/blog/trang/${i}/index.html`, import.meta.url)), `trang ${i}`);
  assert.ok(!fs.existsSync(new URL(`../dist/blog/trang/${n + 1}`, import.meta.url)));
  const idx = JSON.parse(read('/blog/tim-bai.json'));
  assert.equal(idx.length, blog.all().length);
  assert.ok(idx.every((x) => x.href.startsWith('/blog/') && x.title && x.find));
  assert.match(read('/blog/index.html'), new RegExp(`data-pages="${n}"`));
});

test('blog phân trang: trang 2 không có khối nổi bật, có thanh chuyển trang, canonical riêng', () => {
  const code = `const b = await import('./app/controllers/blog.controller.js');
    const r1 = b.list(1).data, r2 = b.list(2).data;
    console.log(JSON.stringify({ n1: r1.posts.length, n2: r2.posts.length, lead2: r2.lead, topics2: r2.topics.length,
      canon: r2.canonical, cur: r2.pager.items.find((i) => i.current).n, prev: r2.pager.prev, first: r1.posts[0].slug, first2: r2.posts[0].slug }));`;
  const out = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: new URL('..', import.meta.url), env: { ...process.env, BLOG_PER_PAGE: '4' } }).toString());
  assert.equal(out.n1, 4);
  assert.equal(out.n2, 4);
  assert.equal(out.lead2, null);
  assert.equal(out.topics2, 0);
  assert.match(out.canon, /\/blog\/trang\/2$/);
  assert.equal(out.cur, 2);
  assert.equal(out.prev, '/blog');
  assert.notEqual(out.first, out.first2);
});

test('bảo mật: HSTS + CSP (meta từng trang) có mã băm khớp mọi script viết trong trang, không có on…= trong HTML', async () => {
  const { inlineHashes } = await import('../scripts/build.js');
  const headers = read('/_headers');
  assert.match(headers, /Strict-Transport-Security: max-age=31536000/);
  assert.match(headers, /Content-Security-Policy: frame-ancestors 'none'/);
  const files = fs.readdirSync(new URL('../dist', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.html'));
  const htmls = files.map((f) => read(`/${f}`));
  files.forEach((f, i) => {
    const csp = htmls[i].match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)?.[1];
    assert.ok(csp, `${f}: thiếu CSP`);
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /object-src 'none'/);
    assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
    // CSP phải đứng trước mọi script
    assert.ok(htmls[i].indexOf('Content-Security-Policy') < htmls[i].indexOf('<script'), `${f}: CSP sau script`);
    for (const h of inlineHashes([htmls[i]])) assert.ok(csp.includes(h), `${f}: thiếu ${h}`);
    // Xử lý sự kiện viết thẳng trong thẻ (onclick=…) bị CSP chặn: phải gắn bằng JS
    assert.doesNotMatch(htmls[i], /<[a-z][^>]*\son[a-z]+="/i, f);
  });
});

test('a11y: chip chương là link (aria-current), không gắn aria-pressed', () => {
  for (const base of ['/thi-bang-lai-xe-may', '/thi-bang-lai-o-to']) {
    const html = read(`${base}/sa-hinh/index.html`);
    assert.match(html, /<a class="chip" href="[^"]+" aria-current="page">/);
    assert.doesNotMatch(html, /<a [^>]*aria-pressed/);
  }
});

test('trang xe: bảng xe khác cùng tầm giá (đang bán, giá gần, không trùng xe cùng phân khúc)', () => {
  for (const m of xe.withPage().filter((x) => x.status === 'dang-ban')) {
    const peers = xe.peers(m).map((p) => p.slug);
    const alts = xe.budgetPeers(m, peers);
    for (const a of alts) {
      assert.notEqual(a.slug, m.slug);
      assert.ok(!peers.includes(a.slug), `${m.slug}: ${a.slug} đã có ở cùng phân khúc`);
      assert.equal(a.status, 'dang-ban');
      assert.ok(Math.abs(a.price.min - m.price.min) / m.price.min <= xe.BUDGET_BAND[1], `${m.slug}: ${a.slug} lệch giá quá xa`);
    }
    const t = xeCtrl.budgetTable(m, peers);
    if (t) { assert.equal(t.rows[0].self, true); assert.equal(t.rows.length, alts.length + 1); }
  }
  const html = read('/xe/vision/index.html');
  assert.match(html, /id="cung-tam-gia"/);
  assert.match(html, /href="\/so-sanh-xe\?a=vision&amp;b=[a-z0-9-]+"/);
  const stopped = xe.withPage().find((x) => x.status !== 'dang-ban');
  if (stopped) assert.equal(xeCtrl.budgetTable(stopped, []), null);
});

test('thi bằng lái khi mất mạng: sw.js liệt kê trang thi + CSS/JS/font có thật, manifest chỉ ở trang thi', async () => {
  const sw = read('/sw.js');
  assert.doesNotMatch(sw, /__VERSION__';|= __PRECACHE__/);
  const list = JSON.parse(sw.match(/const PRECACHE = (\[[\s\S]*?\]);/)[1]);
  for (const p of ['/thi-bang-lai-xe-may/thi-thu', '/thi-bang-lai-o-to/thi-thu', '/thi-bang-lai-xe-may/on-tap']) assert.ok(list.includes(p), p);
  for (const f of list) {
    const local = f.includes('.') ? `dist${f.split('?')[0]}` : `dist${f}/index.html`;
    assert.ok(fs.existsSync(local), `thiếu ${f}`);
  }
  // Mọi module JS trang thi thử import phải có trong danh sách (thiếu là mất mạng hỏng trang)
  // Bản React: mọi tệp /assets trang thi thử nạp (modulepreload) phải có trong danh sách
  const thiHtml = fs.readFileSync('dist/thi-bang-lai-xe-may/thi-thu/index.html', 'utf8');
  for (const [, a] of thiHtml.matchAll(/href="(\/assets\/[^"]+\.js)"/g)) assert.ok(list.includes(a), a);
  assert.match(read('/thi-bang-lai-xe-may/thi-thu/index.html'), /<link rel="manifest" href="\/thi-bang-lai.webmanifest">/);
  assert.match(read("/thi-bang-lai-xe-may/thi-thu/index.html"), /class="gx-off js-only" id="gx-off"/);
  assert.doesNotMatch(read('/xe/vision/index.html'), /rel="manifest"/);
  const man = JSON.parse(fs.readFileSync('dist/thi-bang-lai.webmanifest', 'utf8'));
  assert.ok(man.start_url.startsWith(man.scope));
  for (const i of man.icons) assert.ok(fs.existsSync(`dist${i.src}`), i.src);
  assert.match(fs.readFileSync('dist/_headers', 'utf8'), /\/sw\.js\n\s+Cache-Control: no-cache/);
  // Phạm vi service worker không vượt ra ngoài phần thi bằng lái
  assert.match(fs.readFileSync(new URL('../web/app/lib/gplx-store.ts', import.meta.url), 'utf8'), /scope: '\/thi-bang-lai'/);
});

test('trang chọn hạng bằng /thi-bang-lai: 5 nhóm, 15 hạng, số liệu khớp quy định, link thi thử đúng hạng', async () => {
  const html = read('/thi-bang-lai/index.html');
  const { allHangs } = await import('../app/controllers/gplx.controller.js');
  assert.match(html, /<h1 class="pg-h1">Thi thử bằng lái xe<\/h1>/);
  assert.match(html, /class="site-nav__link" href="\/thi-bang-lai"[^>]*aria-current="page"/);
  const groups = [...html.matchAll(/<h2 id="tb-[^"]+">([^<]+)<\/h2>/g)].map((m) => m[1]);
  assert.deepEqual(groups, ['Xe máy, mô tô', 'Ô tô con', 'Xe tải', 'Xe khách', 'Kéo rơ moóc']);
  const badges = [...html.matchAll(/<th scope="row" class="tb-h">([^<]+)<\/th>/g)].map((m) => m[1]);
  assert.deepEqual(badges, ['A1', 'A', 'B1', 'B', 'C1', 'C', 'D1', 'D2', 'D', 'BE', 'C1E', 'CE', 'D1E', 'D2E', 'DE']);
  for (const r of allHangs().flatMap((g) => g.rows)) {
    const i = html.indexOf(`<th scope="row" class="tb-h">${r.h}</th>`);
    const row = html.slice(i, html.indexOf('</tr>', i)).replace(/\s+/g, ' ');
    assert.ok(row.includes(`<td class="is-num">${r.count}</td><td class="is-num">${r.minutes} phút</td>`), `hạng ${r.h}: số câu, phút`);
    assert.ok(row.includes(`<td class="is-num">${r.pass}/${r.count}</td>`), `hạng ${r.h}: điểm đạt`);
    assert.ok(row.includes(`href="${r.href}"`), `hạng ${r.h}: link thi thử`);
  }
  // Mọi trang thi bằng lái có breadcrumb về /thi-bang-lai
  for (const p of ['/thi-bang-lai-xe-may', '/thi-bang-lai-mo-to-b1', '/thi-bang-lai-o-to/thi-thu', '/le-phi-thi-bang-lai']) {
    assert.match(read(`${p}/index.html`), /"name":"Thi bằng lái","item":"https:\/\/camnangxeviet\.com\/thi-bang-lai"/, p);
  }
});

test('bài blog không có updated: sửa bài giữ nguyên ngày đăng hiển thị (yêu cầu chủ web 14/12/2026)', () => {
  const dir = new URL('../content/blog/', import.meta.url);
  const bad = fs.readdirSync(dir).filter((f) => f.endsWith('.md') && /^updated:/m.test(fs.readFileSync(new URL(f, dir), 'utf8').split(/\n---\n/)[0]));
  assert.deepEqual(bad, []);
});

// Giao diện "như người viết" (logo XV, người viết Admin, nguồn số liệu)
test('đầu trang: logo XV, ngày nằm cùng hàng menu, không có dải phụ, không còn ghi chú báo sai số liệu', () => {
  const html = read('/index.html');
  assert.match(html, /<span class="logo" aria-hidden="true"><span class="logo__m">XV<\/span><span class="logo__t"><b>Xe Việt<\/b><small>CẨM NANG NUÔI XE<\/small><\/span><\/span>/);
  assert.match(html, /<\/a>\s*<time class="site-date" id="site-date" hidden><\/time>/, 'ngày ngay sau logo trong header');
  assert.doesNotMatch(html, /class="topbar/);
  assert.match(html, /href="\/gioi-thieu#so-lieu"/, 'link Cách lấy số liệu ở chân trang');
  assert.match(read('/gioi-thieu/index.html'), /<h2 id="so-lieu">/);
  assert.doesNotMatch(html, /Báo sai số liệu/);
});

test('bài viết: người viết Admin, không ảnh/hộp tác giả, không hộp nguồn số liệu (yêu cầu chủ web 16/12/2026)', () => {
  const html = read('/blog/dung-tich-binh-xang-xe-may/index.html');
  assert.match(html, /<p class="bn-by"><b>Admin<\/b> · <time/);
  assert.doesNotMatch(html, /Số liệu trong bài lấy từ đâu|class="bn-src"/);
  assert.doesNotMatch(html, /Về tác giả|Kiểm tra số liệu|Báo sai số liệu/);
});

// ---------- Giao diện điện thoại ----------
test('điện thoại: CSS riêng chỉ nạp ở màn ≤ 899px, menu ☰ khóa nền, ô nhập không làm iOS phóng to', () => {
  const home = read('/index.html');
  assert.match(home, /<link rel="stylesheet" href="\/css\/mobile\.css\?v=[^"]+" media="\(max-width: 899px\)">/);
  assert.match(home, /viewport-fit=cover/);
  const css = read('/css/mobile.css');
  assert.match(css, /\.site-nav\.is-open ?\{[^}]*position: fixed/);
  assert.match(css, /\.bl-search input[^{]*\{ ?font-size: 16px;? ?\}/);
  const js = fs.readFileSync(new URL('../web/app/hooks/useMobileMenu.ts', import.meta.url), 'utf8');
  assert.match(js, /el\.inert = open/, 'nền trang bị khóa khi mở menu');
  assert.match(js, /e\.key === 'Escape'/);
  // Ôn tập theo hạng: nút thi thử và xem bộ câu ngay dưới số liệu đề
  assert.match(read('/thi-bang-lai-xe-may/index.html'), /<p class="gh-cta"><a class="btn btn--primary" href="\/thi-bang-lai-xe-may\/thi-thu\?hang=A1">Thi thử hạng A1<\/a><a class="btn btn--secondary" href="\/thi-bang-lai-xe-may\/250-cau">Xem 250 câu<\/a><\/p>/);
});

test('SEO: mô tả trang (trừ bài blog) dài 120–160 ký tự; không còn link "chi tiết"', () => {
  const bad = [];
  const walk = (dir) => {
    for (const f of fs.readdirSync(new URL(`../dist${dir}`, import.meta.url), { withFileTypes: true })) {
      if (f.isDirectory()) { if (`${dir}/${f.name}` !== '/blog') walk(`${dir}/${f.name}`); continue; }
      if (f.name !== 'index.html') continue;
      const s = read(`${dir}/index.html`);
      if (/<meta name="robots" content="[^"]*noindex/.test(s)) continue;
      const d = s.match(/<meta name="description" content="([^"]*)"/)?.[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
      if (d == null) continue;
      const n = [...d].length;
      if (n < 120 || n > 160) bad.push(`${dir || '/'} (${n})`);
    }
  };
  walk('');
  assert.deepEqual(bad.slice(0, 10), [], `${bad.length} trang`);
  assert.doesNotMatch(read('/index.html'), /href="\/chinh-sach-bao-mat[^"]*">chi tiết</);
  assert.doesNotMatch(read('/index.html'), /chat-panel__foot/); // khung trợ lý không còn dòng chữ nhỏ cuối khung
});

test('nhận diện thương hiệu: WebSite/Organization có alternateName, Giới thiệu có FAQ "là trang gì" khớp chữ trong trang', () => {
  const ld = (p) => [...read(p).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const graph = ld('/index.html')[0]['@graph'];
  for (const t of ['WebSite', 'Organization']) {
    const n = graph.find((g) => g['@type'] === t);
    assert.equal(n.name, 'Cẩm Nang Xe Việt', t);
    assert.ok(n.alternateName.includes('camnangxeviet.com'), t);
  }
  assert.deepEqual(graph.find((g) => g['@type'] === 'Organization').sameAs, ['https://www.facebook.com/camnangxeviet']);
  const html = read('/gioi-thieu/index.html');
  const all = ld('/gioi-thieu/index.html').flat();
  assert.ok(all.some((x) => x['@type'] === 'AboutPage' && x.mainEntity['@id'] === 'https://camnangxeviet.com/#organization'));
  const faq = all.find((x) => x['@type'] === 'FAQPage').mainEntity;
  assert.equal(faq[0].name, 'Cẩm Nang Xe Việt là trang gì?');
  // Câu hỏi trong dữ liệu có cấu trúc phải hiện trên trang
  for (const q of faq) assert.ok(html.includes(`<h3>${q.name}</h3>`), q.name);
});

test('luồng Chọn xe: Tìm xe → So sánh 2 xe, chung thanh bước; menu 1 mục', () => {
  assert.match(read('/tim-xe/index.html'), /class="tk-next"><a [^>]*href="\/so-sanh-xe\?a=[a-z0-9-]+&amp;b=[a-z0-9-]+"/);
  assert.match(read('/so-sanh-xe/index.html'), /class="cx-steps"[\s\S]*href="\/tim-xe"/);
  assert.match(read('/tim-xe/index.html'), /aria-current="step"><b>1<\/b>Tìm xe/);
});

test('favicon cho Google: .ico + PNG 96px (bội số 48) + SVG, khai trong <head>', () => {
  const html = read('/index.html');
  for (const f of ['/favicon.ico', '/img/app/icon-96.png', '/favicon.svg']) {
    assert.ok(fs.existsSync(new URL(`../dist${f}`, import.meta.url)), f);
    assert.match(html, new RegExp(`<link rel="icon" href="${f}"`), f);
  }
});
