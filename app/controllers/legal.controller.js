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
  return page('pages/gioi-thieu', '/gioi-thieu', 'Giới thiệu', 'Cẩm Nang Xe Việt là gì, ai làm, số liệu giá xe, lệ phí, mức phạt lấy từ nguồn nào và được tính như thế nào. Web độc lập, mọi công cụ tính đều miễn phí.', {
    carCount: cars.length,
    verifiedCount: cars.filter((c) => c.verified).length,
    hosts: hosts.join(', '),
  });
};
export const lienHe = () => page('pages/lien-he', '/lien-he', 'Liên hệ', 'Liên hệ Cẩm Nang Xe Việt để báo số liệu sai, công cụ tính chưa đúng, đề nghị thêm mẫu xe, hợp tác, bản quyền nội dung. Thường trả lời trong 1–3 ngày làm việc.');
export const baoMat = () => page('pages/bao-mat', '/chinh-sach-bao-mat', 'Chính sách bảo mật', 'Cẩm Nang Xe Việt thu thập dữ liệu gì, lưu ở đâu và bạn kiểm soát thế nào: số nhập vào công cụ, dữ liệu khi truy cập, cookie quảng cáo, câu hỏi gửi trợ lý.');
export const dieuKhoan = () => page('pages/dieu-khoan', '/dieu-khoan', 'Điều khoản sử dụng', 'Điều khoản sử dụng Cẩm Nang Xe Việt: số liệu chỉ để tham khảo, không phải lời khuyên tài chính, giới hạn trách nhiệm, liên kết tiếp thị và bản quyền nội dung.');
