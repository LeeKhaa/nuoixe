// Rà SEO kỹ thuật trên bản build thật (dist/). Dùng cho lệnh /seo-ky-thuat và tests/seo.test.js.
//   node scripts/kiem-seo.js            → in tóm tắt lỗi theo mức P0/P1/P2
//   node scripts/kiem-seo.js --json     → in toàn bộ kết quả dạng JSON
//   node scripts/kiem-seo.js --chi-tiet → in cả danh sách trang của từng lỗi
// Chạy `npm run build` trước. Không sửa file nào, chỉ đọc.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = 'https://camnangxeviet.com';

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const text = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i')); return m ? decode(m[2] ?? m[3]) : null; };
const metaContent = (html, key, val) => {
  for (const t of html.match(/<meta\b[^>]*>/gi) || []) if ((attr(t, key) || '').toLowerCase() === val) return attr(t, 'content');
  return null;
};

// Đường dẫn URL → file trong dist (theo html_handling "drop-trailing-slash" của Cloudflare)
export function urlToFile(dist, p) {
  p = decodeURI(p.split('#')[0].split('?')[0]);
  if (p === '/' || p === '') return path.join(dist, 'index.html');
  const clean = p.replace(/\/$/, '');
  for (const f of [path.join(dist, clean), path.join(dist, clean, 'index.html'), path.join(dist, clean + '.html')]) {
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  }
  return null;
}

function fileToUrl(dist, f) {
  const rel = '/' + path.relative(dist, f).split(path.sep).join('/');
  if (rel === '/index.html') return '/';
  return rel.replace(/\/index\.html$/, '');
}

export function readRedirects(dist) {
  const file = path.join(dist, '_redirects');
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    .map((l) => { const [from, to, code] = l.split(/\s+/); return { from, to, code: Number(code || 302) }; });
}

// Phân tích 1 trang HTML
export function parsePage(html) {
  const head = html.split(/<\/head>/i)[0];
  const body = html.slice(head.length);
  const title = (head.match(/<title>([\s\S]*?)<\/title>/i) || [])[1];
  const canonicals = (head.match(/<link\b[^>]*rel="canonical"[^>]*>/gi) || []).map((t) => attr(t, 'href'));
  const robots = metaContent(head, 'name', 'robots') || '';
  const headings = [...body.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ level: Number(m[1]), text: text(m[2]) }));
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const links = [...body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((m) => ({ href: attr(m[0], 'href'), text: text(m[2]), aria: attr(m[0], 'aria-label') }));
  const imgs = (body.match(/<img\b[^>]*>/gi) || []).map((t) => ({ src: attr(t, 'src'), alt: attr(t, 'alt'), width: attr(t, 'width'), height: attr(t, 'height'), loading: attr(t, 'loading'), tag: t }));
  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)].map((m) => {
    try { return { ok: true, data: JSON.parse(m[1]) }; } catch (e) { return { ok: false, error: e.message }; }
  });
  return {
    title: title == null ? null : decode(title).trim(),
    description: metaContent(head, 'name', 'description'),
    canonicals, noindex: /noindex/i.test(robots),
    lang: (html.match(/<html\b[^>]*\slang="([^"]*)"/i) || [])[1] || null,
    viewport: !!metaContent(head, 'name', 'viewport'),
    favicon: /<link\b[^>]*rel="icon"/i.test(head),
    og: { title: metaContent(head, 'property', 'og:title'), description: metaContent(head, 'property', 'og:description'), image: metaContent(head, 'property', 'og:image'), url: metaContent(head, 'property', 'og:url') },
    headings, ids, links, imgs, jsonLd,
    bodyText: text(body.replace(/<script[\s\S]*?<\/script>/gi, '')),
  };
}

