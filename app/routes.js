// Bảng URL → controller. Đọc file này là biết web có những trang nào.
import * as page from './controllers/page.controller.js';

export const routes = [
  { path: '/', handler: page.home },
];

// Trang lỗi 404 (xuất ra dist/404.html, Cloudflare Pages tự dùng)
export const notFound = page.notFound;
