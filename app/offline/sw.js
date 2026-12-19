// Service worker cho phần thi bằng lái (phạm vi /thi-bang-lai…): thi thử, ôn tập vẫn chạy khi mất mạng.
// Bản build thay __VERSION__ và __PRECACHE__ (scripts/build.js → writeServiceWorker). Không đụng tới trang khác của web.
const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const PAGES = `thi-trang-${VERSION}`;
const IMG = 'thi-anh-v1'; // hình câu hỏi: địa chỉ không đổi giữa các bản build, giữ lại khi nâng bản
const TIMEOUT = 4000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('thi-trang-') && k !== PAGES).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Trang: lấy bản mới trên mạng trước (chờ tối đa 4 giây), mất mạng thì dùng bản đã lưu
async function page(req) {
  const cache = await caches.open(PAGES);
  const url = new URL(req.url);
  const key = url.pathname.replace(/\/$/, '') || '/';
  try {
    const res = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('chậm')), TIMEOUT))]);
    if (res.ok && res.type === 'basic' && !res.redirected) cache.put(key, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(key);
    if (hit) return hit;
    throw err;
  }
}

// CSS, JS, font (địa chỉ có ?v=mã build), hình câu hỏi: dùng bản đã lưu, chưa có thì tải rồi lưu
async function asset(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') { if (url.pathname.startsWith('/thi-bang-lai')) e.respondWith(page(req)); return; }
  if (url.pathname.startsWith('/img/thi-bang-lai/')) { e.respondWith(asset(req, IMG)); return; }
  if (/^\/(css|js|fonts|assets)\//.test(url.pathname) || url.pathname === '/favicon.svg') e.respondWith(asset(req, PAGES));
});
