// Menu ☰ trên điện thoại: mở tấm phủ toàn màn hình. Khi mở: khóa cuộn (chỉ trên <html>, đặt trên body làm mất nút ✕
// trên iPhone), phần còn lại của trang không bấm/tab tới được (inert), Tab đi vòng trong menu; Esc, chọn 1 mục,
// quay lại bằng nút Back hoặc xoay ra màn rộng thì đóng.
import { useCallback, useEffect, useRef, useState } from 'react';

export function useMobileMenu() {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('nav-open', open);
    const behind = [document.getElementById('noi-dung'), document.querySelector('.site-footer'), document.querySelector('.skip-link')];
    behind.forEach((el) => { if (el instanceof HTMLElement) el.inert = open; });
    if (open && nav.current) nav.current.scrollTop = 0;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); return; }
      if (e.key !== 'Tab' || !nav.current || !btn.current) return;
      const items = [btn.current, ...Array.from(nav.current.querySelectorAll<HTMLElement>('a, button')).filter((el) => el.offsetParent !== null)];
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    const close = () => setOpen(false);
    const wide = matchMedia('(min-width: 900px)');
    const onWide = (e: MediaQueryListEvent) => { if (e.matches) close(); };
    addEventListener('pageshow', close);
    wide.addEventListener('change', onWide);
    return () => { removeEventListener('pageshow', close); wide.removeEventListener('change', onWide); };
  }, []);

  const toggle = useCallback(() => setOpen((o) => !o), []);
  const onNavClick = useCallback((e: React.MouseEvent) => { if ((e.target as Element).closest('a')) setOpen(false); }, []);
  return { open, toggle, onNavClick, btn, nav };
}
