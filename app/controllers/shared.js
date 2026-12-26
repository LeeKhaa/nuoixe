// Phần dùng chung cho mọi controller: thẻ meta, menu, ngày cập nhật dữ liệu.
import { site } from '../config.js';
import fs from 'node:fs';
import * as xe from '../models/xe.model.js';
import * as blog from '../models/blog.model.js';
import * as cum from '../models/cum.model.js';

// 2026-12-05 → 05/12/2026
export const formatDate = (iso) => iso.split('-').reverse().join('/');

// Cắt chữ dài ở ranh giới từ, thêm dấu …
export const clip = (t, n = 160) => ([...t].length <= n ? t : `${[...t].slice(0, n - 1).join('').replace(/\s+\S*$/, '')}…`);

// Mô tả trang (meta description) dài 120–160 ký tự: câu chính quá ngắn thì nối thêm lần lượt các câu phụ
// (đều là thông tin có thật trên trang) miễn không quá max; câu chính quá dài thì cắt.
export function fitDesc(main, extras = [], min = 120, max = 160) {
  const len = (t) => [...t].length;
  let t = main;
  for (const e of extras) {
    if (len(t) >= min) break;
    if (e && len(`${t} ${e}`) <= max) t = `${t} ${e}`;
  }
  return clip(t, max);
}

// Menu chính: "Công cụ" (thả xuống trên máy tính, danh sách trong menu ☰ điện thoại) + các mục riêng.
// Cùng danh sách dùng cho chân trang.
export const MENU = [
  { title: 'Tính toán', links: [
    { label: 'Chi phí nuôi xe', href: '/chi-phi-nuoi-xe' },
    { label: 'Trả góp xe máy', href: '/tra-gop-xe-may' },
    { label: 'Giá lăn bánh', href: '/gia-lan-banh' },
    { label: 'Chọn xe', href: '/tim-xe' },
    { label: 'Xe điện hay xe xăng', href: '/xe-dien-hay-xe-xang' },
    { label: 'Phí sang tên xe cũ', href: '/phi-sang-ten-xe' },
  ] },
  { title: 'Ô tô', links: [
    { label: 'Bảng giá ô tô', href: '/o-to' },
    { label: 'Chọn ô tô', href: '/tim-o-to' },
    { label: 'Giá lăn bánh ô tô', href: '/gia-lan-banh-o-to' },
    { label: 'Trả góp ô tô', href: '/tra-gop-o-to' },
    { label: 'Chi phí nuôi ô tô', href: '/chi-phi-nuoi-o-to' },
    { label: 'So sánh 2 ô tô', href: '/so-sanh-o-to' },
  ] },
  { title: 'Tra cứu', links: [
    { label: 'Danh sách xe', href: '/xe' },
    { label: 'Giá xăng, dầu hôm nay', href: '/gia-xang' },
    { label: 'Kiểm định khí thải', href: '/kiem-dinh-khi-thai' },
  ],
  // Chỉ ở chân trang (trên menu đã có mục riêng)
  more: [
    { label: 'Thi bằng lái xe máy', href: '/thi-bang-lai-xe-may' },
    { label: 'Thi bằng lái mô tô B1', href: '/thi-bang-lai-mo-to-b1' },
    { label: 'Thi bằng lái ô tô', href: '/thi-bang-lai-o-to' },
    { label: 'Lệ phí thi bằng lái', href: '/le-phi-thi-bang-lai' },
    { label: 'Mức phạt xe máy', href: '/muc-phat-xe-may' },
    { label: 'Mức phạt ô tô', href: '/muc-phat-o-to' },
  ] },
];
export const NAV = [
  { label: 'Thi bằng lái', href: '/thi-bang-lai' },
  { label: 'Mức phạt', href: '/muc-phat-xe-may' },
  { label: 'Blog', href: '/blog' },
];



// Ảnh chia sẻ link (og:image) của từng trang, tạo bằng npm run og vào public/img/og/.
// Trang xe máy và giá lăn bánh của xe dùng ảnh xe; trang con (câu hỏi, bài blog) dùng ảnh mục cha; chưa có ảnh → ảnh trang chủ.
const OG_DIR = new URL('../../public/img/og/', import.meta.url);
const ogHas = (name) => fs.existsSync(new URL(`${name}.jpg`, OG_DIR));
export function ogImage(path) {
  const [a, b] = path.split('/').filter(Boolean);
  const name = [(a === 'xe' || a === 'gia-lan-banh') && b && `xe-${b}`, a].find((n) => n && ogHas(n)) || 'trang-chu';
  return `${site.url}/img/og/${name}.jpg`;
}

