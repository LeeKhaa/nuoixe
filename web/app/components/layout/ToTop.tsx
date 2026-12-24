// Nút "Lên đầu trang" (điện thoại): chỉ hiện ở trang dài hơn 3 màn, khi đã cuộn qua 2 màn và đang cuộn lên.
import { useEffect, useState } from 'react';

export function ToTop() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let last = scrollY, tick = false;
    const check = () => {
      tick = false;
      const y = scrollY, h = innerHeight, long = document.documentElement.scrollHeight > h * 3;
      if (!long || y < h * 2) setOn(false);
      else if (Math.abs(y - last) > 6) setOn(y < last);
      last = y;
    };
    const onScroll = () => { if (!tick) { tick = true; requestAnimationFrame(check); } };
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);
  return (
    <button type="button" className={`to-top${on ? ' is-on' : ''}`} aria-label="Lên đầu trang" tabIndex={on ? 0 : -1}
      onClick={() => { scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); setOn(false); }}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
    </button>
  );
}
