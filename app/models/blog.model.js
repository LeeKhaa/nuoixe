// Model blog: đọc content/blog/*.md (phần đầu YAML + Markdown), điền số, đổi sang HTML, lấy mục lục.
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { Marked } from 'marked';
import { numbers, fill } from './blog.numbers.js';

const DIR = new URL('../../content/blog/', import.meta.url);
const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
export const CATEGORIES = { 'chi-phi': 'Chi phí', 'tra-gop': 'Trả góp', 'chon-xe': 'Chọn xe' };
export const TOOLS = {
  '/chi-phi-nuoi-xe': { title: 'Tính chi phí nuôi xe', desc: 'So tối đa 4 xe, tiền xăng, nhớt, gửi xe mỗi tháng' },
  '/tra-gop-xe-may': { title: 'Tính trả góp xe máy', desc: 'So tối đa 3 gói, ra lãi suất thật' },
  '/xe': { title: 'Giá và mức ăn xăng các xe', desc: 'Giá niêm yết hãng, mức ăn xăng, bình xăng' },
};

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
export const card = (p) => ({
  href: `/blog/${p.slug}`, title: p.title, categoryLabel: p.categoryLabel,
  dateText: p.date.slice(0, 10).split('-').reverse().join('/'), date: p.date.slice(0, 10), description: p.description,
});
// Bài liên quan: cùng công cụ trước, rồi cùng chuyên mục; mới nhất trước
export function related({ tool = null, category = null, exclude = null } = {}, n = 3) {
  const list = all().filter((p) => p.slug !== exclude);
  const score = (p) => (tool && p.tool?.href === tool ? 2 : 0) + (category && p.category === category ? 1 : 0);
  return list.filter((p) => score(p) > 0).sort((a, b) => score(b) - score(a)).slice(0, n).map(card);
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
    const { html, toc } = render(body);
    return {
      ...front,
      slug: slugify(f.replace(/\.md$/, '')),
      date: String(front.date),
      updated: String(front.updated || front.date),
      categoryLabel: CATEGORIES[front.category],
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
