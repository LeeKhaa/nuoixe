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
];

export function meta({ title, description, path, current }) {
  return {
    site,
    pageTitle: title ? `${title} – ${site.name}` : `${site.name} – ${site.tagline}`,
    description: description || site.tagline,
    canonical: site.url + path,
    path,
    nav: NAV.map((n) => ({ ...n, current: n.href === current })),
    dataUpdated: formatDate(xe.updated()),
  };
}
