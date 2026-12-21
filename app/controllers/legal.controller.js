// Trang Giới thiệu, Liên hệ, Chính sách bảo mật, Điều khoản. Nội dung nằm trong view; controller đưa số liệu thật vào.
import * as xe from '../models/xe.model.js';
import { site } from '../config.js';
import { meta, formatDate, organizationLd } from './shared.js';

export const EFFECTIVE = '2026-12-11'; // ngày hiệu lực của chính sách và điều khoản

const page = (view, path, title, description, extra = {}, ld = []) => ({
  view,
  data: {
    ...meta({ title, description, path, current: path, crumbs: [{ name: title, path }], ld }),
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

// Câu hỏi về chính web (Google hay nhầm với trang tên gần giống): hiện cuối trang Giới thiệu + FAQPage
const hoiDap = () => {
  const host = new URL(site.url).hostname;
  const fb = site.facebookUrl && site.facebookUrl.replace(/^https?:\/\/(www\.)?/, '');
  return [
    { q: 'Cẩm Nang Xe Việt là trang gì?', a: `${site.name} (${host}) là ${site.about}.` },
    { q: `${site.name} có phải camnangxe.com không?`, a: `Không. ${site.name} chỉ có một địa chỉ là ${host}, không liên quan tới các trang có tên gần giống như camnangxe.com.${fb ? ` Trang Facebook chính thức là ${fb}.` : ''}` },
    { q: `Dùng ${site.name} có mất phí không?`, a: 'Không. Mọi công cụ tính, bộ đề thi thử và bài viết đều miễn phí, không cần đăng ký tài khoản.' },
    { q: `Số liệu trên ${site.name} lấy từ đâu?`, a: 'Từ trang chính thức của hãng xe, Petrolimex (giá xăng), văn bản luật (mức phạt, lệ phí) và báo uy tín. Mỗi trang ghi nguồn và ngày cập nhật; số nào chưa có nguồn thì để trống.' },
    ...(site.contactEmail ? [{ q: `Liên hệ ${site.name} bằng cách nào?`, a: `Gửi email tới ${site.contactEmail}${fb ? ` hoặc nhắn trang Facebook ${fb}` : ''}. Thường trả lời trong 1–3 ngày làm việc.` }] : []),
  ];
};

export const gioiThieu = () => {
  const cars = xe.withPage();
  const hosts = [...new Set(cars.flatMap((c) => c.sources.map((s) => new URL(s.url).hostname.replace(/^www\./, ''))))];
  const faq = hoiDap();
  const ld = [
    { '@context': 'https://schema.org', '@type': 'AboutPage', '@id': `${site.url}/gioi-thieu#trang`, url: `${site.url}/gioi-thieu`, name: `Giới thiệu ${site.name}`,
      inLanguage: 'vi', isPartOf: { '@id': `${site.url}/#website` }, about: { '@id': `${site.url}/#organization` }, mainEntity: organizationLd({ full: true }) },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];
  return page('pages/gioi-thieu', '/gioi-thieu', 'Giới thiệu', 'Cẩm Nang Xe Việt (camnangxeviet.com) là trang gì, ai làm, số liệu lấy từ đâu. Công cụ tính chi phí nuôi xe, trả góp, giá xăng, mức phạt, thi bằng lái miễn phí.', {
    carCount: cars.length,
    verifiedCount: cars.filter((c) => c.verified).length,
    hosts: hosts.join(', '),
    host: new URL(site.url).hostname,
    faq,
  }, ld);
};
export const lienHe = () => page('pages/lien-he', '/lien-he', 'Liên hệ', 'Liên hệ Cẩm Nang Xe Việt để báo số liệu sai, công cụ tính chưa đúng, đề nghị thêm mẫu xe, hợp tác, bản quyền nội dung. Thường trả lời trong 1–3 ngày làm việc.');
export const baoMat = () => page('pages/bao-mat', '/chinh-sach-bao-mat', 'Chính sách bảo mật', 'Cẩm Nang Xe Việt thu thập dữ liệu gì, lưu ở đâu và bạn kiểm soát thế nào: số nhập vào công cụ, dữ liệu khi truy cập, cookie quảng cáo, câu hỏi gửi trợ lý.');
export const dieuKhoan = () => page('pages/dieu-khoan', '/dieu-khoan', 'Điều khoản sử dụng', 'Điều khoản sử dụng Cẩm Nang Xe Việt: số liệu chỉ để tham khảo, không phải lời khuyên tài chính, giới hạn trách nhiệm, liên kết tiếp thị và bản quyền nội dung.');
