// Model blog: đọc content/blog/*.md (phần đầu YAML + Markdown), điền số, đổi sang HTML, lấy mục lục.
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { numbers } from './blog.numbers.js';
import * as cum from './cum.model.js';
import { fill, validate as rulesValidate, slugify, cleanPasted, autoDescription, guessCategory, CATEGORIES, TOOLS, render, placeImages, imageDir, webpSrcset, postImages as images } from './blog.rules.js';

// Luật dùng chung (build, trang quản trị, API) nằm ở blog.rules.js
export { CATEGORIES, TOOLS, slugify, cleanPasted, autoDescription, guessCategory, figure, photoCredits, picture, webpSrcset, POST_SIZES, placeImages, imageDir } from './blog.rules.js';
export const renderMarkdown = (md) => render(md);

const DIR = new URL('../../content/blog/', import.meta.url);

// Ảnh trong bài. Phần đầu bài ghi danh sách anh: (ảnh 1 là ảnh đầu bài); workflow "Ảnh bài viết" tải ảnh,
// cắt cỡ và ghi public/img/blog/<slug>/anh.json (cỡ ảnh, tác giả, giấy phép). Trong bài chèn ảnh N bằng dòng ![mô tả](anh-N).
const IMG_DIR = new URL('../../public/img/blog/', import.meta.url);
export function imageManifest(slug) {
  const f = new URL(`${slug}/anh.json`, IMG_DIR);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}
export const postImages = (slug, anh = [], manifest = imageManifest(slug)) => images(slug, anh, manifest);

// Bản xem trước của nhánh bài nháp (nhap/…) hoặc BLOG_DRAFTS=1: build cả bài nháp (noindex, không vào danh sách)
export const showDrafts = () => process.env.BLOG_DRAFTS === '1' || String(process.env.WORKERS_CI_BRANCH || '').startsWith('nhap/');

let cache, parsed;
export const all = () => (cache ||= parse().filter((p) => !p.draft));
// Thẻ bài cho danh sách: tiêu đề, chuyên mục, ngày, mô tả
// Nhãn và link chuyên mục trên thẻ bài là cụm chủ đề của bài (trang trụ cột), không còn trang chuyên mục riêng.
// eager/big/small ghi rõ false: thẻ nằm trong khối {{#lead}} của view, thiếu khóa thì Mustache lấy eager của bài đầu
// → ảnh nào cũng fetchpriority="high", không lazy. small: ảnh nhỏ cột bên (~104px) chỉ cần bản 480w.
export const card = (p, { small = false } = {}) => ({
  eager: false, big: false, small,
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
    // Không điền mô tả, chuyên mục thì tự lấy từ bài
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
      // Ảnh 1 = thumbnail: danh sách blog, bài liên quan, ảnh chia sẻ link; không hiện trong trang bài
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
      // Các ô {{khóa}} bài dùng: để liệt kê nguồn số liệu ở đầu bài
      html, toc, body,
    };
  });
  parsed = posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'vi'));
  return parsed;
}

// Kiểm tra phần đầu bài; cụm chủ đề (cum) hợp lệ lấy từ content/cum
export const validate = (front, file = '') => rulesValidate(front, file, { cums: cum.all().map((h) => h.slug) });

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
