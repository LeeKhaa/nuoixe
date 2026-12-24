// Trang bài viết: thanh tiến độ đọc, tô mục đang đọc trong mục lục, mục lục mở sẵn trên máy tính,
// trên điện thoại mục lục nằm trong bài ngay dưới phần mở đầu (cột phải bị ẩn ở mobile.css)
import { useEffect, useRef, useState } from 'react';

const useMedia = (q: string) => {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const m = matchMedia(q);
    setOn(m.matches);
    const f = (e: MediaQueryListEvent) => setOn(e.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return on;
};

export function useReading(ids: string[]) {
  const art = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null); // độ rộng đặt bằng JS (CSP không cho style viết trong thẻ)
  const [cur, setCur] = useState<string | null>(null);
  const wide = useMedia('(min-width: 1100px)');
  const narrow = useMedia('(max-width: 899px)');
  // Điện thoại: thanh "Đang đọc" hiện khi cuộn lên (muốn chuyển mục), ẩn khi cuộn xuống đọc tiếp
  const [up, setUp] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    let ticking = false, last = scrollY;
    const heads = ids.map((id) => document.getElementById(id)).filter((h): h is HTMLElement => !!h);
    const update = () => {
      ticking = false;
      if (!art.current) return;
      const r = art.current.getBoundingClientRect();
      const total = r.height - innerHeight;
      const pct = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
      if (bar.current) bar.current.style.width = `${(pct * 100).toFixed(1)}%`;
      const line = 120;
      let c = heads.length && heads[0].getBoundingClientRect().top <= line ? heads[0] : null;
      for (const h of heads) if (h.getBoundingClientRect().top <= line) c = h;
      if (innerHeight + scrollY >= document.body.scrollHeight - 4 && heads.length) c = heads[heads.length - 1];
      setCur(c?.id ?? null);
      const y = scrollY;
      if (Math.abs(y - last) > 8) { setUp(y < last && !!c); if (y > last) setMenu(false); last = y; }
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', update);
    update();
    return () => { removeEventListener('scroll', onScroll); removeEventListener('resize', update); };
  }, [ids]);

  return { art, bar, cur, wide, narrow, up, menu, setMenu };
}
