import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from '../scripts/build.js';
import { routes } from '../app/routes.js';
import { render } from '../app/core/render.js';

const pages = await build();
const read = (p) => fs.readFileSync(new URL(`../dist${p}`, import.meta.url), 'utf8');

test('mỗi route có đường dẫn riêng, bắt đầu bằng /', () => {
  const paths = routes.map((r) => r.path);
  assert.equal(new Set(paths).size, paths.length);
  for (const p of paths) assert.match(p, /^\//);
});

test('build ra trang chủ, 404 và file tĩnh', () => {
  assert.deepEqual(pages, routes.map((r) => r.path));
  for (const f of ['/index.html', '/404.html', '/css/tokens.css', '/css/components.css', '/css/main.css', '/js/nuoixe.js', '/favicon.svg', '/_headers', '/robots.txt']) {
    assert.ok(fs.existsSync(new URL(`../dist${f}`, import.meta.url)), `thiếu ${f}`);
  }
});

test('trang chủ có tiêu đề, mô tả, canonical, ngôn ngữ vi', () => {
  const html = read('/index.html');
  assert.match(html, /<html lang="vi"[ >]/);
  assert.match(html, /<title>Nuôi Xe – .+<\/title>/);
  assert.match(html, /<meta name="description" content=".{50,}">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/nuoixe\.pages\.dev\/">/);
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, 'đúng 1 thẻ h1');
});

test('trang 404 không cho Google index', () => {
  const html = read('/404.html');
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(html, /rel="canonical"/);
});

test('không còn sót thẻ {{ }} chưa thay trong HTML', () => {
  for (const p of ['/index.html', '/404.html']) assert.doesNotMatch(read(p), /\{\{|\}\}/, p);
});

test('view tự thoát ký tự HTML trong dữ liệu (chống chèn mã)', () => {
  const html = render('pages/404', { pageTitle: '<script>x</script>', site: { lang: 'vi', name: 'A' } });
  assert.doesNotMatch(html, /<script>x<\/script>/);
  assert.match(html, /&lt;script&gt;/);
});

test('tokens.css sinh từ design/tokens.json, có theme sáng và tối', () => {
  const css = read('/css/tokens.css');
  assert.match(css, /--primary: #c2410c;/);
  assert.match(css, /\[data-theme="dark"\]/);
  assert.match(css, /\.t-h1 \{/);
});

test('CSS trang chỉ dùng biến, không viết mã màu trực tiếp', () => {
  const css = fs.readFileSync(new URL('../public/css/main.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i);
});
