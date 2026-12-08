// Ghép view với dữ liệu (dùng Mustache: {{x}} có thoát ký tự, {{{x}}} chèn nguyên HTML).
// View chỉ hiển thị, không chứa công thức. Partial gọi bằng {{> partials/ten}}.
import fs from 'node:fs';
import Mustache from 'mustache';
import { site } from '../config.js';

// Chỉ thoát 5 ký tự nguy hiểm (mặc định Mustache thoát cả / làm link khó đọc)
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
Mustache.escape = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

const VIEWS_DIR = new URL('../views/', import.meta.url);

export function readView(name) {
  return fs.readFileSync(new URL(`${name}.html`, VIEWS_DIR), 'utf8');
}

export function render(view, data, layout = 'layouts/main') {
  const body = Mustache.render(readView(view), data, readView);
  // oldHostsJson: danh sách địa chỉ cũ cho đoạn JS chuyển về tên miền chính (đầu layout)
  return Mustache.render(readView(layout), { ...data, body, oldHostsJson: JSON.stringify(site.oldHosts || []) }, readView);
}
