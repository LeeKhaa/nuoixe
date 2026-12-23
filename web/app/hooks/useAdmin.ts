// Trang quản trị: điều hướng theo #/…, hỏi trạng thái bản dựng 2 phút một lần, người đang đăng nhập.
import { useEffect, useState } from 'react';
import { hasGuard, me, setGuard } from '../admin/lib';
import { buildStatus, tokenBanner } from '../admin/status';

// #/bai/abc?loc=nhap → màn hình nào, menu nào sáng
export type Route = { nav: string; screen: string; arg?: string | null; q: URLSearchParams };
export function parseHash(hash: string): Route {
  const [h, qs] = hash.replace(/^#\/?/, '').split('?');
  const [a, b] = h.split('/');
  const q = new URLSearchParams(qs || '');
  if (a === 'bai' && b) return { nav: 'posts', screen: 'editor', arg: b === 'moi' ? null : decodeURIComponent(b), q };
  if (a === 'viec') return { nav: q.get('tu') || 'overview', screen: 'runs', arg: b || null, q };
  if (a === 'duyet' && b) return { nav: 'plan', screen: 'review', arg: b, q };
  const map: Record<string, [string, string]> = {
    bai: ['posts', 'posts'], 'so-lieu': ['data', 'data'], 'tro-ly': ['chat', 'chat'], 'hieu-qua': ['seo', 'seo'], 'ke-hoach': ['plan', 'plan'],
    'luot-dung': ['usage', 'usage'], 'kiem-bai': ['audit', 'audit'], 'nhat-ky': ['log', 'log'], 'so-tay': ['guide', 'guide'], 'noi-dung': ['content', 'content'],
  };
  const [nav, screen] = map[a] || ['overview', 'overview'];
  return { nav, screen, q };
}

const BUILD_POLL = 120e3;

export function useAdmin() {
  const [route, setRoute] = useState<Route | null>(null);
  const [email, setEmail] = useState('');

  useEffect(() => {
    let current = location.hash;
    const go = () => {
      if (hasGuard() && !confirm('Bài đang sửa chưa lưu. Rời trang và bỏ thay đổi?')) { history.replaceState(null, '', current); return; }
      setGuard(null);
      current = location.hash;
      setRoute(parseHash(location.hash));
      document.getElementById('ad-main')?.focus({ preventScroll: true });
    };
    const poll = () => { if (document.visibilityState === 'visible') buildStatus().catch(() => {}); };
    const t = setInterval(poll, BUILD_POLL);
    poll();
    me().then((m) => { setEmail(m.email); tokenBanner(m.token); }).catch(() => {});
    go();
    window.addEventListener('hashchange', go);
    document.addEventListener('visibilitychange', poll);
    return () => { clearInterval(t); window.removeEventListener('hashchange', go); document.removeEventListener('visibilitychange', poll); };
  }, []);

  return { route, email };
}
