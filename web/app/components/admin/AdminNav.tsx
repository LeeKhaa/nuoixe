// Menu bên trái trang quản trị. key khớp với màn hình đang mở (useAdmin → parseHash).
import { useEffect, useState, type ReactNode } from 'react';

const I = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
export const NAV: { key: string; href: string; label: string; icon: ReactNode }[] = [
  { key: 'overview', href: '#/', label: 'Tổng quan', icon: <I d="M4 13h6V4H4zM14 20h6V11h-6zM4 20h6v-4H4zM14 4v4h6V4z" /> },
  { key: 'posts', href: '#/bai', label: 'Bài viết', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z" /><path d="M9 12h7M9 16h7M9 8h3" /></svg> },
  { key: 'seo', href: '#/hieu-qua', label: 'Hiệu quả', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg> },
  { key: 'usage', href: '#/luot-dung', label: 'Lượt dùng', icon: <I d="M3 12h4l3 8 4-16 3 8h4" /> },
  { key: 'plan', href: '#/ke-hoach', label: 'Kế hoạch bài', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /></svg> },
  { key: 'data', href: '#/so-lieu', label: 'Số liệu', icon: <I d="M4 20V10M10 20V4M16 20v-7M22 20H2" /> },
  { key: 'content', href: '#/noi-dung', label: 'Nội dung', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16M4 10h16M4 15h10M4 20h7" /></svg> },
  { key: 'audit', href: '#/kiem-bai', label: 'Kiểm bài cũ', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v6" /><path d="M6 3v18h6" /><circle cx="17" cy="17" r="3" /><path d="M20 20l2 2" /></svg> },
  { key: 'log', href: '#/nhat-ky', label: 'Nhật ký', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg> },
  { key: 'chat', href: '#/tro-ly', label: 'Trợ lý', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 10h8M8 13h5" /></svg> },
  { key: 'guide', href: '#/so-tay', label: 'Sổ tay vận hành', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z" /><path d="M20 4h-4a2 2 0 0 0-2 2" /><path d="M20 4v14h-6" /></svg> },
];

export function AdminNav({ siteName, current, email }: { siteName: string; current: string; email: string }) {
  // Điện thoại: menu gập sau nút ☰, chọn mục xong thì tự đóng
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener('hashchange', close);
    return () => window.removeEventListener('hashchange', close);
  }, []);
  return (
    <aside className={`ad-side${open ? ' is-open' : ''}`} aria-label="Menu quản trị">
      <a className="ad-brand" href="#/">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 12l4-4M7 15h10" /></svg>
        <span><b>{siteName}</b><small>{NAV.find((n) => n.key === current)?.label || 'Quản trị'}</small></span>
      </a>
      <button type="button" className="ad-menu" aria-expanded={open} aria-controls="ad-nav" aria-label={open ? 'Đóng menu' : 'Mở menu'} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} /></svg></button>
      <nav className="ad-nav" id="ad-nav">
        {NAV.map((n) => <a key={n.key} href={n.href} onClick={() => setOpen(false)} data-nav={n.key} aria-current={n.key === current ? 'page' : undefined}>{n.icon}{n.label}</a>)}
      </nav>
      <div className="ad-side__foot">
        <a href="/" target="_blank" rel="noopener">Xem web ↗</a>
        <span className="ad-user" id="ad-user">{email}</span>
        <a href="/cdn-cgi/access/logout">Đăng xuất</a>
      </div>
    </aside>
  );
}
