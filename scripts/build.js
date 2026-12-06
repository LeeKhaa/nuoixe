// Build: chạy mọi route trong app/routes.js → ghi ra dist/ thành HTML tĩnh.
//   1. Xoá dist/, chép public/ sang, sinh css/tokens.css từ design/tokens.json
//   2. Mỗi route: controller trả { view, data } → render → dist/<path>/index.html
//   3. Trang 404 → dist/404.html; sitemap.xml, robots.txt, rss.xml
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { routes, notFound, browserModels } from '../app/routes.js';
import { render } from '../app/core/render.js';
import { tokensCss } from './tokens.js';
import { sitemap, robots } from '../app/controllers/seo.controller.js';
import { rss } from '../app/controllers/blog.controller.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

function outFile(urlPath) {
  return urlPath === '/' ? path.join(DIST, 'index.html') : path.join(DIST, urlPath, 'index.html');
}

function write(file, html) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

export async function build() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true });
  write(path.join(DIST, 'css', 'tokens.css'), tokensCss());
  // Model thuần dùng lại trên trình duyệt: một công thức, không chép tay
  for (const f of browserModels) fs.cpSync(path.join(ROOT, 'app/models', f), path.join(DIST, 'js/models', f));

  const pages = [];
  for (const route of routes) {
    const { view, data } = await route.handler();
    write(outFile(route.path), render(view, data));
    if (!route.draft) pages.push(route.path); // bài nháp không vào sitemap
  }
  const { view, data } = await notFound();
  write(path.join(DIST, '404.html'), render(view, data));
  write(path.join(DIST, 'sitemap.xml'), sitemap(pages));
  write(path.join(DIST, 'robots.txt'), robots());
  write(path.join(DIST, 'rss.xml'), rss());

  return pages;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t = Date.now();
  const pages = await build();
  console.log(`Đã build ${pages.length} trang + 404 vào dist/ (${Date.now() - t} ms)`);
}
