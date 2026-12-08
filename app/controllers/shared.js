// Phần dùng chung cho mọi controller: thẻ meta, menu, ngày cập nhật dữ liệu.
import { site } from '../config.js';
import fs from 'node:fs';
import * as xe from '../models/xe.model.js';

// 2026-12-05 → 05/12/2026
export const formatDate = (iso) => iso.split('-').reverse().join('/');

// Menu chính: "Công cụ" (thả xuống trên máy tính, danh sách trong menu ☰ điện thoại) + các mục riêng.
// Cùng danh sách dùng cho chân trang.
export const MENU = [
  { title: 'Tính toán', links: [
    { label: 'Chi phí nuôi xe', href: '/chi-phi-nuoi-xe' },
    { label: 'Trả góp xe máy', href: '/tra-gop-xe-may' },
    { label: 'So sánh 2 xe', href: '/so-sanh-xe' },
    { label: 'Giá lăn bánh', href: '/gia-lan-banh' },
    { label: 'Tìm xe hợp với bạn', href: '/tim-xe' },
    { label: 'Xe điện hay xe xăng', href: '/xe-dien-hay-xe-xang' },
    { label: 'Phí sang tên xe cũ', href: '/phi-sang-ten-xe' },
  ] },
  { title: 'Tra cứu', links: [
    { label: 'Giá và ăn xăng các xe', href: '/xe' },
    { label: 'Giá xăng hôm nay', href: '/gia-xang' },
    { label: 'Kiểm định khí thải', href: '/kiem-dinh-khi-thai' },
  ],
  // Chỉ ở chân trang (trên menu đã có mục riêng)
  more: [
    { label: 'Thi bằng lái xe máy', href: '/thi-bang-lai-xe-may' },
    { label: 'Thi bằng lái ô tô', href: '/thi-bang-lai-o-to' },
    { label: 'Lệ phí thi bằng lái', href: '/le-phi-thi-bang-lai' },
    { label: 'Mức phạt xe máy', href: '/muc-phat-xe-may' },
  ] },
];
export const NAV = [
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
  { label: 'Thi bằng', href: '/thi-bang-lai-xe-may', icon: ic('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M14 10h4M14 13h3"/>') },
];

// Ảnh chia sẻ link (og:image) của từng trang, tạo bằng npm run og vào public/img/og/.
// Trang xe và giá lăn bánh của xe dùng ảnh xe; trang con (câu hỏi, bài blog) dùng ảnh mục cha; chưa có ảnh → ảnh trang chủ.
const OG_DIR = new URL('../../public/img/og/', import.meta.url);
const ogHas = (name) => fs.existsSync(new URL(`${name}.jpg`, OG_DIR));
export function ogImage(path) {
  const [a, b] = path.split('/').filter(Boolean);
  const name = [(a === 'xe' || a === 'gia-lan-banh') && b && `xe-${b}`, a].find((n) => n && ogHas(n)) || 'trang-chu';
  return `${site.url}/img/og/${name}.jpg`;
}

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
    ogImage: ogImage(path),
    path,
    nav: NAV.map((n) => ({ ...n, current: n.href === current })),
    menu: MENU.map((g) => ({ ...g, links: g.links.map((l) => ({ ...l, current: l.href === current })) })),
    menuCurrent: MENU.some((g) => g.links.some((l) => l.href === current)),
    tabs: TABS.map((t) => ({ ...t, current: t.href === (path === '/' ? '/' : current) })),
    dataUpdated: formatDate(xe.updated()),
  };
}
