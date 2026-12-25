// Dữ liệu chung mọi trang nhận từ controller cũ (app/controllers/*: page(), meta())
export interface Link { label: string; href: string; current?: boolean }
export interface MenuGroup { title: string; links: Link[]; more?: Link[] }
export interface Site {
  name: string; tagline: string; url: string; oldHosts: string[]; lang: string; year: number;
  facebookUrl?: string | null; contactEmail?: string | null; analyticsToken?: string | null; chatEnabled?: boolean; turnstileSiteKey?: string | null;
  adsenseClient?: string | null; owner?: string | null; bingVerification?: string | null; googleVerification?: string | null;
}
export interface PageData {
  site: Site;
  pageTitle: string;
  description: string;
  canonical: string;
  css?: string;
  ogImage: string;
  ogImageAlt?: string;
  ogType?: string;
  path: string;
  noindex?: boolean;
  toolOnly?: boolean;
  jsonLd?: string;
  nav: Link[];
  menu: MenuGroup[];
  menuCurrent?: boolean;
  hubs: Link[];
  dataUpdated?: string;
  toolPosts?: (import('./blog').PostCard & { dateText: string })[];
  toolHub?: { href: string; title: string } | null;
}

// Dữ liệu trang từ controller cũ chưa khai kiểu chi tiết (JS): truy cập trường tự do, chuyển dần sang kiểu riêng
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ViewData = PageData & Record<string, any>;
