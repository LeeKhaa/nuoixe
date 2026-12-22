// Báo IndexNow (Bing, Yandex, Naver, Seznam…) các trang mới/đổi, để máy tìm kiếm ghé lại ngay thay vì đợi tự bò.
// Google không dùng IndexNow: Google đọc sitemap.xml (lastmod) đã khai trong robots.txt và Search Console.
//
//   node scripts/indexnow.js tat-ca            → mọi URL trong dist/sitemap.xml
//   node scripts/indexnow.js so-sanh <dist-cũ> → URL có HTML khác giữa dist-cũ và dist (kể cả trang bị gỡ khỏi sitemap)
//   thêm --gui để gửi thật (mặc định chỉ in danh sách)
//
// Trước khi gửi: kiểm tra file khóa trên site thật trả đúng khóa (sai thì Bing từ chối 403).
// Chạy trong Action "Báo IndexNow" (.github/workflows/indexnow.yml) sau khi Cloudflare deploy xong.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { site } from '../app/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
// api.indexnow.org chia sẻ cho mọi máy tìm kiếm tham gia; gửi thêm thẳng Bing để đọc được lỗi Bing trả (nếu có)
const ENDPOINTS = ['https://api.indexnow.org/indexnow', 'https://www.bing.com/indexnow'];
const MAX = 10000; // tối đa mỗi lần gửi theo giao thức

export function sitemapUrls(dist) {
  const file = path.join(dist, 'sitemap.xml');
  if (!fs.existsSync(file)) return [];
  return [...fs.readFileSync(file, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
}

function htmlFile(dist, url) {
  const p = new URL(url).pathname;
  return p === '/' ? path.join(dist, 'index.html') : path.join(dist, decodeURIComponent(p), 'index.html');
}

// Chỉ so phần người đọc thấy: tiêu đề, mô tả, nội dung <main>. Bỏ script (dữ liệu React, mã băm CSP), mã ?v=<băm>
// và tên tệp /assets của Vite: những thứ này đổi mỗi lần sửa CSS/JS, không phải trang đổi nội dung.
export const normalize = (html) => {
  const pick = (re) => html.match(re)?.[0] || '';
  return [pick(/<title>[\s\S]*?<\/title>/), pick(/<meta name="description"[^>]*>/), pick(/<main[\s\S]*<\/main>/)].join('\n')
    .replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!-- -->/g, '')
    .replace(/\?v=[0-9a-f]{6,}/g, '').replace(/\/assets\/[^"']+/g, '');
};

export function changedUrls(oldDist, newDist) {
  const oldUrls = new Set(sitemapUrls(oldDist));
  const newUrls = sitemapUrls(newDist);
  const read = (f) => (fs.existsSync(f) ? normalize(fs.readFileSync(f, 'utf8')) : null);
  const changed = newUrls.filter((u) => !oldUrls.has(u) || read(htmlFile(oldDist, u)) !== read(htmlFile(newDist, u)));
  const removed = [...oldUrls].filter((u) => !newUrls.includes(u));
  return [...changed, ...removed];
}

async function checkKey(key) {
  const url = `${site.url}/${key}.txt`;
  const res = await fetch(url, { headers: { 'cache-control': 'no-cache' } });
  const body = (await res.text()).trim();
  if (!res.ok || body !== key) throw new Error(`File khóa ${url} trả ${res.status} "${body.slice(0, 40)}", cần đúng khóa. Chưa gửi.`);
}

export async function submit(urls, { key = site.indexNowKey } = {}) {
  await checkKey(key);
  const host = new URL(site.url).host;
  let ok = true;
  for (let i = 0; i < urls.length; i += MAX) {
    const urlList = urls.slice(i, i + MAX);
    for (const endpoint of ENDPOINTS) {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host, key, keyLocation: `${site.url}/${key}.txt`, urlList }),
      });
      const text = (await res.text()).slice(0, 300);
      console.log(`${endpoint}: ${res.status} ${text}`);
      // 200 = nhận, 202 = nhận và đang kiểm khóa; 4xx là lỗi thật (403 khóa sai, 422 URL không thuộc host, 429 gửi quá dày)
      if (res.status !== 200 && res.status !== 202) ok = false;
    }
  }
  return ok;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, oldDist] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const send = process.argv.includes('--gui');
  if (!site.indexNowKey) { console.log('Chưa đặt site.indexNowKey: bỏ qua.'); process.exit(0); }
  let urls;
  if (mode === 'tat-ca') urls = sitemapUrls(DIST);
  else if (mode === 'so-sanh' && oldDist) urls = changedUrls(path.resolve(oldDist), DIST);
  else { console.error('Dùng: node scripts/indexnow.js tat-ca | so-sanh <dist-cũ> [--gui]'); process.exit(2); }
  console.log(`${urls.length} URL${urls.length ? ':' : ''}`);
  for (const u of urls.slice(0, 50)) console.log(`  ${u}`);
  if (urls.length > 50) console.log(`  … và ${urls.length - 50} URL nữa`);
  if (!urls.length || !send) process.exit(0);
  const ok = await submit(urls);
  process.exit(ok ? 0 : 1);
}
