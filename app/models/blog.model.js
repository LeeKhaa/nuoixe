// Model blog: đọc content/blog/*.md (phần đầu YAML + Markdown), điền số, đổi sang HTML, lấy mục lục.
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { Marked } from 'marked';
import { numbers, fill } from './blog.numbers.js';

const DIR = new URL('../../content/blog/', import.meta.url);
export const CATEGORIES = { 'chi-phi': 'Chi phí', 'tra-gop': 'Trả góp', 'chon-xe': 'Chọn xe' };
const TOOLS = {
  '/chi-phi-nuoi-xe': { title: 'Tính chi phí nuôi xe của bạn', desc: 'Chọn xe, nhập quãng đường. Có cả gửi xe, nhớt, bảo dưỡng.' },
  '/tra-gop-xe-may': { title: 'So 2 gói trả góp của bạn', desc: 'Nhập giá xe và điều kiện từng gói, xem lãi suất thật.' },
  '/xe': { title: 'Xem giá và mức ăn xăng các mẫu xe', desc: 'Bảng so giá đề xuất, mức ăn xăng, bình xăng.' },
};

// "Lãi phẳng tính thế nào?" → "lai-phang-tinh-the-nao"
export const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd')
  .toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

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
export const drafts = () => (showDrafts() ? parse().filter((p) => p.draft) : []);

function parse() {
  if (parsed) return parsed;
  const nums = numbers();
  const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith('.md') && !f.startsWith('_')) : [];
  const posts = files.map((f) => {
    const raw = fs.readFileSync(new URL(f, DIR), 'utf8');
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) throw new Error(`${f}: thiếu phần đầu --- ... ---`);
    const front = parseYaml(fill(m[1], nums, f));
    const body = fill(m[2], nums, f);
    const errors = validate(front, f);
    if (errors.length) throw new Error(errors.join('\n'));
    const { html, toc } = render(body);
    const words = body.replace(/[#*|`>\-[\]()]/g, ' ').split(/\s+/).filter(Boolean).length;
    return {
      ...front,
      slug: f.replace(/\.md$/, ''),
      date: String(front.date),
      updated: String(front.updated || front.date),
      categoryLabel: CATEGORIES[front.category],
      tool: front.tool ? { href: front.tool, ...TOOLS[front.tool] } : null,
      faq: front.faq || [],
      cars: front.cars || [],
      html, toc,
      minutes: Math.max(1, Math.round(words / 200)),
    };
  });
  parsed = posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'vi'));
  return parsed;
}

export function validate(front, file = '') {
  const e = [];
  if (!front.title) e.push(`${file}: thiếu title`);
  if (!front.description || front.description.length < 50) e.push(`${file}: description cần ≥ 50 ký tự`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(front.date || ''))) e.push(`${file}: date phải dạng YYYY-MM-DD`);
  if (!CATEGORIES[front.category]) e.push(`${file}: category phải là ${Object.keys(CATEGORIES).join(', ')}`);
  if (front.tool && !TOOLS[front.tool]) e.push(`${file}: tool "${front.tool}" không có`);
  // Bài lên site phải có người duyệt (PLAN A6). Bài nháp AI: draft: true, duyệt xong thêm reviewed và bỏ draft.
  if (!front.draft && !/^\d{4}-\d{2}-\d{2}$/.test(String(front.reviewed || ''))) e.push(`${file}: chưa duyệt. Đọc kỹ bài rồi thêm "reviewed: YYYY-MM-DD", hoặc để "draft: true"`);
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

// Bài liên quan: cùng chuyên mục trước, rồi bài mới nhất
export function related(post, n = 3) {
  return all().filter((p) => p.slug !== post.slug)
    .sort((a, b) => (b.category === post.category) - (a.category === post.category) || b.date.localeCompare(a.date))
    .slice(0, n);
}
