// Controller: nhận yêu cầu → (gọi model) → chọn view + dữ liệu cho view.
// Không tự tính toán; công thức nằm trong app/models.
import fs from 'node:fs';
import * as xe from '../models/xe.model.js';
import { monthly } from '../models/chiphi.model.js';
import { formatSo, formatVND, formatTr } from '../models/so.js';
import { meta } from './shared.js';
import * as blog from '../models/blog.model.js';
import { site } from '../config.js';

const xang = JSON.parse(fs.readFileSync(new URL('../../data/xang.json', import.meta.url), 'utf8')).ron95;
const EXAMPLE_CAR = 'air-blade-160';
// Vài mẫu xe đại diện mỗi loại để xem nhanh (không phải xếp hạng lượt xem)
const PICKS = ['vision', 'air-blade-160', 'exciter-155-vva', 'wave-alpha-110'];
const fuel30 = (m) => monthly({ kmPerDay: 30, daysPerMonth: 26, l100: m.fuel.l100, fuelPrice: xang.price });

export function home() {
  const cars = xe.withPage();
  const ex = xe.bySlug(EXAMPLE_CAR);
  const rows = [15, 30, 50].map((km) => ({ km, total: monthly({ kmPerDay: km, daysPerMonth: 26, l100: ex.fuel.l100, fuelPrice: xang.price }).total }));
  const max = rows.at(-1).total;
  return {
    view: 'pages/home',
    data: {
      ...meta({ path: '/', ld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: `${site.url}/`, inLanguage: 'vi' }], description: 'Nuôi xe máy mỗi tháng hết bao nhiêu? Tính tiền xăng, gửi xe, bảo dưỡng theo mẫu xe của bạn. Tính trả góp và lãi suất thật. Miễn phí, không cần đăng ký.' }),
      carCount: cars.length,
      example: {
        name: ex.name,
        href: `/xe/${ex.slug}`,
        total: formatSo(rows[1].total),
        rows: rows.map((r) => ({ label: `Đi ${r.km} km/ngày`, value: formatVND(r.total), share: `${((r.total / max) * 100).toFixed(1)}%` })),
        note: `Tiền xăng, 26 ngày/tháng, ${formatSo(ex.fuel.l100, 2)} L/100 km, xăng ${formatVND(xang.price)}/lít${xang.example ? ' (số ví dụ)' : ''}.`,
      },
      tools: [
        { name: 'Chi phí nuôi xe', desc: 'Xăng, gửi xe, nhớt, bảo dưỡng mỗi tháng hết bao nhiêu. So được 2 xe cạnh nhau.', href: '/chi-phi-nuoi-xe', cta: 'Bắt đầu tính', featured: true },
        { name: 'Trả góp xe máy', desc: 'Tiền trả mỗi tháng, tổng lãi và lãi suất thật của gói "0%". So 2 gói cạnh nhau.', href: '/tra-gop-xe-may', cta: 'Tính trả góp' },
        { name: 'So sánh 2 xe', desc: 'Đặt 2 mẫu xe cạnh nhau: giá, xăng, chi phí 3 năm.', status: 'Sắp có' },
      ],
      picks: PICKS.map((s) => xe.bySlug(s)).filter(xe.hasPage).map((m) => ({
        name: m.fullName, href: `/xe/${m.slug}`, cost: `/chi-phi-nuoi-xe?xe=${m.slug}`,
        meta: `${m.typeLabel} · từ ${formatTr(m.price.min)} tr`,
        l100: formatSo(m.fuel.l100, 2), fuel: formatVND(fuel30(m).total),
      })),
      fuelPrice: formatVND(xang.price),
      posts: blog.all().slice(0, 3).map((p) => ({ href: `/blog/${p.slug}`, title: p.title, meta: `${p.categoryLabel} · ${p.minutes} phút đọc` })),
    },
  };
}

export function notFound() {
  return {
    view: 'pages/404',
    data: { ...meta({ title: 'Không tìm thấy trang', path: '/404' }), noindex: true },
  };
}
