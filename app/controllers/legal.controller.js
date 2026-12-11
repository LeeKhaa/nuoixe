// Trang Giới thiệu, Liên hệ, Chính sách bảo mật, Điều khoản. Nội dung nằm trong view; controller đưa số liệu thật vào.
import * as xe from '../models/xe.model.js';
import { site } from '../config.js';
import { meta, formatDate } from './shared.js';

export const EFFECTIVE = '2026-12-11'; // ngày hiệu lực của chính sách và điều khoản

const page = (view, path, title, description, extra = {}) => ({
  view,
  data: {
    ...meta({ title, description, path, current: path, crumbs: [{ name: title, path }] }),
    effective: formatDate(EFFECTIVE),
    contactEmail: site.contactEmail,
    issuesUrl: site.issuesUrl,
    facebookUrl: site.facebookUrl,
    analytics: !!site.analyticsToken,
    ads: !!site.adsenseClient,
    owner: site.owner,
    ...extra,
  },
});

export const gioiThieu = () => {
  const cars = xe.withPage();
  const hosts = [...new Set(cars.flatMap((c) => c.sources.map((s) => new URL(s.url).hostname.replace(/^www\./, ''))))];
  return page('pages/gioi-thieu', '/gioi-thieu', 'Giới thiệu', 'Cẩm Nang Xe Việt là gì, số liệu lấy từ đâu và được tính như thế nào.', {
    carCount: cars.length,
    verifiedCount: cars.filter((c) => c.verified).length,
    hosts: hosts.join(', '),
  });
};
export const lienHe = () => page('pages/lien-he', '/lien-he', 'Liên hệ', 'Góp ý, báo số liệu sai cho Cẩm Nang Xe Việt.');
export const baoMat = () => page('pages/bao-mat', '/chinh-sach-bao-mat', 'Chính sách bảo mật', 'Cẩm Nang Xe Việt thu thập dữ liệu gì, lưu ở đâu và bạn kiểm soát thế nào.');
export const dieuKhoan = () => page('pages/dieu-khoan', '/dieu-khoan', 'Điều khoản sử dụng', 'Điều khoản sử dụng Cẩm Nang Xe Việt, giới hạn trách nhiệm và ghi chú về liên kết tiếp thị.');
