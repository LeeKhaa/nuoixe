// So bản React (web/build/client) với bản cũ (dist) từng trang đã chuyển: thẻ SEO và chữ trong trang phải giống.
// Chạy: npm run build && npm run web:build && node scripts/so-sanh-react.js
import fs from 'node:fs';
import path from 'node:path';
import { prerenderPaths as list } from '../web/prerender.ts';
const prerenderPaths = list();

const OLD = 'dist', NEW = 'web/build/client';
const read = (dir, p) => fs.readFileSync(path.join(dir, p, 'index.html'), 'utf8');
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const attr = (html, re) => [...html.matchAll(re)].map((m) => unesc(m[1]));
const text = (html) => unesc((html.match(/<main[^>]*>([\s\S]*?)<\/main>/) || [])[1] || '')
  .replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// Phần cần giống: tiêu đề, mô tả, robots, canonical, og, JSON-LD, đầu trang, chữ trong <main>, các link
export function seo(html) {
  return {
    title: attr(html, /<title>([^<]*)<\/title>/g),
    meta: attr(html, /<meta (?:name|property)="((?:description|robots|og:[a-z:]+|twitter:card)"[^>]*content="[^"]*)"/g).sort(),
    canonical: attr(html, /<link rel="canonical" href="([^"]*)"/g),
    jsonLd: attr(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g).map((j) => JSON.stringify(JSON.parse(j))),
    h1: attr(html, /<h1[^>]*>([\s\S]*?)<\/h1>/g).map((h) => h.replace(/<[^>]+>/g, '')),
    main: text(html),
    links: attr(html, /<a [^>]*href="([^"]*)"/g),
  };
}

export function diff(p) {
  const a = seo(read(OLD, p)), b = seo(read(NEW, p));
  return Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => ({ path: p, field: k, old: a[k], new: b[k] }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const bad = prerenderPaths.flatMap(diff);
  for (const d of bad) console.log(`✗ ${d.path} ${d.field}\n  cũ:   ${JSON.stringify(d.old).slice(0, 400)}\n  mới:  ${JSON.stringify(d.new).slice(0, 400)}`);
  console.log(bad.length ? `${bad.length} chỗ lệch` : `✓ ${prerenderPaths.length} trang giống bản cũ`);
  process.exitCode = bad.length ? 1 : 0;
}
