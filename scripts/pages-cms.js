// Tạo .pages.yml cho Pages CMS (app.pagescms.org): form viết bài blog khớp phần đầu YAML của content/blog/*.md.
// Danh sách xe, chuyên mục, công cụ lấy từ model nên luôn khớp site. Chạy: npm run cms (test báo nếu file cũ).
import fs from 'node:fs';
import { stringify } from 'yaml';
import * as xe from '../app/models/xe.model.js';
import { CATEGORIES, TOOLS } from '../app/models/blog.model.js';
import { POST_LIMITS } from '../app/models/blog.check.js';

const FILE = new URL('../.pages.yml', import.meta.url);
const [tMin, tMax] = POST_LIMITS.title;
const [dMin, dMax] = POST_LIMITS.description;

export function config() {
  const cars = xe.all().map((c) => ({ value: c.slug, label: `${c.brand} ${c.name}` }));
  return {
    content: [{
      name: 'blog',
      label: 'Bài viết',
      icon: 'News01',
      type: 'collection',
      path: 'content/blog',
      filename: { template: '{primary}.md', field: 'create' },
      create: { label: 'Viết bài mới' },
      view: {
        fields: ['title', 'date', 'category', 'draft'],
        primary: 'title',
        search: ['title', 'description'],
        default: { sort: 'date', order: 'desc' },
      },
      fields: [
        { name: 'title', label: 'Tiêu đề', type: 'string', required: true,
          description: `${tMin}–${tMax} ký tự. Hiện trên Google và đầu bài.`,
          options: { minlength: tMin, maxlength: tMax } },
        { name: 'description', label: 'Mô tả ngắn', type: 'text', required: true,
          description: `${dMin}–${dMax} ký tự. Dòng mô tả dưới tiêu đề trên Google.`,
          options: { minlength: dMin, maxlength: dMax } },
        { name: 'draft', label: 'Bản nháp', type: 'boolean', default: true,
          description: 'Bật: bài **chưa lên site**. Tắt khi đã đọc lại xong và điền Ngày đọc lại.' },
        { name: 'date', label: 'Ngày đăng', type: 'date', required: true,
          options: { time: true, format: "yyyy-MM-dd'T'HH:mm" } },
        { name: 'reviewed', label: 'Ngày đọc lại', type: 'date', default: '',
          description: 'Ngày bạn đọc kỹ và kiểm tra số trong bài. **Bắt buộc** khi tắt Bản nháp.',
          options: { format: 'yyyy-MM-dd' } },
        { name: 'updated', label: 'Ngày sửa', type: 'date', default: '',
          description: 'Chỉ điền khi sửa nội dung bài đã đăng.',
          options: { time: true, format: "yyyy-MM-dd'T'HH:mm" } },
        { name: 'category', label: 'Chuyên mục', type: 'select', required: true,
          options: { values: Object.entries(CATEGORIES).map(([value, label]) => ({ value, label })) } },
        { name: 'tool', label: 'Công cụ liên quan', type: 'select',
          description: 'Ô công cụ hiện cuối bài.',
          options: { values: Object.entries(TOOLS).map(([value, t]) => ({ value, label: t.title })) } },
        { name: 'cars', label: 'Xe nhắc trong bài', type: 'select',
          description: 'Hiện ô "Xe trong bài" cuối bài.',
          options: { multiple: true, values: cars } },
        { name: 'summary', label: 'Tóm tắt nhanh', type: 'text',
          description: 'Ô trả lời nhanh đầu bài, 1–2 câu. Dùng được ô số như `{{xang.gia}}`.' },
        { name: 'faq', label: 'Hỏi đáp', type: 'object',
          list: { collapsible: { collapsed: true, summary: '{index}. {q}' } },
          fields: [
            { name: 'q', label: 'Câu hỏi', type: 'string', required: true },
            { name: 'a', label: 'Trả lời', type: 'text', required: true },
          ] },
        { name: 'body', label: 'Nội dung', type: 'rich-text',
          description: 'Mỗi phần mở đầu bằng tiêu đề lớn (Heading 2). Số liệu dùng ô số `{{khóa}}`, tra ở trang /bang-so-lieu.',
          options: { media: false, preserve: [{ start: '{{', end: '}}' }] } },
      ],
    }],
    settings: {
      content: { merge: true },
      commit: { templates: { create: 'Blog: thêm {filename}', update: 'Blog: sửa {filename}', delete: 'Blog: xoá {filename}', rename: 'Blog: đổi tên {oldFilename} thành {newFilename}' } },
    },
  };
}

export const text = () => `# Tạo tự động bằng: npm run cms (sửa scripts/pages-cms.js, đừng sửa tay file này)\n${stringify(config(), { lineWidth: 0 })}`;

if (import.meta.url === `file://${process.argv[1]}`) {
  fs.writeFileSync(FILE, text());
  console.log('Đã ghi .pages.yml');
}
