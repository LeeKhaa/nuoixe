// Model blog: đọc content/blog/*.md (phần đầu YAML + Markdown), điền số, đổi sang HTML, lấy mục lục.
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { Marked } from 'marked';
import { numbers, fill } from './blog.numbers.js';
import * as cum from './cum.model.js';

const DIR = new URL('../../content/blog/', import.meta.url);
const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
export const CATEGORIES = { 'chi-phi': 'Chi phí', 'tra-gop': 'Trả góp', 'chon-xe': 'Chọn xe', 'kien-thuc': 'Kiến thức xe', 'luat-xe': 'Luật và giấy tờ' };
export const TOOLS = {
  '/chi-phi-nuoi-xe': { title: 'Tính chi phí nuôi xe', desc: 'So tối đa 4 xe, tiền xăng, nhớt, gửi xe mỗi tháng' },
  '/tra-gop-xe-may': { title: 'Tính trả góp xe máy', desc: 'So tối đa 3 gói, ra lãi suất thật' },
  '/xe': { title: 'Giá và mức ăn xăng các xe', desc: 'Giá niêm yết hãng, mức ăn xăng, bình xăng' },
  '/so-sanh-xe': { title: 'So sánh 2 xe máy', desc: 'Giá lăn bánh, ăn xăng, tổng chi phí sau 3 năm' },
  '/gia-lan-banh': { title: 'Tính giá lăn bánh', desc: 'Giá xe + trước bạ + biển số + bảo hiểm' },
  '/gia-xang': { title: 'Giá xăng hôm nay', desc: 'Giá vùng 1, vùng 2 và các kỳ điều chỉnh' },
  '/xe-dien-hay-xe-xang': { title: 'Xe điện hay xe xăng', desc: 'So tiền sạc với tiền xăng mỗi tháng' },
  '/phi-sang-ten-xe': { title: 'Phí sang tên xe máy', desc: 'Lệ phí trước bạ và đăng ký khi mua xe cũ' },
  '/muc-phat-xe-may': { title: 'Mức phạt lỗi xe máy', desc: 'Tra mức phạt và trừ điểm bằng lái' },
  '/kiem-dinh-khi-thai': { title: 'Kiểm định khí thải xe máy', desc: 'Ngày bắt đầu và hạn theo năm sản xuất' },
  '/thi-bang-lai-xe-may': { title: 'Thi thử bằng lái xe máy', desc: 'Đề ngẫu nhiên như thi thật, có đáp án' },
  '/le-phi-thi-bang-lai': { title: 'Lệ phí thi bằng lái', desc: 'Phí sát hạch và cấp bằng xe máy, ô tô' },
};

// Ảnh trong bài. Phần đầu bài ghi danh sách anh: (ảnh 1 là ảnh đầu bài); workflow "Ảnh bài viết" tải ảnh,
// cắt cỡ và ghi public/img/blog/<slug>/anh.json (cỡ ảnh, tác giả, giấy phép). Trong bài chèn ảnh N bằng dòng ![mô tả](anh-N).
const IMG_DIR = new URL('../../public/img/blog/', import.meta.url);
export const imageDir = (slug) => `/img/blog/${slug}`;
export function imageManifest(slug) {
  const f = new URL(`${slug}/anh.json`, IMG_DIR);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}
