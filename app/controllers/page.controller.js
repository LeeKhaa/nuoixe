// Controller: nhận yêu cầu → (gọi model) → chọn view + dữ liệu cho view.
// Không tự tính toán; công thức nằm trong app/models.
import { site } from '../config.js';
import * as xe from '../models/xe.model.js';

// 2026-12-05 → 05/12/2026
const formatDate = (iso) => iso.split('-').reverse().join('/');

function meta({ title, description, path }) {
  return {
    site,
    pageTitle: title ? `${title} – ${site.name}` : `${site.name} – ${site.tagline}`,
    description: description || site.tagline,
    canonical: site.url + path,
    path,
    nav: [], // thêm mục khi trang công cụ ra đời: { label, href, current }
    dataUpdated: formatDate(xe.updated()),
  };
}

export function home() {
  return {
    view: 'pages/home',
    data: {
      ...meta({ path: '/', description: 'Nuôi xe máy mỗi tháng hết bao nhiêu? Trả góp mỗi tháng bao nhiêu, lãi thật là bao nhiêu? Công cụ tính miễn phí, sắp ra mắt.' }),
      carCount: xe.onSale().length,
      tools: [
        { name: 'Chi phí nuôi xe', desc: 'Nhập quãng đường, mức ăn xăng, giá xăng, gửi xe, bảo dưỡng — ra chi phí mỗi tháng và mỗi năm. So được 2 xe cạnh nhau.', status: 'Sắp có' },
        { name: 'Trả góp xe máy', desc: 'Tiền trả mỗi tháng, tổng lãi và lãi suất thật của gói trả góp. So 2 phương án cạnh nhau.', status: 'Sắp có' },
      ],
    },
  };
}

export function notFound() {
  return {
    view: 'pages/404',
    data: { ...meta({ title: 'Không tìm thấy trang', path: '/404' }), noindex: true },
  };
}
