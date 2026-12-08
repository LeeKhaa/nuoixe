// Tạo .pages.yml cho Pages CMS (app.pagescms.org): form viết bài blog khớp phần đầu YAML của content/blog/*.md.
// Chạy: npm run cms (test báo nếu file cũ).
import fs from 'node:fs';
import { stringify } from 'yaml';
import { POST_LIMITS } from '../app/models/blog.check.js';

const FILE = new URL('../.pages.yml', import.meta.url);
const [tMin, tMax] = POST_LIMITS.title;
const [dMin] = POST_LIMITS.description;

export function config() {
  return {
    content: [{
      name: 'blog',
      label: 'Bài viết',
      icon: 'News01',
      type: 'collection',
      path: 'content/blog',
      // Tên file lấy từ tiêu đề; build tự bỏ dấu cho đường dẫn bài
      filename: { template: '{primary}.md', field: false },
      create: { label: 'Viết bài mới' },
      view: {
        fields: ['title', 'date'],
        primary: 'title',
        search: ['title'],
        default: { sort: 'date', order: 'desc' },
      },
      // Chỉ tiêu đề + nội dung. Mô tả, chuyên mục build tự lấy từ bài (blog.model.js);
      // các trường khác của bài cũ vẫn giữ nhờ settings.content.merge.
      fields: [
        { name: 'title', label: 'Tiêu đề', type: 'string', required: true,
          description: `${tMin}–${tMax} ký tự.`,
          options: { minlength: tMin, maxlength: tMax } },
        { name: 'date', label: 'Ngày đăng', type: 'date', hidden: true,
          options: { time: true, format: "yyyy-MM-dd'T'HH:mm" } },
        { name: 'body', label: 'Nội dung', type: 'rich-text', required: true,
          description: `Đoạn đầu (trước mục đầu tiên) dùng làm mô tả trên Google, viết ít nhất ${dMin} ký tự. Chia mục bằng Heading 2. Số liệu dùng ô \`{{khóa}}\`, tra ở trang /bang-so-lieu.`,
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
