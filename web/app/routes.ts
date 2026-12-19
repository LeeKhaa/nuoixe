// Bảng đường dẫn của bản React. Thêm trang: tạo routes/<tên>.tsx (loader + component), thêm 1 dòng ở đây
// và thêm đường dẫn vào MIGRATED ở web/prerender.ts (dựng sẵn HTML cho các trang này).
import { type RouteConfig, route } from '@react-router/dev/routes';

export default [
  route('gioi-thieu', 'routes/gioi-thieu.tsx'),
  route('blog', 'routes/blog-list.tsx', { id: 'blog' }),
  route('blog/trang/:n', 'routes/blog-list.tsx', { id: 'blog-trang' }),
  route('blog/:slug', 'routes/blog-post.tsx'),
  route(':hub', 'routes/cum.tsx'), // trang trụ cột chủ đề
] satisfies RouteConfig;

