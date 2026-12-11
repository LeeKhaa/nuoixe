// sitemap.xml và robots.txt, sinh lúc build từ danh sách route (trang 404 không có trong sitemap).
import { site } from '../config.js';
import * as xe from '../models/xe.model.js';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function sitemap(paths) {
  const lastmod = xe.updated();
  const urls = paths.map((p) => `  <url><loc>${esc(site.url + p)}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robots() {
  return `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`;
}

// ads.txt cho Google AdSense: chỉ tạo khi đã có mã nhà xuất bản (ca-pub-… → pub-…)
export function adsTxt() {
  if (!site.adsenseClient) return null;
  const pub = site.adsenseClient.replace(/^ca-/, '');
  return `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`;
}
