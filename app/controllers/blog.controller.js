// Blog: /blog (danh sách), /blog/[bai] (bài viết), /rss.xml. Nội dung từ content/blog qua blog.model.
import fs from 'node:fs';
import * as blog from '../models/blog.model.js';
import { photoCredits } from '../models/blog.model.js';
import * as xe from '../models/xe.model.js';
import * as cum from '../models/cum.model.js';
import { site } from '../config.js';
import { meta, formatDate, organizationLd } from './shared.js';

// "2026-12-06T18:43" → "2026-12-06T18:43:00+07:00"; chỉ có ngày thì giữ nguyên
const isoVN = (d) => (d.includes('T') ? `${d}:00+07:00` : d);
import { formatVND } from '../models/so.js';
import { numbers, CAR_KEYS, GENERAL_KEYS, researched } from '../models/blog.numbers.js';

const svg = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  all: svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  'chi-phi': svg('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>'),
  'tra-gop': svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  'o-to': svg('<path d="M4 17v-4.5l2-5A2 2 0 0 1 7.9 6h8.2a2 2 0 0 1 1.9 1.5l2 5V17M4 12.5h16M4 17h16M6 17v2M18 17v2"/>'),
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
  { href: '/gia-lan-banh', name: 'Giá lăn bánh', icon: ICONS.doc },
  { href: '/gia-xang', name: 'Giá xăng, dầu hôm nay', icon: ICONS.fuel },
];
// Bỏ dấu để tìm "lai phang" ra "Lãi phẳng"
export const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

const row = (p) => ({
  slug: p.slug, href: `/blog/${p.slug}`, title: p.title, description: p.description,
  category: p.hub.slug, categoryLabel: p.hub.short, thumb: p.hero?.src || null, thumbSet: p.hero ? blog.webpSrcset(p.hero.src, p.hero.webp) : '', catHref: p.hub.path,
  date: formatDate(p.updated.slice(0, 10)), updated: p.updated, find: fold(`${p.title} ${p.description} ${p.hub.short}`),
  eager: false, // ghi rõ: bài phụ nằm trong {{#lead}}, thiếu khóa thì lấy eager của bài đầu → ảnh nào cũng fetchpriority="high"
});

// Link "chuyên mục" của bài = trang trụ cột của cụm chủ đề. Trang /blog/chuyen-muc/* cũ chuyển 301 về đây (public/_redirects).
export const catPath = (hubSlug) => (hubSlug ? cum.bySlug(hubSlug).path : '/blog');
const HUB_ICON = { 'nuoi-xe-may': ICONS['chi-phi'], 'mua-xe-tra-gop': ICONS['tra-gop'], 'chon-xe-may': ICONS['chon-xe'], 'luat-xe-may': ICONS.doc, 'thi-bang-lai': ICONS.doc };
export const hubIcon = (slug) => HUB_ICON[slug] || ICONS.doc;
// Các cụm có bài (tab trên /blog, khối "Xem theo chủ đề")
export function categories(posts) {
  return [
    { key: '', label: 'Tất cả bài', count: posts.length, icon: ICONS.all, href: '/blog', current: true },
    ...cum.all().map((h) => ({ key: h.slug, label: h.short, count: posts.filter((p) => p.hub.slug === h.slug).length, icon: hubIcon(h.slug), href: h.path, current: false })),
  ];
}

// /blog: mọi bài, mới cập nhật trước. Mỗi trang PER_PAGE bài; quá thì sang /blog/trang/2, /blog/trang/3…
// (đường dẫn có "/trang/" nên không bao giờ trùng tên bài /blog/<bai>)
export const PER_PAGE = Number(process.env.BLOG_PER_PAGE) || 30;
export const pagePath = (n) => (n <= 1 ? '/blog' : `/blog/trang/${n}`);
export const pageCount = (total = blog.all().length) => Math.max(1, Math.ceil(total / PER_PAGE));
const sorted = () => blog.all().map(row).sort((a, b) => b.updated.localeCompare(a.updated));