const types = (node) => {
  const out = [];
  const visit = (n) => {
    if (Array.isArray(n)) return n.forEach(visit);
    if (!n || typeof n !== 'object') return;
    if (n['@type']) out.push(...[].concat(n['@type']));
    if (n['@graph']) visit(n['@graph']);
  };
  visit(node);
  return out;
};
const findType = (node, t) => {
  let hit = null;
  const visit = (n) => {
    if (hit || !n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(visit);
    if ([].concat(n['@type'] || []).includes(t)) { hit = n; return; }
    Object.values(n).forEach(visit);
  };
  visit(node);
  return hit;
};

const VAGUE = /^(xem thêm|tại đây|ở đây|click|bấm vào đây|đọc thêm|chi tiết|link|here|more)\.?$/i;

export function audit(dist = path.join(ROOT, 'dist')) {
  const issues = [];
  const add = (level, code, msg, url, detail) => issues.push({ level, code, msg, url, detail });

  // Trang quản trị (/admin) là ứng dụng riêng sau đăng nhập, chặn trong robots.txt: không rà SEO
  const files = walk(dist).filter((f) => f.endsWith('.html') && !f.startsWith(path.join(dist, 'admin') + path.sep));
  const pages = new Map();
  for (const f of files) {
    const url = fileToUrl(dist, f);
    pages.set(url, { url, file: f, ...parsePage(fs.readFileSync(f, 'utf8')), is404: url === '/404.html' });
  }

  const sitemapXml = fs.existsSync(path.join(dist, 'sitemap.xml')) ? fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8') : '';
  const sitemapUrls = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]));
  const sitemapPaths = new Set(sitemapUrls.map((u) => u.replace(HOST, '') || '/'));
  const redirects = readRedirects(dist);
  const redirectFrom = new Map(redirects.map((r) => [r.from, r]));

  // robots.txt
  const robotsTxt = fs.existsSync(path.join(dist, 'robots.txt')) ? fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8') : null;
  if (!robotsTxt) add('P0', 'robots-thieu', 'Không có robots.txt');
  else {
    if (!/^Sitemap:\s*https:\/\/camnangxeviet\.com\/sitemap\.xml/mi.test(robotsTxt)) add('P1', 'robots-sitemap', 'robots.txt thiếu dòng Sitemap đúng');
    for (const m of robotsTxt.matchAll(/^Disallow:\s*(\S+)/gmi)) {
      if (m[1] === '/' || /^\/(css|js|img|fonts)/.test(m[1])) add('P0', 'robots-chan', `robots.txt chặn ${m[1]}`);
    }
  }

  // sitemap
  if (!sitemapUrls.length) add('P0', 'sitemap-rong', 'sitemap.xml trống hoặc không có');
  for (const u of sitemapUrls) {
    const p = u.replace(HOST, '') || '/';
    if (!u.startsWith(HOST)) { add('P0', 'sitemap-host', 'URL sitemap sai tên miền', u); continue; }
    const pg = pages.get(p);
    if (redirectFrom.has(p)) add('P0', 'sitemap-redirect', 'URL trong sitemap đang bị chuyển hướng', p);
    else if (!pg) add('P0', 'sitemap-404', 'URL trong sitemap không có trang', p);
    else if (pg.noindex) add('P0', 'sitemap-noindex', 'URL trong sitemap có noindex', p);
    else if (pg.canonicals[0] && pg.canonicals[0] !== u) add('P0', 'sitemap-canonical', 'URL trong sitemap khác canonical của trang', p, pg.canonicals[0]);
  }
  for (const m of sitemapXml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
    if (!/^\d{4}-\d{2}-\d{2}/.test(m[1]) || new Date(m[1]) > new Date(Date.now() + 86400000)) add('P1', 'sitemap-lastmod', `lastmod sai/ở tương lai: ${m[1]}`);
  }

  // redirects
  for (const r of redirects) {
    if (redirectFrom.has(r.to)) add('P0', 'redirect-chuoi', `Chuỗi redirect ${r.from} → ${r.to} → ${redirectFrom.get(r.to).to}`, r.from);
    if (r.to === r.from) add('P0', 'redirect-vong', 'Redirect vòng', r.from);
    if (r.to.startsWith('/') && !r.to.includes('*') && !r.to.includes(':') && !urlToFile(dist, r.to)) add('P0', 'redirect-dich', `Đích redirect không tồn tại: ${r.to}`, r.from);
    if (![301, 308].includes(r.code)) add('P2', 'redirect-tam', `Redirect ${r.code} (không phải 301)`, r.from);
  }

  // từng trang
  const titles = new Map(); const descs = new Map();
  const inbound = new Map([...pages.keys()].map((u) => [u, new Set()]));
  const graph = new Map();
  for (const pg of pages.values()) {
    const u = pg.url;
    if (pg.is404) { if (!pg.noindex) add('P1', '404-index', 'Trang 404 thiếu noindex', u); continue; }
    if (pg.lang !== 'vi') add('P1', 'lang', `lang="${pg.lang}"`, u);
    if (!pg.viewport) add('P1', 'viewport', 'Thiếu viewport', u);
    if (!pg.favicon) add('P2', 'favicon', 'Thiếu favicon', u);

    if (!pg.noindex) {
      if (pg.canonicals.length !== 1) add('P0', 'canonical-so', `Có ${pg.canonicals.length} canonical`, u);
      const c = pg.canonicals[0];
      if (c) {
        if (!/^https:\/\/camnangxeviet\.com(\/|$)/.test(c)) add('P0', 'canonical-host', 'Canonical không tuyệt đối/https/sai host (www?)', u, c);
        const cp = c.replace(HOST, '') || '/';
        if (cp !== u) {
          if (!pages.has(cp)) add('P0', 'canonical-gay', 'Canonical trỏ tới trang không có', u, c);
          if (sitemapPaths.has(u)) add('P0', 'canonical-khac-sitemap', 'Trang trong sitemap nhưng canonical về trang khác', u, c);
        } else if (!sitemapPaths.has(u)) add('P1', 'sitemap-thieu', 'Trang tự canonical, index được nhưng không có trong sitemap', u);
      }
    } else if (sitemapPaths.has(u)) { /* đã báo ở trên */ }

    // title / description
    if (!pg.title) add('P1', 'title-thieu', 'Thiếu title', u);
    else {
      if ([...pg.title].length > 60) add('P2', 'title-dai', `Title ${[...pg.title].length} ký tự (> 60)`, u, pg.title);
      if (!pg.noindex) titles.set(pg.title, [...(titles.get(pg.title) || []), u]);
    }
    if (!pg.description) add('P1', 'desc-thieu', 'Thiếu meta description', u);
    else {
      const n = [...pg.description].length;
      if (n < 120 || n > 160) add('P2', 'desc-do-dai', `Description ${n} ký tự (ngoài 120–160)`, u, pg.description);
      if (!pg.noindex) descs.set(pg.description, [...(descs.get(pg.description) || []), u]);
    }

    // headings
    const h1 = pg.headings.filter((h) => h.level === 1);
    if (h1.length !== 1) add('P1', 'h1-so', `Có ${h1.length} thẻ H1`, u);
    let prev = 1;
    for (const h of pg.headings) {
      if (h.level > prev + 1) { add('P2', 'heading-nhay', `H${prev} → H${h.level} nhảy cóc ("${h.text.slice(0, 40)}")`, u); break; }
      prev = h.level;
    }

    // links
    const outs = new Set();
    for (const l of pg.links) {
      const href = l.href;
      if (!href || /^(mailto:|tel:|javascript:)/.test(href)) continue;
      let p = null;
      if (href.startsWith('#')) {
        const id = decodeURIComponent(href.slice(1));
        if (id && !pg.ids.has(id)) add('P1', 'anchor-gay', `Anchor #${id} không có trên trang`, u);
        continue;
      }
      if (href.startsWith('/') && !href.startsWith('//')) p = href;
      else if (href.startsWith(HOST)) p = href.slice(HOST.length) || '/';
      else if (/^https?:\/\/(www\.)?camnangxeviet\.com/.test(href) || /workers\.dev/.test(href)) { add('P1', 'link-host', 'Link nội bộ dùng host lạ (www/workers.dev)', u, href); continue; }
      else continue;
      const [pathPart, hash] = p.split('#');
      const clean = pathPart.split('?')[0];
      if (redirectFrom.has(clean)) { add('P1', 'link-redirect', `Link tới URL đang 301: ${clean}`, u); continue; }
      const target = urlToFile(dist, clean);
      if (!target) { add('P1', 'link-gay', `Link gãy: ${p}`, u); continue; }
      if (clean !== '/' && clean.endsWith('/')) add('P2', 'link-gach-cuoi', `Link có / cuối (Cloudflare sẽ 307): ${clean}`, u);
      const tu = target.endsWith('.html') ? fileToUrl(dist, target) : null;
      if (tu && hash && pages.get(tu) && !pages.get(tu).ids.has(decodeURIComponent(hash))) add('P1', 'anchor-gay', `Anchor ${p} không tồn tại`, u);
      if (tu && tu !== u) { outs.add(tu); inbound.get(tu)?.add(u); }
      const anchor = (l.text || l.aria || '').trim();
      if (VAGUE.test(anchor)) add('P2', 'anchor-mo-ho', `Anchor mơ hồ "${anchor}" → ${clean}`, u);
    }
    graph.set(u, outs);

    // ảnh
    let firstImg = true;
    for (const img of pg.imgs) {
      if (img.alt == null) add('P1', 'img-alt', `Ảnh thiếu alt: ${img.src}`, u);
      if (!img.width || !img.height) add('P1', 'img-kich-thuoc', `Ảnh thiếu width/height: ${img.src}`, u);
      if (img.src && img.src.startsWith('/') && !urlToFile(dist, img.src)) add('P1', 'img-gay', `Ảnh không tồn tại: ${img.src}`, u);
      firstImg = false;
    }

    // JSON-LD
    const allTypes = [];
    for (const j of pg.jsonLd) {
      if (!j.ok) { add('P1', 'jsonld-parse', `JSON-LD không parse được: ${j.error}`, u); continue; }
      allTypes.push(...types(j.data));
      const faq = findType(j.data, 'FAQPage');
      if (faq) {
        for (const q of [].concat(faq.mainEntity || [])) {
          const name = (q.name || '').trim();
          if (name && !pg.bodyText.includes(name.slice(0, 40))) { add('P1', 'faq-khong-hien', `FAQ "${name.slice(0, 50)}" không thấy trên trang`, u); break; }
        }
      }
      const post = findType(j.data, 'BlogPosting') || findType(j.data, 'Article');
      if (post) {
        if (!post.headline) add('P1', 'post-headline', 'BlogPosting thiếu headline', u);
        if (!post.datePublished) add('P1', 'post-date', 'BlogPosting thiếu datePublished', u);
        if (!post.author) add('P1', 'post-author', 'BlogPosting thiếu author', u);
        if (!post.image) add('P2', 'post-image', 'BlogPosting thiếu image', u);
        if (post.image) {
          for (const im of [].concat(post.image)) {
            const src = typeof im === 'string' ? im : im.url;
            if (src && src.startsWith(HOST) && !urlToFile(dist, src.slice(HOST.length))) add('P1', 'post-image-gay', `Ảnh schema không tồn tại: ${src}`, u);
          }
        }
      }
    }
    if (u === '/' && !(allTypes.includes('WebSite') && allTypes.includes('Organization'))) add('P1', 'jsonld-home', 'Trang chủ thiếu WebSite/Organization', u, allTypes.join(','));
    if (/^\/blog\/[^/]+$/.test(u) && !pg.noindex) {
      if (!allTypes.includes('BlogPosting') && !allTypes.includes('Article')) add('P1', 'jsonld-post', 'Bài blog thiếu BlogPosting', u);
      if (!allTypes.includes('BreadcrumbList')) add('P1', 'jsonld-breadcrumb', 'Bài blog thiếu BreadcrumbList', u);
    }

    // OG
    for (const k of ['title', 'description', 'image', 'url']) if (!pg.og[k]) add('P2', 'og-thieu', `Thiếu og:${k}`, u);
    if (pg.og.image && pg.og.image.startsWith(HOST) && !urlToFile(dist, pg.og.image.slice(HOST.length))) add('P1', 'og-image-gay', `og:image không tồn tại: ${pg.og.image}`, u);
    if (!pg.noindex && pg.og.url && pg.canonicals[0] && pg.og.url !== pg.canonicals[0]) add('P2', 'og-url', 'og:url khác canonical', u);
  }

  for (const [t, us] of titles) if (us.length > 1) add('P1', 'title-trung', `Title trùng ở ${us.length} trang: "${t}"`, us[0], us);
  for (const [d, us] of descs) if (us.length > 1) add('P1', 'desc-trung', `Description trùng ở ${us.length} trang: "${d.slice(0, 60)}…"`, us[0], us);

  // trang mồ côi + độ sâu từ trang chủ
  const depth = new Map([['/', 0]]);
  const queue = ['/'];
  while (queue.length) {
    const u = queue.shift();
    for (const v of graph.get(u) || []) if (!depth.has(v)) { depth.set(v, depth.get(u) + 1); queue.push(v); }
  }
  for (const p of sitemapPaths) {
    if (p === '/') continue;
    if (!(inbound.get(p)?.size)) add('P1', 'mo-coi', 'Trang mồ côi (không trang nào link tới)', p);
    else if (!depth.has(p)) add('P1', 'khong-toi-duoc', 'Không đi tới được từ trang chủ', p);
    else {
      const d = depth.get(p);
      const important = !p.startsWith('/blog/') && !/\/cau-\d+$/.test(p) && p.split('/').length <= 2;
      if (important && d > 3) add('P1', 'do-sau', `Trang chính cách trang chủ ${d} click`, p);
      else if (d > 5) add('P2', 'do-sau', `Cách trang chủ ${d} click`, p);
    }
  }

  // ảnh trong public/img nặng hoặc không có bản WebP
  const imgDir = path.join(ROOT, 'public', 'img');
  if (fs.existsSync(imgDir)) {
    for (const f of walk(imgDir)) {
      const size = fs.statSync(f).size;
      if (/\.(jpe?g|png|webp|gif|avif)$/i.test(f) && size > 200 * 1024) add('P2', 'anh-nang', `Ảnh ${Math.round(size / 1024)} KB > 200 KB`, '/' + path.relative(path.join(ROOT, 'public'), f));
    }
  }

  const depths = [...depth.values()];
  return {
    issues,
    stats: {
      pages: pages.size, sitemap: sitemapUrls.length, redirects: redirects.length,
      maxDepth: Math.max(...depths), reachable: depth.size,
    },
    pages, inbound, depth,
  };
}

