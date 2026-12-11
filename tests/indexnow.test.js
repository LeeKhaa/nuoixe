import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { changedUrls, sitemapUrls, normalize } from '../scripts/indexnow.js';
import { site } from '../app/config.js';

function dist(pages) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'inx-'));
  const locs = Object.keys(pages).map((p) => `<url><loc>${site.url}${p}</loc></url>`).join('');
  fs.writeFileSync(path.join(d, 'sitemap.xml'), `<urlset>${locs}</urlset>`);
  for (const [p, html] of Object.entries(pages)) {
    const f = p === '/' ? path.join(d, 'index.html') : path.join(d, p, 'index.html');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, html);
  }
  return d;
}

test('IndexNow: chỉ báo trang mới, trang đổi nội dung và trang bị gỡ; bỏ qua mã ?v= của CSS/JS', () => {
  const cu = dist({ '/': '<link href="/css/a.css?v=aaaaaaaaaa">A', '/x': 'X', '/go': 'G' });
  const moi = dist({ '/': '<link href="/css/a.css?v=bbbbbbbbbb">A', '/x': 'X2', '/moi': 'M' });
  assert.deepEqual(changedUrls(cu, moi).sort(), [`${site.url}/go`, `${site.url}/moi`, `${site.url}/x`].sort());
  assert.equal(normalize('a.js?v=0123456789"'), 'a.js"');
  assert.equal(sitemapUrls(moi).length, 3);
});

test('IndexNow: file khóa trong public/ khớp site.indexNowKey', () => {
  const key = site.indexNowKey;
  assert.match(key, /^[a-f0-9]{32}$/);
  assert.equal(fs.readFileSync(new URL(`../public/${key}.txt`, import.meta.url), 'utf8').trim(), key);
});
