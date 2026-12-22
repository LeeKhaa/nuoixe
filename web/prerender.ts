// Danh sách trang dựng sẵn HTML: lấy từ bảng đường dẫn của bản cũ (app/routes.js), giữ các trang đã chuyển.
// Bài nháp vẫn dựng (link xem trước), giống bản cũ.
import { routes } from '../app/routes.js';

// Trang đã chuyển sang React
export const MIGRATED = [/^\/$/, /^\/bang-so-lieu$/, /^\/thi-bang-lai(-[a-z0-9-]+)?(\/.*)?$/, /^\/(gioi-thieu|lien-he|chinh-sach-bao-mat|dieu-khoan|le-phi-thi-bang-lai|gia-xang|muc-phat-xe-may|muc-phat-o-to|kiem-dinh-khi-thai|phi-sang-ten-xe|xe-dien-hay-xe-xang|tim-xe|so-sanh-xe|chi-phi-nuoi-xe|tra-gop-xe-may)$/, /^\/gia-lan-banh(\/.*)?$/, /^\/blog(\/.*)?$/, /^\/xe(\/.*)?$/, /^\/(chon-xe-may|mua-xe-tra-gop|nuoi-xe-may|luat-xe-may)$/];

// Trang chỉ có ở bản React (không có bản cũ để so)
export const REACT_ONLY: string[] = [];
// /admin, /404 không nằm trong app/routes.js (bản cũ dựng riêng)
export const prerenderPaths = () => [...(routes as { path: string }[]).map((r) => r.path).filter((p) => MIGRATED.some((re) => re.test(p))), '/admin', '/404', ...REACT_ONLY];
