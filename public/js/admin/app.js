// Trang quản trị (bản cũ): khung, điều hướng (#/…), gọi API. Màn hình nằm ở overview.js, posts.js, editor.js.
import { overview } from './overview.js';
import { postList } from './posts.js';
import { editor } from './editor.js';
import { dataPage } from './solieu.js';
import { chatPage } from './troly.js';
import { seoPage } from './hieuqua.js';
import { planPage } from './kehoach.js';
import { usagePage } from './luotdung.js';
import { api, me, setGuard, hasGuard, tokenBanner, buildStatus } from './core.js';
export * from './core.js';

const main = document.getElementById('ad-main');
let current = location.hash;
async function route() {
  if (hasGuard() && !confirm('Bài đang sửa chưa lưu. Rời trang và bỏ thay đổi?')) { history.replaceState(null, '', current); return; }
  setGuard(null);
  current = location.hash;
  const [h, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const [a, b] = h.split('/');
  document.querySelectorAll('[data-nav]').forEach((n) => n.removeAttribute('aria-current'));
  const nav = (k) => document.querySelector(`[data-nav="${k}"]`)?.setAttribute('aria-current', 'page');
  main.innerHTML = '<p class="ad-loading">Đang tải…</p>';
  if (a === 'bai' && b) { nav('posts'); await editor(main, b === 'moi' ? null : decodeURIComponent(b)); }
  else if (a === 'bai') { nav('posts'); await postList(main, new URLSearchParams(qs || '')); }
  else if (a === 'so-lieu') { nav('data'); await dataPage(main, new URLSearchParams(qs || '')); }
  else if (a === 'tro-ly') { nav('chat'); await chatPage(main); }
  else if (a === 'hieu-qua') { nav('seo'); await seoPage(main, new URLSearchParams(qs || '')); }
  else if (a === 'ke-hoach') { nav('plan'); await planPage(main, new URLSearchParams(qs || '')); }
  else if (a === 'luot-dung') { nav('usage'); await usagePage(main, new URLSearchParams(qs || '')); }
  else { nav('overview'); await overview(main); }
  main.focus({ preventScroll: true });
}
window.addEventListener('hashchange', route);

const BUILD_POLL = 120e3;
function pollBuild() {
  if (document.visibilityState === 'visible') buildStatus().catch(() => {});
}
setInterval(pollBuild, BUILD_POLL);
document.addEventListener('visibilitychange', pollBuild);
pollBuild();
me().then((m) => { document.getElementById('ad-user').textContent = m.email; tokenBanner(m.token); }).catch(() => {});
route();