export function summarize(issues) {
  const groups = new Map();
  for (const i of issues) {
    const k = `${i.level} ${i.code}`;
    if (!groups.has(k)) groups.set(k, { level: i.level, code: i.code, msg: i.msg, items: [] });
    groups.get(k).items.push(i);
  }
  return [...groups.values()].sort((a, b) => a.level.localeCompare(b.level) || b.items.length - a.items.length);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = path.join(ROOT, 'dist');
  if (!fs.existsSync(dist)) { console.error('Chưa có dist/: chạy npm run build trước.'); process.exit(2); }
  const { issues, stats } = audit(dist);
  if (process.argv.includes('--json')) { console.log(JSON.stringify({ stats, issues }, null, 2)); } else {
  const detail = process.argv.includes('--chi-tiet');
  console.log(`Trang HTML: ${stats.pages} · sitemap: ${stats.sitemap} URL · redirect: ${stats.redirects} · đi tới được từ trang chủ: ${stats.reachable} · sâu nhất: ${stats.maxDepth} click`);
  const count = (l) => issues.filter((i) => i.level === l).length;
  console.log(`P0: ${count('P0')} · P1: ${count('P1')} · P2: ${count('P2')}`);
  for (const g of summarize(issues)) {
    console.log(`\n[${g.level}] ${g.code} × ${g.items.length}: ${g.msg}`);
    for (const i of g.items.slice(0, detail ? Infinity : 5)) console.log(`   ${i.url || ''}  ${i.msg !== g.msg ? i.msg : ''}${i.detail && !Array.isArray(i.detail) ? `  (${i.detail})` : ''}`);
    if (!detail && g.items.length > 5) console.log(`   … và ${g.items.length - 5} trang nữa`);
  }
  process.exitCode = count('P0') ? 1 : 0;
  }
}