// Google cắt tiêu đề quá ~65 ký tự: chỉ thêm " – tên site" khi còn chỗ (tên site Google đã hiện riêng nhờ dữ liệu WebSite)
export const TITLE_MAX = 60; // Google cắt title dài hơn ~60 ký tự: quá thì bỏ đuôi tên web
export function pageTitle(title) {
  if (!title) return `${site.name} – Chi phí nuôi xe máy, trả góp, so sánh xe`; // trang chủ, ≤ 60 ký tự
  const full = `${title} – ${site.name}`;
  return full.length <= TITLE_MAX ? full : title;
}

// Dữ liệu có cấu trúc Organization dùng chung (trang chủ, bài blog). sameAs = các trang chính thức của site trên mạng xã hội.
// full: thêm mô tả, năm bắt đầu, chủ đề, đầu mối liên hệ (trang chủ, Giới thiệu); bài blog dùng bản gọn vì lặp 2 lần mỗi bài.
export const ORG_ID = `${site.url}/#organization`;
export function organizationLd({ full = false } = {}) {
  const sameAs = [site.facebookUrl].filter(Boolean);
  return {
    '@type': 'Organization', '@id': ORG_ID, name: site.name, alternateName: site.alternateName, url: `${site.url}/`,
    logo: { '@type': 'ImageObject', url: `${site.url}/img/app/icon-512.png`, width: 512, height: 512 },
    ...(site.contactEmail ? { email: site.contactEmail } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(full ? {
      description: `${site.name} (${new URL(site.url).hostname}) là ${site.about}.`,
      foundingDate: site.founded,
      areaServed: { '@type': 'Country', name: 'Việt Nam' },
      knowsAbout: ['Chi phí nuôi xe máy', 'Trả góp xe máy', 'Giá lăn bánh xe', 'Giá xăng', 'Mức phạt giao thông', 'Thi bằng lái xe'],
      ...(site.contactEmail ? { contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: site.contactEmail, url: `${site.url}/lien-he`, availableLanguage: 'vi' } } : {}),
    } : {}),
  };
}

// WebSite: tên web Google hiện trên kết quả tìm kiếm (name + alternateName), chỉ đặt ở trang chủ
export const websiteLd = () => ({
  '@type': 'WebSite', '@id': `${site.url}/#website`, name: site.name, alternateName: site.alternateName, url: `${site.url}/`,
  description: `${site.name} là ${site.about}.`, publisher: { '@id': ORG_ID }, inLanguage: 'vi',
});

// crumbs: [{ name, path }] từ cấp trên xuống trang hiện tại (không gồm Trang chủ).
// ld: dữ liệu có cấu trúc riêng của trang (Product, FAQPage…). BreadcrumbList tự thêm từ crumbs.
// Trang công cụ thuộc một cụm chủ đề (tools của content/cum/*.md): đường dẫn tự thêm cấp cụm,
// vd. Trang chủ › Chọn xe máy › Xe máy › Honda Vision.
// css: tệp CSS riêng của nhóm trang (vd. /css/oto.css), chỉ trang đó tải.
export function meta({ title, description, path, current, crumbs = [], ld = [], canonical, css }) {
  const hub = crumbs.length ? cum.ofTool(crumbs[0].path) : null;
  if (hub) crumbs = [{ name: hub.short, path: hub.path }, ...crumbs];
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
    canonical: site.url + (canonical || path), // canonical khác path: trang trùng nội dung trỏ về bản gốc
    ogImage: ogImage(path),
    path,
    ...(css ? { css } : {}),
    nav: NAV.map((n) => ({ ...n, current: n.href === current })),
    menu: MENU.map((g) => ({ ...g, links: g.links.map((l) => ({ ...l, current: l.href === current })) })),
    menuCurrent: MENU.some((g) => g.links.some((l) => l.href === current)),
    // Trang công cụ có bài blog dẫn tới: hiện "Bài viết liên quan" cuối trang
    toolPosts: blog.TOOLS[path] ? blog.related({ tool: path }, 4) : [],
    // Cụm chủ đề của trang công cụ: cuối trang có link về trang trụ cột
    toolHub: cum.ofTool(path) && { title: cum.ofTool(path).h1, href: cum.ofTool(path).path },
    hubs: cum.all().map((h) => ({ label: h.short, href: h.path })),
    dataUpdated: formatDate(xe.updated()),
  };
}