// Thanh chuyển trang: ‹ Trước · 1 … 4 5 6 … 12 · Sau ›
export function pager(cur, n) {
  if (n <= 1) return null;
  const want = new Set([1, n, cur - 1, cur, cur + 1].filter((i) => i >= 1 && i <= n));
  const items = [];
  let last = 0;
  for (const i of [...want].sort((a, b) => a - b)) {
    if (i - last > 1) items.push({ gap: true });
    items.push({ n: i, href: pagePath(i), current: i === cur });
    last = i;
  }
  return {
    items,
    prev: cur > 1 ? pagePath(cur - 1) : null,
    next: cur < n ? pagePath(cur + 1) : null,
    label: `Trang ${cur}/${n}`,
  };
}

// Dữ liệu ô tìm bài khi blog có nhiều trang: trình duyệt tải /blog/tim-bai.json để tìm trong mọi bài, không chỉ trang đang xem
export function searchIndex() {
  return JSON.stringify(sorted().map((r) => ({
    href: r.href, title: r.title, description: r.description, category: r.category, categoryLabel: r.categoryLabel,
    catHref: r.catHref, thumb: r.thumb, thumbSet: r.thumbSet, date: r.date, updated: r.updated, find: r.find,
  })));
}

export function list(page = 1) {
  const all = blog.all();
  const every = sorted();
  const pages = pageCount(every.length);
  const rows = every.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  // Khối nổi bật (chỉ trang 1): bài mới nhất + tối đa 3 bài kế, chừa lại ít nhất 2 bài cho danh sách bên dưới
  const nTop = page === 1 ? Math.min(4, Math.max(0, rows.length - 2)) : 0;
  rows.slice(0, nTop).forEach((r) => { r.top = true; });
  // Xem theo chủ đề (chỉ trang 1): mỗi cụm 3 bài mới nhất, link về trang trụ cột của cụm
  const topics = page > 1 ? [] : cum.all().map((h) => {
    const ps = all.filter((p) => p.hub.slug === h.slug).sort((a, b) => b.updated.localeCompare(a.updated));
    return { key: h.slug, label: h.short, href: h.path, icon: hubIcon(h.slug), count: ps.length, posts: ps.slice(0, 3).map(row) };
  }).filter((t) => t.count);
  const from = (page - 1) * PER_PAGE + 1;
  const path = pagePath(page);
  const to = Math.min(from + PER_PAGE - 1, all.length);
  const range = to > from ? `${from}–${to}` : `${from}`;
  return {
    view: 'pages/blog-list',
    data: {
      ...meta({
        title: page === 1 ? 'Blog: tiền nuôi xe, trả góp, chọn xe' : `Blog: tiền nuôi xe, trả góp, chọn xe (trang ${page})`,
        description: page === 1
          ? 'Bài ngắn, có số, có nguồn về chi phí nuôi xe máy, trả góp và chọn xe. Số trong bài tính bằng công cụ của Cẩm Nang Xe Việt.'
          : `Trang ${page}/${pages} blog Cẩm Nang Xe Việt: bài ${range} trong ${all.length} bài về tiền nuôi xe máy, trả góp, chọn xe, luật và thi bằng lái, mới cập nhật trước.`,
        path, current: '/blog',
        crumbs: page === 1 ? [{ name: 'Blog', path: '/blog' }] : [{ name: 'Blog', path: '/blog' }, { name: `Trang ${page}`, path }],
      }),
      icons: ICONS,
      heading: page === 1 ? 'Blog' : `Blog – trang ${page}`,
      cats: categories(all).filter((c) => !c.key || c.count),
      tools: TOOL_LINKS,
      posts: rows,
      lead: nTop ? { ...rows[0], eager: true } : null, // ảnh bài đầu là LCP trên điện thoại: tải ngay, không lazy
      subs: rows.slice(1, nTop),
      topics,
      listTitle: page === 1 ? 'Mới cập nhật' : `Bài cũ hơn · trang ${page}`,
      total: every.length,
      range: pages > 1 ? `bài ${from}–${from + rows.length - 1}` : '',
      pages,
      pager: pager(page, pages),
    },
  };
}

const DAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
// "2026-12-09T16:41" → "Thứ tư, 09/12/2026, 16:41"
export const dayText = (d) => {
  const day = DAYS[new Date(`${d.slice(0, 10)}T12:00:00Z`).getUTCDay()];
  return `${day}, ${formatDate(d.slice(0, 10))}${d.includes('T') ? `, ${d.slice(11, 16)}` : ''}`;
};

export function post(slug) {
  const p = blog.bySlug(slug);
  const url = `${site.url}/blog/${p.slug}`;
  const ld = [{
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description,
    datePublished: isoVN(p.date), dateModified: isoVN(p.updated), inLanguage: 'vi', mainEntityOfPage: url,
    ...(p.cover || p.images.length ? { image: [p.cover, ...p.images.map((i) => i.src)].filter(Boolean).map((x) => site.url + x) } : {}),
    author: organizationLd(),
    publisher: organizationLd(),
  }];
  if (p.faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  return {
    view: 'pages/blog-post',
    data: {
      ...meta({
        title: p.title, description: p.description, path: `/blog/${p.slug}`, current: '/blog',
        // Bài nằm dưới trang trụ cột của cụm: Trang chủ › <cụm> › bài
        crumbs: [{ name: p.hub.short, path: p.hub.path }, { name: p.title, path: `/blog/${p.slug}` }], ld,
      }),
      ogType: 'article',
      ...(p.cover ? { ogImage: site.url + p.cover, ogImageAlt: p.title } : {}),
      photoCredits: photoCredits(p.images),
      noindex: !!p.draft,
      icons: ICONS,
      post: { ...p, updatedText: formatDate(p.updated.slice(0, 10)), dayText: dayText(p.updated) },
      cat: { key: p.hub.slug, label: p.hub.short, href: p.hub.path },
      // Khối "Thuộc cẩm nang": link về trang trụ cột + các bài khác cùng cụm
      hub: { title: p.hub.h1 || p.hub.short, href: p.hub.path, lead: p.hub.lead, posts: blog.all().filter((x) => x.hub.slug === p.hub.slug && x.slug !== p.slug).slice(0, 4).map(blog.card) },
      sapo: p.summary || p.description,
      experience: p.trai_nghiem ? String(p.trai_nghiem).trim() : '',
      latest: blog.all().filter((x) => x.slug !== p.slug).slice(0, 5).map(blog.card),
      related: blog.related({ tool: p.tool?.href, category: p.category, exclude: p.slug }, 3),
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
    <category>${esc(p.hub.short)}</category>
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
  ['Tiền xăng mẫu', /^(xang25|xang20k|xang60|ab30|ab)\./],
  ['Trả góp mẫu (Air Blade 160)', /^(vay|lai|phang|giam|giam24|chenh|0|0sach|tt\d*|ky\d*|ab160)\./],
  ['Ô tô', /^oto\./],
  ['Số có nguồn', /^sl\./],
  ['Khác', /./],
];
const carRows = (n, slug) => Object.keys(CAR_KEYS).map((k) => ({ key: `${slug}.${k}`, tag: `{{${slug}.${k}}}`, note: CAR_KEYS[k], value: n[`${slug}.${k}`] }));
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
      ...meta({ title: 'Bảng ô số liệu cho bài viết', description: 'Danh sách ô số liệu dùng khi viết bài blog Cẩm Nang Xe Việt: gõ ô vào bài, web tự điền số mới nhất mỗi lần đăng; bấm Chép để lấy ô và xem số hiện tại.', path: '/bang-so-lieu' }),
      noindex: true,
      count: Object.keys(n).length,
      groups,
      carKeys: Object.entries(CAR_KEYS).map(([k, note]) => ({ k, note })),
      // Chỉ dựng sẵn bảng của xe đầu; số các xe khác để gọn trong một khối JSON, JS dựng bảng khi đổi xe
      // (trước đây ~70 bảng ẩn làm trang nặng ~300 KB, hơn 6.000 thẻ).
      cars: cars.map((m, i) => ({ slug: m.slug, name: m.fullName, first: i === 0 })),
      firstRows: cars.length ? carRows(n, cars[0].slug) : [],
      carJson: JSON.stringify({ keys: Object.keys(CAR_KEYS), notes: Object.values(CAR_KEYS), values: Object.fromEntries(cars.map((m) => [m.slug, Object.keys(CAR_KEYS).map((k) => n[`${m.slug}.${k}`] ?? '')])) }).replace(/</g, '\\u003c'),
      example: '{{vision.xang30}}',
    },
  };
}

