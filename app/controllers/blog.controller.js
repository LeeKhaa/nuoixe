// Blog: /blog (danh sách), /blog/[bai] (bài viết), /rss.xml. Nội dung từ content/blog qua blog.model.
import * as blog from '../models/blog.model.js';
import * as xe from '../models/xe.model.js';
import { site } from '../config.js';
import { meta, formatDate } from './shared.js';

// "2026-12-06T18:43" → "2026-12-06T18:43:00+07:00"; chỉ có ngày thì giữ nguyên
const isoVN = (d) => (d.includes('T') ? `${d}:00+07:00` : d);
import { formatVND } from '../models/so.js';
import { numbers, CAR_KEYS, GENERAL_KEYS, researched } from '../models/blog.numbers.js';

const svg = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  all: svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  'chi-phi': svg('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>'),
  'tra-gop': svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  'chon-xe': svg('<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-3-7h4M6 17l4-7"/>'),
  calc: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>'),
  doc: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
  compare: svg('<path d="M7 4v16M17 4v16M3 8h8M13 16h8"/>'),
  fuel: svg('<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M3 21h13M15 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3"/><path d="M7 7h5"/>'),
  bolt: svg('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  swap: svg('<path d="M7 7h13l-4-4M17 17H4l4 4"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
};
const TOOL_LINKS = [
  { href: '/chi-phi-nuoi-xe', name: 'Chi phí nuôi xe', icon: ICONS['chi-phi'] },
  { href: '/tra-gop-xe-may', name: 'Tính trả góp', icon: ICONS.calc },
  { href: '/so-sanh-xe', name: 'So sánh xe', icon: ICONS['chon-xe'] },
];
// Bỏ dấu để tìm "lai phang" ra "Lãi phẳng"
export const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

const row = (p) => ({
  slug: p.slug, href: `/blog/${p.slug}`, title: p.title, description: p.description,
  category: p.category, categoryLabel: p.categoryLabel,
  date: formatDate(p.updated.slice(0, 10)), updated: p.updated, find: fold(`${p.title} ${p.description} ${p.categoryLabel}`),
});

export function categories(posts) {
  return [
    { key: '', label: 'Tất cả bài', count: posts.length, icon: ICONS.all },
    ...Object.entries(blog.CATEGORIES).map(([key, label]) => ({ key, label, count: posts.filter((p) => p.category === key).length, icon: ICONS[key] })),
  ];
}

export function list() {
  const all = blog.all();
  return {
    view: 'pages/blog-list',
    data: {
      ...meta({
        title: 'Blog: tiền nuôi xe, trả góp, chọn xe',
        description: 'Bài ngắn, có số, có nguồn về chi phí nuôi xe máy, trả góp và chọn xe. Số trong bài tính bằng công cụ của MotoMath.',
        path: '/blog', current: '/blog',
        crumbs: [{ name: 'Blog', path: '/blog' }],
      }),
      icons: ICONS,
      cats: categories(all),
      tools: TOOL_LINKS,
      posts: all.map(row),
      total: all.length,
    },
  };
}

// Cây bài theo chuyên mục cho thanh trái trang bài viết
function tree(current) {
  const all = blog.all();
  return Object.entries(blog.CATEGORIES).map(([key, label]) => ({
    key, label, icon: ICONS[key],
    posts: all.filter((p) => p.category === key).map((p) => ({ href: `/blog/${p.slug}`, title: p.title, current: p.slug === current })),
  })).filter((g) => g.posts.length);
}

function neighbours(slug) {
  const all = blog.all();
  const i = all.findIndex((p) => p.slug === slug);
  const link = (p) => (p ? { href: `/blog/${p.slug}`, title: p.title } : null);
  return i < 0 ? { prev: null, next: null } : { prev: link(all[i - 1]), next: link(all[i + 1]) };
}

export function post(slug) {
  const p = blog.bySlug(slug);
  const url = `${site.url}/blog/${p.slug}`;
  const ld = [{
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description,
    datePublished: isoVN(p.date), dateModified: isoVN(p.updated), inLanguage: 'vi', mainEntityOfPage: url,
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
      icons: ICONS,
      post: { ...p, updatedText: formatDate(p.updated.slice(0, 10)) },
      tree: tree(p.slug),
      ...neighbours(p.slug),
      cars: p.cars.map((s) => xe.bySlug(s)).filter(xe.hasPage).map((m) => ({
        name: m.fullName, href: `/xe/${m.slug}`,
        price: `Từ ${formatVND(m.price.min)} · ${m.official ? 'giá hãng' : 'giá đề xuất'}`,
      })),
    },
  };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function rss() {
  const items = blog.all().map((p) => `  <item>
    <title>${esc(p.title)}</title>
    <link>${site.url}/blog/${p.slug}</link>
    <guid>${site.url}/blog/${p.slug}</guid>
    <pubDate>${new Date(isoVN(p.date.includes('T') ? p.date : `${p.date}T07:00`)).toUTCString()}</pubDate>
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

// Bảng tra ô số liệu cho người viết bài (trang ẩn: noindex, không vào sitemap).
// Mỗi ô {{khóa}} trong bài được thay bằng số mới nhất lúc build, nên giá đổi thì bài tự đổi theo.
const GROUPS = [
  ['Giá xăng, phí nhà nước', /^(xang|phi)\./],
  ['Tiền xăng mẫu', /^(xang25|ab30|ab)\./],
  ['Trả góp mẫu (Air Blade 160)', /^(vay|lai|phang|giam|giam24|chenh|0|0sach|tt\d*|ky\d*|ab160)\./],
  ['Số có nguồn', /^sl\./],
  ['Khác', /./],
];
export function soLieu() {
  const n = numbers();
  const notes = Object.fromEntries(researched().flatMap((it) => [[`sl.${it.key}`, it.note], [`sl.${it.key}.ngay`, `ngày tra số ${it.key}`]]));
  const cars = xe.withPage();
  const carSet = new Set(cars.map((m) => m.slug));
  const general = Object.keys(n).filter((k) => !carSet.has(k.split('.')[0]));
  const used = new Set();
  const groups = GROUPS.map(([name, re]) => {
    const rows = general.filter((k) => !used.has(k) && re.test(k)).map((k) => { used.add(k); return { key: k, tag: `{{${k}}}`, note: GENERAL_KEYS[k] || notes[k] || '', value: n[k] }; });
    return { name, rows };
  }).filter((g) => g.rows.length);
  return {
    view: 'pages/bang-so-lieu',
    data: {
      ...meta({ title: 'Bảng ô số liệu cho bài viết', description: 'Danh sách ô số liệu dùng khi viết bài blog MotoMath.', path: '/bang-so-lieu' }),
      noindex: true,
      count: Object.keys(n).length,
      groups,
      carKeys: Object.entries(CAR_KEYS).map(([k, note]) => ({ k, note })),
      cars: cars.map((m, i) => ({ slug: m.slug, name: m.fullName, first: i === 0, rows: Object.keys(CAR_KEYS).map((k) => ({ key: `${m.slug}.${k}`, tag: `{{${m.slug}.${k}}}`, note: CAR_KEYS[k], value: n[`${m.slug}.${k}`] })) })),
      example: '{{vision.xang30}}',
    },
  };
}
