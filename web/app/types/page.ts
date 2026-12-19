// Dữ liệu chung mọi trang nhận từ controller cũ (app/controllers/*: page(), meta())
export interface Link { label: string; href: string; current?: boolean }
export interface MenuGroup { title: string; links: Link[]; more?: Link[] }
export interface Site {
  name: string; tagline: string; url: string; oldHosts: string[]; lang: string; year: number;
  facebookUrl?: string | null; analyticsToken?: string | null; chatEnabled?: boolean; turnstileSiteKey?: string | null;
  adsenseClient?: string | null; owner?: string | null; bingVerification?: string | null; googleVerification?: string | null;
}
export interface PageData {
  site: Site;
  pageTitle: string;
  description: string;
  canonical: string;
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
}
