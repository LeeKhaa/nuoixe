// Cụm chủ đề (trang trụ cột): mỗi cụm là một trang tổng quan gom công cụ + bài blog cùng chủ đề.
// Nội dung trang ở content/cum/<slug>.md (phần đầu YAML + Markdown), URL là /<slug>.
// Bài blog vào cụm theo chuyên mục (CATEGORY_HUB), hoặc ghi `cum: <slug>` ở phần đầu bài để chọn cụm khác.
// Trang công cụ vào cụm theo danh sách `tools` của cụm: đường dẫn (breadcrumb) của công cụ có thêm cấp cụm.
import fs from 'node:fs';
import { parse as parseYaml } from 'yaml';

const DIR = new URL('../../content/cum/', import.meta.url);

// Thứ tự hiện trên trang chủ, blog, chân trang
export const ORDER = ['chon-xe-may', 'mua-xe-tra-gop', 'nuoi-xe-may', 'luat-xe-may', 'o-to', 'thi-bang-lai'];

// Chuyên mục blog → cụm mặc định
export const CATEGORY_HUB = {
  'chon-xe': 'chon-xe-may',
  'tra-gop': 'mua-xe-tra-gop',
  'chi-phi': 'nuoi-xe-may',
  'kien-thuc': 'nuoi-xe-may',
  'luat-xe': 'luat-xe-may',
  'o-to': 'o-to',
};

// Cụm có sẵn trang riêng (không sinh từ content/cum): thi bằng lái dùng trang chọn hạng bằng, ô tô dùng bảng giá ô tô
const BUILT_IN = {
  'o-to': {
    slug: 'o-to', path: '/o-to', short: 'Ô tô', builtIn: true,
    lead: 'Bảng giá, lăn bánh, trả góp, chi phí nuôi và thông số ô tô đang bán ở Việt Nam.',
    tools: ['/o-to', '/tim-o-to', '/gia-lan-banh-o-to', '/tra-gop-o-to', '/chi-phi-nuoi-o-to', '/so-sanh-o-to'],
  },
  'thi-bang-lai': {
    slug: 'thi-bang-lai', path: '/thi-bang-lai', short: 'Thi bằng lái', builtIn: true,
    lead: 'Thi thử đề như thi thật, học theo chương, mẹo nhớ và lệ phí thi bằng lái mọi hạng.',
    tools: ['/thi-bang-lai', '/thi-bang-lai-xe-may', '/thi-bang-lai-mo-to-b1', '/thi-bang-lai-o-to', '/le-phi-thi-bang-lai'],
  },
};

let cache;
export function all() {
  if (cache) return cache;
  const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith('.md') && !f.startsWith('_')) : [];
  const hubs = files.map((f) => {
    const raw = fs.readFileSync(new URL(f, DIR), 'utf8');
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) throw new Error(`content/cum/${f}: thiếu phần đầu --- ... ---`);
    const front = parseYaml(m[1]) || {};
    const slug = f.replace(/\.md$/, '');
    const errors = validate(front, slug);
    if (errors.length) throw new Error(errors.join('\n'));
    return { ...front, slug, path: `/${slug}`, tools: front.tools || [], related: front.related || [], hoi: front.hoi || [], body: m[2] };
  });
  const bySlug = Object.fromEntries([...hubs.map((h) => [h.slug, h]), ...Object.entries(BUILT_IN)]);
  cache = ORDER.filter((s) => bySlug[s]).map((s) => bySlug[s]).concat(hubs.filter((h) => !ORDER.includes(h.slug)));
  return cache;
}

export function validate(front, slug) {
  const e = [];
  const f = `content/cum/${slug}.md`;
  for (const k of ['title', 'h1', 'short', 'description', 'lead']) if (!front[k]) e.push(`${f}: thiếu ${k}`);
  if (front.title && front.title.length > 70) e.push(`${f}: title dài quá 70 ký tự`);
  if (front.description && (front.description.length < 80 || front.description.length > 175)) e.push(`${f}: description nên 80–175 ký tự (đang ${front.description.length})`);
  if (!Array.isArray(front.tools) || !front.tools.length) e.push(`${f}: cần danh sách tools (công cụ của cụm)`);
  for (const q of front.hoi || []) if (!q.q || !q.a || !q.link) e.push(`${f}: mỗi mục hoi cần q, a, link`);
  return e;
}

export const bySlug = (slug) => all().find((h) => h.slug === slug) || null;
// Cụm sinh trang từ content/cum (không gồm cụm có trang sẵn)
export const pages = () => all().filter((h) => !h.builtIn);

// Cụm của một bài blog: `cum:` trong phần đầu bài, không có thì theo chuyên mục
export function ofPost(front) {
  const slug = front.cum || CATEGORY_HUB[front.category];
  return bySlug(slug);
}
export const validCum = (slug) => !!bySlug(slug);

// Cụm chứa trang công cụ (theo đường dẫn); không thuộc cụm nào → null
export function ofTool(path) {
  return all().find((h) => !h.builtIn && h.tools.includes(path)) || null;
}
