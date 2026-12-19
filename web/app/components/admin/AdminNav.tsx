// Menu bên trái trang quản trị. key khớp với màn hình đang mở (useAdminRoute).
import type { ReactNode } from 'react';

const I = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
export const NAV: { key: string; href: string; label: string; icon: ReactNode }[] = [
  { key: 'overview', href: '#/', label: 'Tổng quan', icon: <I d="M4 13h6V4H4zM14 20h6V11h-6zM4 20h6v-4H4zM14 4v4h6V4z" /> },
  { key: 'posts', href: '#/bai', label: 'Bài viết', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z" /><path d="M9 12h7M9 16h7M9 8h3" /></svg> },
  { key: 'seo', href: '#/hieu-qua', label: 'Hiệu quả', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg> },
  { key: 'usage', href: '#/luot-dung', label: 'Lượt dùng', icon: <I d="M3 12h4l3 8 4-16 3 8h4" /> },
  { key: 'plan', href: '#/ke-hoach', label: 'Kế hoạch bài', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /></svg> },
  { key: 'data', href: '#/so-lieu', label: 'Số liệu', icon: <I d="M4 20V10M10 20V4M16 20v-7M22 20H2" /> },
  { key: 'chat', href: '#/tro-ly', label: 'Trợ lý', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 10h8M8 13h5" /></svg> },
];

export function AdminNav({ siteName, current, email }: { siteName: string; current: string; email: string }) {
  return (
    <aside className="ad-side" aria-label="Menu quản trị">
      <a className="ad-brand" href="#/">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 12l4-4M7 15h10" /></svg>
        <span><b>{siteName}</b><small>Quản trị</small></span>
      </a>
      <nav className="ad-nav">
        {NAV.map((n) => <a key={n.key} href={n.href} data-nav={n.key} aria-current={n.key === current ? 'page' : undefined}>{n.icon}{n.label}</a>)}
      </nav>
      <div className="ad-side__foot">
        <a href="/" target="_blank" rel="noopener">Xem web ↗</a>
        <span className="ad-user" id="ad-user">{email}</span>
        <a href="/cdn-cgi/access/logout">Đăng xuất</a>
      </div>
    </aside>
  );
}