// File hướng dẫn cho AI viết bài: /huong-dan-ai.md, tạo lại mỗi lần build nên danh sách xe, ô số, bài đã có luôn mới.
// Người viết tải file này lên ChatGPT/Gemini…, AI trả bài đúng khuôn, dán vào trang quản trị.
export const AI_LINKS = {
  '/chi-phi-nuoi-xe': 'tính chi phí nuôi xe mỗi tháng (xăng, nhớt, gửi xe), so tối đa 4 xe',
  '/tra-gop-xe-may': 'tính trả góp, so tối đa 3 gói, ra lãi suất thật',
  '/so-sanh-xe': 'so sánh 2 xe: giá, ăn xăng, tổng chi phí sau 3 năm',
  '/gia-lan-banh': 'giá lăn bánh (giá xe + trước bạ + biển số + bảo hiểm)',
  '/tim-xe': 'tìm xe theo ngân sách',
  '/xe': 'bảng giá và mức ăn xăng các xe',
  '/gia-xang': 'giá xăng, dầu hiện tại và các kỳ điều chỉnh',
  '/xe-dien-hay-xe-xang': 'so xe điện và xe xăng',
  '/phi-sang-ten-xe': 'phí sang tên xe máy',
  '/muc-phat-xe-may': 'mức phạt vi phạm giao thông xe máy',
  '/muc-phat-o-to': 'mức phạt vi phạm giao thông ô tô',
  '/kiem-dinh-khi-thai': 'kiểm định khí thải xe máy',
  '/thi-bang-lai-xe-may': 'ôn thi bằng lái xe máy',
  '/chon-xe-may': 'cẩm nang chọn xe máy (trang trụ cột của bài chọn xe)',
  '/mua-xe-tra-gop': 'cẩm nang mua xe trả góp (trang trụ cột của bài trả góp)',
  '/nuoi-xe-may': 'cẩm nang nuôi xe máy (trang trụ cột của bài chi phí, kiến thức)',
  '/luat-xe-may': 'cẩm nang luật và giấy tờ xe máy (trang trụ cột của bài luật xe)',
};