const escAttr = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Ghép mô tả trong bài với tệp ảnh đã tải. Ảnh chưa tải (bản nháp vừa đẩy) thì bỏ qua.
export function postImages(slug, anh = [], manifest = imageManifest(slug)) {
  const files = manifest?.items || [];
  return (Array.isArray(anh) ? anh : []).map((a, i) => {
    const m = files[i];
    if (!m?.file) return null;
    return {
      n: i + 1, src: `${imageDir(slug)}/${m.file}`, width: m.width, height: m.height,
      alt: String(a?.alt || m.alt || ''), caption: String(a?.chu_thich || ''),
      credit: m.credit || '', source: m.source || '',
      webp: Array.isArray(m.webp) ? m.webp : [],
    };
  }).filter(Boolean);
}
// srcset của bản WebP (scripts/anh-webp.js): "/img/blog/x/1-480.webp 480w, …"; chưa có bản WebP thì rỗng
export const webpSrcset = (src, widths = []) => widths.map((w) => `${src.replace(/\.jpe?g$/i, `-${w}.webp`)} ${w}w`).join(', ');
// Ảnh có bản WebP → <picture> (trình duyệt chọn cỡ theo sizes); không có → <img> jpg như cũ
export function picture(img, { sizes, attrs = '' }) {
  const tag = `<img src="${img.src}" alt="${escAttr(img.alt)}" width="${img.width}" height="${img.height}" ${attrs}>`;
  const set = webpSrcset(img.src, img.webp);
  return set ? `<picture><source type="image/webp" srcset="${set}" sizes="${sizes}">${tag}</picture>` : tag;
}
// Cột bài rộng tối đa 720px (màn ≥ 1100px), dưới đó gần full màn hình trừ lề 2 × 16px
export const POST_SIZES = '(min-width: 1100px) 720px, calc(100vw - 32px)';
export function figure(img, { hero = false } = {}) {
  const credit = img.credit ? (img.source ? `<a href="${escAttr(img.source)}" rel="nofollow noopener" target="_blank">${escAttr(img.credit)}</a>` : escAttr(img.credit)) : '';
  const cap = [escAttr(img.caption), credit].filter(Boolean).join(' · ');
  const load = hero ? 'fetchpriority="high"' : 'loading="lazy"';
  return `<figure class="post__fig${hero ? ' post__fig--hero' : ''}">${picture(img, { sizes: POST_SIZES, attrs: `${load} decoding="async"` })}${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;
}
// Dòng ![mô tả](anh-N) → khối <figure>; ảnh chưa có tệp thì bỏ dòng đó
export function placeImages(md, images) {
  return md.replace(/^!\[([^\]]*)\]\(anh-(\d+)\)[ \t]*$/gm, (_, alt, n) => {
    const img = images.find((x) => x.n === Number(n));
    return img ? `\n${figure({ ...img, alt: alt || img.alt })}\n` : '';
  });
}

// "Lãi phẳng tính thế nào?" → "lai-phang-tinh-the-nao"
export const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd')
  .toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Bài AI viết rồi dán vào: bỏ khung ```markdown bọc cả bài và dòng "# Tiêu đề" ở đầu (tiêu đề đã có ô riêng)
export function cleanPasted(md) {
  let t = md.replace(/\r\n/g, '\n').trim();
  const fence = t.match(/^```(?:markdown|md)?\n([\s\S]*)\n```$/);
  if (fence) t = fence[1].trim();
  t = t.replace(/^TIÊU ĐỀ:[^\n]*\n+/i, '').replace(/^NỘI DUNG:\s*\n+/i, ''); // khuôn trả bài trong /huong-dan-ai.md
  t = t.replace(/^# [^\n]*\n+/, '');
  return `${t}\n`;
}

// Mô tả tự động: các đoạn văn đầu bài (bỏ tiêu đề, bảng, danh sách), bỏ ký hiệu Markdown, cắt ≤ 160 ký tự
export function autoDescription(md) {
  const plain = (t) => t.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '').replace(/[*_`>]/g, '').replace(/\s+/g, ' ').trim();
  let out = '';
  for (const para of md.split(/\n\s*\n/)) {
    const t = para.trim();
    if (!t || /^(#|\||[-*+] |\d+\. |```)/.test(t)) continue;
    out = `${out} ${plain(t)}`.trim();
    if (out.length >= 80) break;
  }
  if (out.length <= 160) return out;
  const cut = out.slice(0, 159);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,.;:]$/, '')}…`;
}

// Chuyên mục tự đoán từ chữ trong bài khi không điền
export function guessCategory(text) {
  const t = text.toLowerCase();
  const count = (re) => (t.match(re) || []).length;
  const gop = count(/trả góp|lãi suất|lãi phẳng|trả trước|góp \d+ tháng|vay/g);
  const chon = count(/nên mua|nên chọn|so sánh|chọn xe|hay hơn|đáng mua/g);
  if (gop >= 2 && gop >= chon) return 'tra-gop';
  if (chon >= 2) return 'chon-xe';
  return 'chi-phi';
}

export function renderMarkdown(md) { return render(md); }
function render(md) {
  const toc = [];
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        const id = slugify(html);
        if (depth === 2) toc.push({ id, title: html.replace(/<[^>]+>/g, '') });
        return `<h${depth} id="${id}">${html}</h${depth}>\n`;
      },
      table(token) {
        // Bảng theo design system: cột số căn phải
        const cell = (c, tag) => `<${tag}${c.align === 'right' ? ' class="is-num"' : ''}>${this.parser.parseInline(c.tokens)}</${tag}>`;
        const head = `<tr>${token.header.map((c) => cell(c, 'th')).join('')}</tr>`;
        const body = token.rows.map((r) => `<tr>${r.map((c) => cell(c, 'td')).join('')}</tr>`).join('');
        return `<div class="table-wrap"><table class="table"><thead>${head}</thead><tbody>${body}</tbody></table></div>\n`;
      },
    },
  });
  return { html: marked.parse(md), toc };
}

// Bản xem trước của nhánh bài nháp (nhap/…) hoặc BLOG_DRAFTS=1: build cả bài nháp (noindex, không vào danh sách)
export const showDrafts = () => process.env.BLOG_DRAFTS === '1' || String(process.env.WORKERS_CI_BRANCH || '').startsWith('nhap/');

let cache, parsed;
export const all = () => (cache ||= parse().filter((p) => !p.draft));
// Thẻ bài cho danh sách: tiêu đề, chuyên mục, ngày, mô tả
// Nhãn và link chuyên mục trên thẻ bài là cụm chủ đề của bài (trang trụ cột), không còn trang chuyên mục riêng.
export const card = (p) => ({
  href: `/blog/${p.slug}`, title: p.title, categoryLabel: p.hub.short, category: p.category,
  thumb: p.hero?.src || null, thumbSet: p.hero ? webpSrcset(p.hero.src, p.hero.webp) : '', catHref: p.hub.path,
  dateText: p.date.slice(0, 10).split('-').reverse().join('/'), date: p.date.slice(0, 10), description: p.description,
});
// Bài liên quan: cùng công cụ trước, rồi cùng chuyên mục; mới nhất trước
export function related({ tool = null, category = null, exclude = null } = {}, n = 3) {
  const list = all().filter((p) => p.slug !== exclude);
  const score = (p) => (tool && p.tool?.href === tool ? 2 : 0) + (category && p.category === category ? 1 : 0);
  const hit = list.filter((p) => score(p) > 0).sort((a, b) => score(b) - score(a));
  // Bài chưa có bài cùng công cụ hay chuyên mục (chuyên mục mới): gợi ý bài mới nhất để vẫn có link nội bộ
  return (hit.length || tool === null && category === null || !exclude ? hit : list).slice(0, n).map(card);
}
export const drafts = () => (showDrafts() ? parse().filter((p) => p.draft) : []);

function parse() {
  if (parsed) return parsed;
  const nums = numbers();
  const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith('.md') && !f.startsWith('_')) : [];
  const posts = files.map((f) => {
    const raw = fs.readFileSync(new URL(f, DIR), 'utf8');
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) throw new Error(`${f}: thiếu phần đầu --- ... ---`);
    const front = parseYaml(fill(m[1], nums, f)) || {};
    const body = fill(cleanPasted(m[2]), nums, f);
    // Form Pages CMS chỉ có tiêu đề + nội dung: mô tả và chuyên mục tự lấy từ bài khi không điền
    if (!front.description) { front.description = autoDescription(body); front.descriptionAuto = true; }
    if (!front.category) front.category = guessCategory(`${front.title || ''} ${body}`);
    const errors = validate(front, f);
    if (errors.length) throw new Error(errors.join('\n'));
    const slug = slugify(f.replace(/\.md$/, ''));
    const manifest = imageManifest(slug);
    const images = postImages(slug, front.anh, manifest);
    const { html, toc } = render(placeImages(body, images));
    return {
      ...front,
      slug,
      images,
      hero: images[0] || null,
      cover: manifest?.cover ? `${imageDir(slug)}/${manifest.cover}` : null,
      imagesMissing: Array.isArray(front.anh) && front.anh.length > 0 && !manifest,
      date: String(front.date),
      updated: String(front.updated || front.date),
      categoryLabel: CATEGORIES[front.category],
      hub: cum.ofPost(front),
      tool: front.tool ? { href: front.tool, ...TOOLS[front.tool] } : null,
      faq: front.faq || [],
      cars: front.cars || [],
      html, toc,
    };
  });
  parsed = posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'vi'));
  return parsed;
}

export function validate(front, file = '') {
  const e = [];
  if (!front.title) e.push(`${file}: thiếu tiêu đề (title)`);
  if (!front.description || front.description.length < 50) e.push(front.descriptionAuto
    ? `${file}: đoạn mở đầu bài quá ngắn, cần ít nhất 80 ký tự (dùng làm mô tả trên Google)`
    : `${file}: mô tả (description) cần ít nhất 50 ký tự`);
  // Có thể kèm giờ (giờ Việt Nam) để xếp các bài cùng ngày: 2026-12-06T18:43
  if (!DATE.test(String(front.date || ''))) e.push(`${file}: ngày đăng (date) phải dạng 2026-12-08 hoặc 2026-12-08T09:30`);
  if (front.updated && !DATE.test(String(front.updated))) e.push(`${file}: updated phải dạng YYYY-MM-DD hoặc YYYY-MM-DDTHH:mm`);
  if (!CATEGORIES[front.category]) e.push(`${file}: chuyên mục (category) phải là một trong: ${Object.keys(CATEGORIES).join(', ')}`);
  if (front.cum && !cum.validCum(front.cum)) e.push(`${file}: cụm chủ đề (cum) "${front.cum}" không có; chọn một trong: ${cum.all().map((h) => h.slug).join(', ')}`);
  if (front.tool && !TOOLS[front.tool]) e.push(`${file}: công cụ liên quan (tool) "${front.tool}" không có`);
  if (front.reviewed && !/^\d{4}-\d{2}-\d{2}$/.test(String(front.reviewed))) e.push(`${file}: reviewed phải dạng YYYY-MM-DD`);
  return e;
}

export const bySlug = (slug) => all().find((p) => p.slug === slug) || drafts().find((p) => p.slug === slug) || null;

// Danh sách mọi bài (cả nháp): slug + tiêu đề, để kiểm tra trùng khi viết bài mới
export function index() {
  const nums = numbers();
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.md') && !f.startsWith('_')).map((f) => {
    const m = fs.readFileSync(new URL(f, DIR), 'utf8').match(/^---\n([\s\S]*?)\n---/);
    const front = m ? parseYaml(fill(m[1], nums, f)) : {};
    return { slug: f.replace(/\.md$/, ''), title: String(front.title || ''), draft: !!front.draft };
  });
}
