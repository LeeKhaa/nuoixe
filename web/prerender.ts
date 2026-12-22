// Danh sách trang dựng sẵn HTML: mọi đường dẫn trong app/routes.js (bài nháp vẫn dựng để có link xem trước),
// cộng /admin và /404 (không nằm trong app/routes.js).
import { routes } from '../app/routes.js';

export const prerenderPaths = () => [...(routes as { path: string }[]).map((r) => r.path), '/admin', '/404'];
