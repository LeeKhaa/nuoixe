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

test('IndexNow: chỉ báo trang mới, trang đổi nội dung và trang bị gỡ; bỏ qua script, mã ?v=, tệp /assets', () => {
  const page = (main, v) => `<title>T</title><link href="/css/a.css?v=${v}"><script src="/assets/x-${v}.js"></script><script>ctx(${v})</script><main>${main}</main>`;
  const cu = dist({ '/': page('A', 'aaaaaaaaaa'), '/x': page('X', 'aaaaaaaaaa'), '/go': page('G', 'aaaaaaaaaa') });
  const moi = dist({ '/': page('A', 'bbbbbbbbbb'), '/x': page('X2', 'bbbbbbbbbb'), '/moi': page('M', 'bbbbbbbbbb') });
  assert.deepEqual(changedUrls(cu, moi).sort(), [`${site.url}/go`, `${site.url}/moi`, `${site.url}/x`].sort());
  assert.equal(normalize('<main><a href="a.js?v=0123456789">x</a><!-- -->y</main>'), '\n\n<main><a href="a.js">x</a>y</main>');
  assert.equal(sitemapUrls(moi).length, 3);
});

test('IndexNow: file khóa trong public/ khớp site.indexNowKey', () => {
  const key = site.indexNowKey;
  assert.match(key, /^[a-f0-9]{32}$/);
  assert.equal(fs.readFileSync(new URL(`../public/${key}.txt`, import.meta.url), 'utf8').trim(), key);
});
