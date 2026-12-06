// Controller: nhận yêu cầu → (gọi model) → chọn view + dữ liệu cho view.
// Không tự tính toán; công thức nằm trong app/models.
import { ron95, change, nextAdjustment } from '../models/xang.model.js';
import * as moc from '../models/moc.model.js';
import { rollOn } from '../models/lanbanh.model.js';
import fees from '../../data/phi-lan-banh.json' with { type: 'json' };
import * as xe from '../models/xe.model.js';
import { monthly } from '../models/chiphi.model.js';
import { formatSo, formatVND, formatTr } from '../models/so.js';
import { meta, formatDate } from './shared.js';
import { ICONS } from './blog.controller.js';
import { site } from '../config.js';

const EXAMPLE_CAR = 'air-blade-160';
const FEE_CAR = 'vision';
const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const weekday = (iso) => WEEKDAYS[new Date(`${iso.slice(0, 10)}T00:00:00Z`).getUTCDay()];
const fuel30 = (l100, price) => monthly({ kmPerDay: 30, daysPerMonth: 26, l100, fuelPrice: price }).total;

// Khối giá xăng: giá kỳ này, chênh so với kỳ trước, kỳ điều chỉnh tới, ảnh hưởng tới tiền xăng một xe
function fuelBlock(today) {
  const x = ron95();
  const ch = change(x);
  const car = xe.bySlug(EXAMPLE_CAR);
  const next = nextAdjustment(x.effective, today);
  const now = fuel30(car.fuel.l100, x.price);
  const block = {
    price: formatSo(x.price), product: x.product.replace(/\s*\(.*\)/, '').replace('Mức 3', '-III').replace(' -III', '-III'),
    region: x.region.toLowerCase(), example: !!x.example,
    time: x.effective.slice(11, 16), date: formatDate(x.effective.slice(0, 10)), weekday: weekday(x.effective),
    next: next && { iso: next, date: formatDate(next), weekday: weekday(next) },
    source: x.source?.url, carName: car.fullName, monthly: formatVND(now),
  };
  if (ch && ch.diff !== 0) {
    const before = fuel30(car.fuel.l100, ch.previous.price);
    Object.assign(block, {
      dir: ch.diff < 0 ? 'down' : 'up', arrow: ch.diff < 0 ? '▼' : '▲', diff: formatSo(Math.abs(ch.diff)), prevPrice: formatVND(ch.previous.price),
      impact: formatVND(Math.round(Math.abs(now - before) / 100) * 100), impactWord: ch.diff < 0 ? 'giảm' : 'tăng',
    });
  } else if (ch) block.same = formatVND(ch.previous.price);
  return block;
}

// Khối thuế phí khi mua xe mới: bảng theo khu vực + ví dụ một xe
function feesBlock() {
  const car = xe.bySlug(FEE_CAR);
  const kv1 = fees.bienSo.areas.kv1, kv2 = fees.bienSo.areas.kv2;
  const tierText = kv1.tiers.map((t, i) => `${formatVND(t.fee)} (${t.upTo ? `xe đến ${formatTr(t.upTo)} tr` : `trên ${formatTr(kv1.tiers[i - 1].upTo)} tr`})`).join(' · ');
  const ex = (area) => { const r = rollOn(car.price.min, area, fees); return { extra: formatVND(r.extra), total: formatTr(r.total) }; };
  return {
    kv1: kv1.label, kv2: kv2.label, updated: formatDate(fees.updated),
    rate: `${fees.truocBa.rate * 100}% giá xe`,
    plate1: `${formatVND(kv1.tiers[0].fee)} – ${formatVND(kv1.tiers.at(-1).fee)}`, plate2: formatVND(kv2.tiers[0].fee),
    insurance: formatVND(fees.baoHiem.fee), tierText,
    car: { name: car.fullName, price: formatVND(car.price.min), kv1: ex('kv1'), kv2: ex('kv2') },
    sources: [fees.truocBa.source, fees.bienSo.source, fees.baoHiem.source],
  };
}

export function home(today = moc.vnToday()) {
  const cars = xe.withPage().filter((m) => m.status === 'dang-ban');
  return {
    view: 'pages/home',
    data: {
      ...meta({ path: '/', ld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: `${site.url}/`, inLanguage: 'vi' }], description: 'Nuôi xe máy mỗi tháng hết bao nhiêu? Tính tiền xăng, gửi xe, bảo dưỡng theo mẫu xe của bạn. Tính trả góp và lãi suất thật. Miễn phí, không cần đăng ký.' }),
      icons: ICONS,
      fuel: fuelBlock(today),
      fees: feesBlock(),
      milestones: moc.list(today).map((m) => ({ ...m, dateText: formatDate(m.date) })),
      tools: [
        { name: 'Chi phí nuôi xe', desc: 'Xăng, nhớt, bảo dưỡng, gửi xe mỗi tháng. So tối đa 4 xe.', href: '/chi-phi-nuoi-xe', cta: 'Mở công cụ', icon: ICONS['chi-phi'] },
        { name: 'Trả góp xe máy', desc: 'Tiền trả mỗi tháng, tổng lãi, lãi suất thật. So tối đa 3 gói.', href: '/tra-gop-xe-may', cta: 'Mở công cụ', icon: ICONS.calc },
        { name: 'So sánh 2 xe', desc: 'Giá lăn bánh, thông số, tiền xăng đặt cạnh nhau.', href: '/so-sanh-xe', cta: 'Mở công cụ', icon: ICONS.compare },
        { name: 'Giá và ăn xăng các xe', desc: `Bảng ${cars.length} mẫu xe, giá từng phiên bản, thông số.`, href: '/xe', cta: 'Xem bảng xe', icon: ICONS['chon-xe'] },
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
