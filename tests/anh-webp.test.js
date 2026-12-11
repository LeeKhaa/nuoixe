// Ảnh bài blog: có bản WebP thì ra <picture> với srcset, chưa có thì giữ <img> jpg như cũ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { figure, picture, webpSrcset, postImages, imageManifest } from '../app/models/blog.model.js';

const img = { src: '/img/blog/x/1.jpg', alt: 'Xe "A"', width: 1200, height: 800, webp: [480, 800, 1200] };

test('webpSrcset đổi .jpg thành các bản -<cỡ>.webp', () => {
  assert.equal(webpSrcset(img.src, img.webp), '/img/blog/x/1-480.webp 480w, /img/blog/x/1-800.webp 800w, /img/blog/x/1-1200.webp 1200w');
  assert.equal(webpSrcset(img.src, []), '');
});

test('picture: có WebP → <picture><source>, không có → <img> trơn', () => {
  const html = picture(img, { sizes: '100vw', attrs: 'loading="lazy"' });
  assert.match(html, /^<picture><source type="image\/webp" srcset="[^"]+1-800\.webp 800w[^"]*" sizes="100vw"><img src="\/img\/blog\/x\/1\.jpg" alt="Xe &quot;A&quot;" width="1200" height="800" loading="lazy"><\/picture>$/);
  assert.match(picture({ ...img, webp: [] }, { sizes: '100vw' }), /^<img /);
});

test('ảnh đầu bài tải ngay (fetchpriority), ảnh trong bài lazy', () => {
  assert.match(figure(img, { hero: true }), /fetchpriority="high"/);
  assert.doesNotMatch(figure(img, { hero: true }), /loading="lazy"/);
  assert.match(figure(img), /loading="lazy"/);
});

test('mọi ảnh bài đã tải đều có đủ tệp WebP ghi trong anh.json', () => {
  const dir = new URL('../public/img/blog/', import.meta.url);
  for (const slug of fs.readdirSync(dir)) {
    const man = imageManifest(slug);
    if (!man) continue;
    for (const it of man.items) {
      assert.ok(it.webp?.length, `${slug}/${it.file} chưa có bản WebP (chạy node scripts/anh-webp.js ${slug})`);
      for (const w of it.webp) assert.ok(fs.existsSync(new URL(`${slug}/${it.file.replace(/\.jpg$/, `-${w}.webp`)}`, dir)), `${slug}: thiếu ${w}.webp`);
    }
    assert.ok(postImages(slug, man.items.map(() => ({})), man).every((p) => p.webp.length));
  }
});
