// Phần dùng chung cho mọi controller: thẻ meta, menu, ngày cập nhật dữ liệu.
import { site } from '../config.js';
import * as xe from '../models/xe.model.js';

// 2026-12-05 → 05/12/2026
export const formatDate = (iso) => iso.split('-').reverse().join('/');

// Mục menu: chỉ trang đã có.
export const NAV = [
  { label: 'Xe máy', href: '/xe' },
  { label: 'Chi phí nuôi xe', href: '/chi-phi-nuoi-xe' },
  { label: 'Trả góp', href: '/tra-gop-xe-may' },
  { label: 'So sánh', href: '/so-sanh-xe' },
  { label: 'Blog', href: '/blog' },
];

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
    pageTitle: title ? `${title} – ${site.name}` : `${site.name} – ${site.tagline}`,
    description: description || site.tagline,
    canonical: site.url + path,
    path,
    nav: NAV.map((n) => ({ ...n, current: n.href === current })),
    dataUpdated: formatDate(xe.updated()),
  };
}