export function aiBrief() {
  const n = numbers();
  const { data } = soLieu();
  const posts = blog.all();
  const sample = fs.readFileSync(new URL('../../content/blog/cach-tinh-tien-xang-di-lam.md', import.meta.url), 'utf8').replace(/^---[\s\S]*?---\n/, '');
  const row = (cells) => `| ${cells.join(' | ')} |`;
  return `# Hướng dẫn viết bài cho blog Cẩm Nang Xe Việt

Bạn viết bài blog tiếng Việt cho Cẩm Nang Xe Việt (${site.url}), trang công cụ tính chi phí nuôi xe máy, trả góp, chọn xe cho người Việt. Người đọc là người đi làm, sinh viên đang cân nhắc mua xe hoặc muốn biết mỗi tháng tốn bao nhiêu.

## 1. Khuôn bài trả về

Trả về đúng 2 phần, không thêm lời chào hay giải thích:

TIÊU ĐỀ: <tiêu đề 20–70 ký tự, là câu hỏi hoặc vấn đề người đọc tìm trên Google>

NỘI DUNG:
<đoạn mở đầu 80–160 ký tự, trả lời thẳng câu hỏi của bài>

## <mục 1>
...

Quy tắc Markdown:
- Chia mục bằng "## ", mục con "### ". Không dùng "# " trong nội dung.
- Bảng dùng Markdown, cột số căn phải: |---|---:|
- In đậm (**...**) chỉ cho con số hoặc kết luận quan trọng.
- Link trong site viết dạng /xe/vision (xem mục 5). Link ra ngoài bắt đầu bằng https://.
- Không bọc bài trong khung \`\`\`.

## 2. Văn phong

- Câu ngắn, rõ, như người hiểu xe nói chuyện với bạn. Không sáo rỗng, không mở bài vòng vo.
- Mỗi mục phải có số cụ thể hoặc cách tính cụ thể.
- Bài dài 500–1.000 chữ. Có 1 bảng nếu so nhiều xe hoặc nhiều mức.
- Cuối bài có thể thêm mục "## Tóm lại" 2–3 câu, và gợi ý dùng công cụ phù hợp ở mục 5.
- Không ghi chú nguồn trong câu (kiểu "theo báo X…"). Không viết "bài viết này", "trong bài viết hôm nay".

## 3. Số liệu: KHÔNG bịa, dùng ô số

Site tự thay ô số {{khóa}} bằng số mới nhất lúc đăng. Mọi giá xe, mức ăn xăng, giá xăng, tiền xăng, trả góp **phải viết bằng ô số**, không gõ số. Cột "Hiện tại" chỉ để bạn hiểu độ lớn khi viết câu.

Nếu cần một con số không có ô và bạn không chắc chắn, ghi [CẦN KIỂM TRA] ngay sau số đó. Bài còn chữ này sẽ không đăng được cho tới khi người viết kiểm tra.

Số tự tính trong câu (ví dụ "đi 30 km/ngày", "26 ngày", "12 tháng") gõ thẳng được.

### 3a. Ô theo từng xe: {{<mã xe>.<ô>}}

Ví dụ {{vision.xang30}} = tiền xăng mỗi tháng của Honda Vision khi đi 30 km/ngày.

${row(['Ô', 'Ý nghĩa'])}
${row(['---', '---'])}
${data.carKeys.map((c) => row([c.k, c.note])).join('\n')}

Mã xe có sẵn:

${row(['Mã xe', 'Tên xe', 'Giá thấp nhất hiện tại', 'Ăn xăng hiện tại (L/100 km)'])}
${row(['---', '---', '---:', '---:'])}
${data.cars.map((c) => row([c.slug, c.name, n[`${c.slug}.gia`], n[`${c.slug}.l100`]])).join('\n')}

Chỉ dùng các xe trong bảng trên. Xe không có trong bảng thì không nêu giá, mức ăn xăng.

### 3b. Ô chung

${row(['Ô', 'Ý nghĩa', 'Hiện tại'])}
${row(['---', '---', '---:'])}
${data.groups.flatMap((g) => g.rows).filter((r) => r.note).map((r) => row([`{{${r.key}}}`, r.note.replace(/\|/g, '/'), r.value])).join('\n')}

## 4. Bài đã có (không viết trùng chủ đề)

${posts.map((p) => `- ${p.title} (/blog/${p.slug})`).join('\n')}

Có thể link tới các bài này khi liên quan.

## 5. Link trong site

${Object.entries(AI_LINKS).map(([h, d]) => `- ${h}: ${d}`).join('\n')}
- /xe/<mã xe>: trang thông tin từng xe, ví dụ /xe/vision

## 6. Bài mẫu (đúng văn phong và cách dùng ô số)

TIÊU ĐỀ: Cách tính tiền xăng đi làm mỗi tháng

NỘI DUNG:
${sample.trim()}
`;
}
