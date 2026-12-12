// Trang quản trị: khung, điều hướng (#/…), gọi API. Màn hình nằm ở overview.js, posts.js, editor.js.
import { overview } from './overview.js';
import { postList } from './posts.js';
import { editor } from './editor.js';
import { dataPage } from './solieu.js';
import { chatPage } from './troly.js';
import { seoPage } from './hieuqua.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function api(path, { method = 'GET', body } = {}) {
  let r;
  try {
    r = await fetch(`/api/admin/${path}`, {
      method, credentials: 'same-origin',
      headers: body ? { 'content-type': 'application/json', 'x-admin': '1' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // Hết phiên Cloudflare Access: yêu cầu bị chuyển sang trang đăng nhập (khác tên miền) nên fetch lỗi
    throw Object.assign(new Error('Mất kết nối hoặc phiên đăng nhập đã hết. Tải lại trang để đăng nhập lại.'), { status: 0 });
  }
  const data = await r.json().catch(() => ({ error: `Máy chủ trả lỗi ${r.status}.` }));
  if (!r.ok) throw Object.assign(new Error(data.error || `Lỗi ${r.status}`), { status: r.status, data });
  return data;
}

let metaP;
export const meta = () => (metaP ||= fetch('/admin/meta.json').then((r) => r.json()));

// Thời gian: "11/12 09:30" và "5 phút trước"
export function when(iso) {
  if (!iso) return '';
  const d = new Date(/T\d\d:\d\d$/.test(iso) ? `${iso}:00+07:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n) => String(n).padStart(2, '0');
  const vn = new Date(d.getTime() + 7 * 3600e3);
  return `${p(vn.getUTCDate())}/${p(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()} ${p(vn.getUTCHours())}:${p(vn.getUTCMinutes())}`;
}
export function ago(iso) {
  const t = Date.parse(iso);
  if (!t) return '';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'vừa xong';
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)} ngày trước`;
  return when(iso).slice(0, 10);
}

let toastTimer;
export function toast(msg, kind = 'info') {
  const el = document.getElementById('ad-toast');
  el.className = `ad-toast is-on ad-toast--${kind}`;
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'ad-toast'; }, kind === 'danger' ? 8000 : 4000);
}

export function errorBox(e) {
  return `<div class="alert alert--danger" role="alert"><p><b>Không tải được.</b> ${esc(e.message)}</p></div>`;
}

// Nút “Làm mới”: hiện đang tải, chạy lại màn hình, báo giờ đã làm mới
export function onReload(main, run) {
  const b = main.querySelector('[data-reload]');
  if (!b) return;
  b.addEventListener('click', async () => {
    b.disabled = true; b.setAttribute('aria-busy', 'true'); b.textContent = 'Đang tải…';
    await run();
    const d = new Date(Date.now() + 7 * 3600e3);
    toast(`Đã làm mới lúc ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}.`, 'success');
  });
}

// Hộp thoại tạm: thêm vào trang, đóng là gỡ. Nút [data-close] đóng hộp.
export function openDialog(html, { wide = false } = {}) {
  const d = document.createElement('dialog');
  d.className = `ad-dlg${wide ? ' ad-dlg--mid' : ''}`;
  d.innerHTML = html;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) d.close(); });
  d.showModal();
  return d;
}
// Số tiền: "18.730" → 18730; gõ sai thì NaN
export const parseMoney = (s) => { const t = String(s).replace(/[.\s,đ]/g, ''); return /^\d+$/.test(t) ? Number(t) : NaN; };
export const money = (n) => (Number.isFinite(Number(n)) ? Number(n).toLocaleString('vi-VN') : '');

// Chặn rời trang khi còn thay đổi chưa lưu
let guard = null;
export const setGuard = (fn) => { guard = fn; };
window.addEventListener('beforeunload', (ev) => { if (guard?.()) { ev.preventDefault(); ev.returnValue = ''; } });

const main = document.getElementById('ad-main');
let current = location.hash;
async function route() {
  if (guard?.() && !confirm('Bài đang sửa chưa lưu. Rời trang và bỏ thay đổi?')) { history.replaceState(null, '', current); return; }
  guard = null;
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
  else { nav('overview'); await overview(main); }
  main.focus({ preventScroll: true });
}
window.addEventListener('hashchange', route);

// Người đang đăng nhập + tình trạng token GitHub (gọi một lần mỗi lần mở trang)
let meP;
export const me = () => (meP ||= api('me'));
const DAY = 86400e3;
export const TOKEN_WARN_DAYS = 14;
// Còn bao nhiêu ngày: null = token không đặt hạn
export const tokenDays = (t, now = Date.now()) => (t?.expires ? Math.floor((Date.parse(t.expires) - now) / DAY) : null);
function tokenBanner(t) {
  const el = document.getElementById('ad-banner');
  if (!t) return;
  const days = tokenDays(t);
  let msg = '';
  if (!t.ok && (t.status === 401 || t.status === 403)) msg = '<b>Token GitHub không dùng được</b> (hết hạn hoặc thiếu quyền). Chưa lưu bài, sửa số liệu hay chạy việc được.';
  else if (days !== null && days < 0) msg = `<b>Token GitHub đã hết hạn</b> ngày ${esc(when(t.expires).slice(0, 10))}. Chưa lưu bài, sửa số liệu hay chạy việc được.`;
  else if (days !== null && days < TOKEN_WARN_DAYS) msg = `<b>Token GitHub hết hạn ${days === 0 ? 'hôm nay' : `sau ${days} ngày`}</b> (${esc(when(t.expires).slice(0, 10))}). Hết hạn là không lưu bài, sửa số liệu hay chạy việc được nữa.`;
  if (!msg) return;
  el.innerHTML = `<p>${msg}</p><p class="ad-banner__how">Cách thay: GitHub → Settings → Developer settings → Fine-grained tokens → tạo token mới (chỉ repo nuoixe; Contents và Actions: Read and write) → Cloudflare → Worker nuoixe → Settings → Variables and Secrets → sửa <code>GH_TOKEN</code>. <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">Mở trang token ↗</a></p>`;
  el.hidden = false;
}
me().then((m) => { document.getElementById('ad-user').textContent = m.email; tokenBanner(m.token); }).catch(() => {});
route();
