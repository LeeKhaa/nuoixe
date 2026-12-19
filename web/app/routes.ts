// Bảng đường dẫn của bản React. Thêm trang: tạo routes/<tên>.tsx (loader + component) rồi thêm 1 dòng ở đây.
import { type RouteConfig, route } from '@react-router/dev/routes';

export default [
  route('gioi-thieu', 'routes/gioi-thieu.tsx'),
] satisfies RouteConfig;

// Trang dựng sẵn HTML lúc build
export const prerenderPaths = ['/gioi-thieu'];
