// Blog: /blog (danh sách), /blog/[bai] (bài viết), /rss.xml. Nội dung từ content/blog qua blog.model.
import * as blog from '../models/blog.model.js';
import * as xe from '../models/xe.model.js';
import { site } from '../config.js';
import { meta, formatDate } from './shared.js';

const card = (p) => ({
  slug: p.slug, href: `/blog/${p.slug}`, title: p.title, description: p.description,
  category: p.categoryLabel, meta: `${p.categoryLabel} · ${p.minutes} phút đọc`, date: formatDate(p.date),
});

export function list() {
  const posts = blog.all().map(card);
  return {
    view: 'pages/blog-list',
    data: {
      ...meta({
        title: 'Blog: tiền nuôi xe, trả góp, chọn xe',
        description: 'Bài ngắn, có số, có nguồn về chi phí nuôi xe máy, trả góp và chọn xe. Số trong bài tính bằng công cụ của Nuôi Xe.',
        path: '/blog', current: '/blog',
        crumbs: [{ name: 'Blog', path: '/blog' }],
      }),
      featured: posts[0] || null,
      side: posts.slice(1, 4),
      posts,
    },
  };
}

export function post(slug) {
  const p = blog.bySlug(slug);
  const url = `${site.url}/blog/${p.slug}`;
  const ld = [{
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description,
    datePublished: p.date, dateModified: p.updated, inLanguage: 'vi', mainEntityOfPage: url,
    author: { '@type': 'Organization', name: site.name, url: `${site.url}/` },
    publisher: { '@type': 'Organization', name: site.name, url: `${site.url}/` },
  }];
  if (p.faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  return {
    view: 'pages/blog-post',
    data: {
      ...meta({
        title: p.title, description: p.description, path: `/blog/${p.slug}`, current: '/blog',
        crumbs: [{ name: 'Blog', path: '/blog' }, { name: p.title, path: `/blog/${p.slug}` }], ld,
      }),
      ogType: 'article',
      noindex: !!p.draft,
      post: { ...p, dateText: formatDate(p.date), updatedText: p.updated !== p.date ? formatDate(p.updated) : null },
      cars: p.cars.map((s) => xe.bySlug(s)).filter(xe.hasPage).map((m) => ({ name: m.fullName, href: `/xe/${m.slug}` })),
      related: blog.related(p).map(card),
    },
  };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function rss() {
  const items = blog.all().map((p) => `  <item>
    <title>${esc(p.title)}</title>
    <link>${site.url}/blog/${p.slug}</link>
    <guid>${site.url}/blog/${p.slug}</guid>
    <pubDate>${new Date(`${p.date}T07:00:00+07:00`).toUTCString()}</pubDate>
    <category>${esc(p.categoryLabel)}</category>
    <description>${esc(p.description)}</description>
  </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${esc(site.name)} – Blog</title>
  <link>${site.url}/blog</link>
  <atom:link href="${site.url}/rss.xml" rel="self" type="application/rss+xml"/>
  <description>${esc(site.tagline)}</description>
  <language>vi</language>
${items}
</channel>
</rss>
`;
}
