// Phần dùng chung cho mọi controller: thẻ meta, menu, ngày cập nhật dữ liệu.
import { site } from '../config.js';
import * as xe from '../models/xe.model.js';

// 2026-12-05 → 05/12/2026
export const formatDate = (iso) => iso.split('-').reverse().join('/');

// Mục menu: chỉ trang đã có. tool: đã có ô ở khu Công cụ trang chủ → trên máy tính
// menu mọi trang giống trang chủ (ẩn các mục này); menu thả xuống của máy tính bảng vẫn có.
export const NAV = [
  { label: 'Xe máy', href: '/xe', tool: true },
  { label: 'Chi phí nuôi xe', href: '/chi-phi-nuoi-xe', tool: true },
  { label: 'Trả góp', href: '/tra-gop-xe-may', tool: true },
  { label: 'So sánh', href: '/so-sanh-xe', tool: true },
  { label: 'Thi bằng lái', href: '/thi-bang-lai-xe-may' },
  { label: 'Mức phạt', href: '/muc-phat-xe-may' },
  { label: 'Blog', href: '/blog' },
];

// Thanh tab dưới đáy (chỉ hiện trên điện thoại).
const ic = (d) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const TABS = [
  { label: 'Trang chủ', href: '/', icon: ic('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>') },
  { label: 'Chi phí', href: '/chi-phi-nuoi-xe', icon: ic('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>') },
  { label: 'Trả góp', href: '/tra-gop-xe-may', icon: ic('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>') },
  { label: 'Xe máy', href: '/xe', icon: ic('<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-3-7h4M6 17l4-7"/>') },
  { label: 'Blog', href: '/blog', icon: ic('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>') },
];

// Google cắt tiêu đề quá ~65 ký tự: chỉ thêm " – tên site" khi còn chỗ (tên site Google đã hiện riêng nhờ dữ liệu WebSite)
export const TITLE_MAX = 65;
export function pageTitle(title) {
  if (!title) return `${site.name} – ${site.tagline}`;
  const full = `${title} – ${site.name}`;
  return full.length <= TITLE_MAX ? full : title;
}

// crumbs: [{ name, path }] từ cấp trên xuống trang hiện tại (không gồm Trang chủ).
// ld: dữ liệu có cấu trúc riêng của trang (Product, FAQPage…). BreadcrumbList tự thêm từ crumbs.
export function meta({ title, description, path, current, crumbs = [], ld = [] }) {
  const trail = [{ name: 'Trang chủ', path: '/' }, ...crumbs];
  const all = [...ld];
  if (crumbs.length) {
    all.push({
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: trail.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: site.url + (c.path === '/' ? '/' : c.path) })),
    });
  }
  return {
    breadcrumb: crumbs.length ? trail.map((c, i) => ({ ...c, current: i === trail.length - 1 })) : null,
    jsonLd: all.length ? JSON.stringify(all.length === 1 ? all[0] : all).replace(/</g, '\\u003c') : null,
    site,
    pageTitle: pageTitle(title),
    description: description || site.tagline,
    canonical: site.url + path,
    path,
    nav: NAV.map((n) => ({ ...n, current: n.href === current })),
    tabs: TABS.map((t) => ({ ...t, current: t.href === (path === '/' ? '/' : current) })),
    dataUpdated: formatDate(xe.updated()),
  };
}
