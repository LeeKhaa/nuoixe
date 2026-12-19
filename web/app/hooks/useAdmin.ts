// Trang quản trị: điều hướng theo #/…, gắn màn hình, hỏi trạng thái bản dựng 2 phút một lần.
// Màn hình vẫn là mô-đun trình duyệt ở public/js/admin (tải lúc chạy, không gộp vào bản React),
// dùng chung core.js với khung này nên dải cảnh báo, hộp thông báo, chặn rời trang hoạt động như cũ.
import { useEffect, useRef, useState } from 'react';

type Screen = (main: HTMLElement, arg?: unknown) => Promise<void>;
type Core = {
  api: (p: string) => Promise<{ email: string; token: unknown }>;
  me: () => Promise<{ email: string; token: unknown }>;
  setGuard: (fn: null) => void; hasGuard: () => boolean;
  tokenBanner: (t: unknown) => void; buildStatus: () => Promise<unknown>;
};
// Tải lúc chạy từ /js/admin (vite không đụng tới). Bản build gắn ?v=<băm> vào import giữa các mô-đun đó,
// nên phải dùng đúng ?v ấy (lấy từ link admin.css), không thì core.js chạy 2 bản, mỗi bản một trạng thái.
const ver = () => document.querySelector<HTMLLinkElement>('link[href^="/css/admin.css"]')?.href.split('?')[1];
const load = <T,>(f: string) => { const v = ver(); return import(/* @vite-ignore */ `/js/admin/${f}${v ? `?${v}` : ''}`) as Promise<T>; };

// #/bai/abc?loc=nhap → màn hình nào, menu nào sáng
export function parseHash(hash: string) {
  const [h, qs] = hash.replace(/^#\/?/, '').split('?');
  const [a, b] = h.split('/');
  const q = new URLSearchParams(qs || '');
  if (a === 'bai' && b) return { nav: 'posts', file: 'editor.js', fn: 'editor', arg: b === 'moi' ? null : decodeURIComponent(b) };
  if (a === 'bai') return { nav: 'posts', file: 'posts.js', fn: 'postList', arg: q };
  if (a === 'so-lieu') return { nav: 'data', file: 'solieu.js', fn: 'dataPage', arg: q };
  if (a === 'tro-ly') return { nav: 'chat', file: 'troly.js', fn: 'chatPage', arg: undefined };
  if (a === 'hieu-qua') return { nav: 'seo', file: 'hieuqua.js', fn: 'seoPage', arg: q };
  if (a === 'ke-hoach') return { nav: 'plan', file: 'kehoach.js', fn: 'planPage', arg: q };
  if (a === 'luot-dung') return { nav: 'usage', file: 'luotdung.js', fn: 'usagePage', arg: q };
  return { nav: 'overview', file: 'overview.js', fn: 'overview', arg: undefined };
}

const BUILD_POLL = 120e3;

export function useAdmin() {
  const main = useRef<HTMLElement>(null);
  const [nav, setNav] = useState('overview');
  const [email, setEmail] = useState('');

  useEffect(() => {
    let core: Core | undefined;
    let current = location.hash;
    let alive = true;
    const route = async () => {
      if (!core || !main.current) return;
      if (core.hasGuard() && !confirm('Bài đang sửa chưa lưu. Rời trang và bỏ thay đổi?')) { history.replaceState(null, '', current); return; }
      core.setGuard(null);
      current = location.hash;
      const r = parseHash(location.hash);
      setNav(r.nav);
      main.current.innerHTML = '<p class="ad-loading">Đang tải…</p>';
      const mod = await load<Record<string, Screen>>(r.file);
      if (!alive || current !== location.hash) return;
      await mod[r.fn](main.current, r.arg);
      main.current.focus({ preventScroll: true });
    };
    const poll = () => { if (document.visibilityState === 'visible') core?.buildStatus().catch(() => {}); };
    const t = setInterval(poll, BUILD_POLL);
    load<Core>('core.js').then((c) => {
      core = c;
      poll();
      c.me().then((m) => { setEmail(m.email); c.tokenBanner(m.token); }).catch(() => {});
      route();
    });
    window.addEventListener('hashchange', route);
    document.addEventListener('visibilitychange', poll);
    return () => { alive = false; clearInterval(t); window.removeEventListener('hashchange', route); document.removeEventListener('visibilitychange', poll); };
  }, []);

  return { main, nav, email };
}
