// Danh sách trang dựng sẵn HTML: lấy từ bảng đường dẫn của bản cũ (app/routes.js), giữ các trang đã chuyển.
// Bài nháp vẫn dựng (link xem trước), giống bản cũ.
import { routes } from '../app/routes.js';

// Trang đã chuyển sang React
export const MIGRATED = [/^\/gioi-thieu$/, /^\/blog(\/.*)?$/, /^\/(chon-xe-may|mua-xe-tra-gop|nuoi-xe-may|luat-xe-may)$/];

export const prerenderPaths = () => (routes as { path: string }[]).map((r) => r.path).filter((p) => MIGRATED.some((re) => re.test(p)));
