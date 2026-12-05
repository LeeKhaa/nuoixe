// Controller: nhận yêu cầu → (gọi model) → chọn view + dữ liệu cho view.
// Không tự tính toán; công thức nằm trong app/models.
import * as xe from '../models/xe.model.js';
import { meta } from './shared.js';

export function home() {
  return {
    view: 'pages/home',
    data: {
      ...meta({ path: '/', description: 'Nuôi xe máy mỗi tháng hết bao nhiêu? Tính tiền xăng, gửi xe, bảo dưỡng theo mẫu xe của bạn. Tính trả góp và lãi suất thật. Miễn phí, không cần đăng ký.' }),
      carCount: xe.onSale().length,
      tools: [
        { name: 'Chi phí nuôi xe', desc: 'Xăng, gửi xe, nhớt, bảo dưỡng mỗi tháng hết bao nhiêu. So được 2 xe cạnh nhau.', href: '/chi-phi-nuoi-xe', featured: true },
        { name: 'Trả góp xe máy', desc: 'Tiền trả mỗi tháng, tổng lãi và lãi suất thật của gói trả góp. So 2 phương án cạnh nhau.', href: '/tra-gop-xe-may' },
        { name: 'So sánh 2 xe', desc: 'Đặt 2 mẫu xe cạnh nhau: giá, xăng, chi phí 3 năm.', status: 'Sắp có' },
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
