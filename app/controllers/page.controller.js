// Controller: nhận yêu cầu → (gọi model) → chọn view + dữ liệu cho view.
// Không tự tính toán; công thức nằm trong app/models.
import { ron95, change, nextAdjustment } from '../models/xang.model.js';
import * as moc from '../models/moc.model.js';
import fees from '../../data/phi-lan-banh.json' with { type: 'json' };
import * as xe from '../models/xe.model.js';
import { formatSo, formatVND, formatTr } from '../models/so.js';
import { meta, formatDate } from './shared.js';
import { ICONS } from './blog.controller.js';
import { site } from '../config.js';

const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const weekday = (iso) => WEEKDAYS[new Date(`${iso.slice(0, 10)}T00:00:00Z`).getUTCDay()];

// Khối giá xăng: giá kỳ này, chênh so với kỳ trước, kỳ điều chỉnh tới
function fuelBlock(today) {
  const x = ron95();
  const ch = change(x);
  const next = nextAdjustment(x.effective, today);
  const block = {
    price: formatSo(x.price), product: x.product.replace(/\s*\(.*\)/, '').replace('Mức 3', '-III').replace(' -III', '-III'),
    region: x.region.toLowerCase(), example: !!x.example,
    time: x.effective.slice(11, 16), date: formatDate(x.effective.slice(0, 10)), weekday: weekday(x.effective),
    next: next && { iso: next, date: formatDate(next), weekday: weekday(next) },
    source: x.source?.url,
  };
  if (ch && ch.diff !== 0) {
    Object.assign(block, {
      dir: ch.diff < 0 ? 'down' : 'up', arrow: ch.diff < 0 ? '▼' : '▲', diff: formatSo(Math.abs(ch.diff)), prevPrice: formatVND(ch.previous.price), word: ch.diff < 0 ? 'giảm' : 'tăng',
    });
  } else if (ch) block.same = formatVND(ch.previous.price);
  return block;
}

// Khối thuế phí khi mua xe mới: bảng theo khu vực
function feesBlock() {
  const kv1 = fees.bienSo.areas.kv1, kv2 = fees.bienSo.areas.kv2;
  const tierText = kv1.tiers.map((t, i) => `${formatVND(t.fee)} (${t.upTo ? `xe đến ${formatTr(t.upTo)} tr` : `trên ${formatTr(kv1.tiers[i - 1].upTo)} tr`})`).join(' · ');
  return {
    kv1: kv1.label, kv2: kv2.label, updated: formatDate(fees.updated),
    rate: `${fees.truocBa.rate * 100}% giá xe`,
    plate1: `${formatVND(kv1.tiers[0].fee)} – ${formatVND(kv1.tiers.at(-1).fee)}`, plate2: formatVND(kv2.tiers[0].fee),
    insurance: formatVND(fees.baoHiem.fee), tierText,
    // Mỗi bậc biển số một dòng: Hà Nội, TP.HCM theo giá xe; tỉnh khác một mức
    plates: kv1.tiers.map((t, i) => ({
      label: t.upTo ? `${i ? `${formatTr(kv1.tiers[i - 1].upTo)}–` : 'đến '}${formatTr(t.upTo)} triệu` : `trên ${formatTr(kv1.tiers[i - 1].upTo)} triệu`,
      fee1: formatVND(t.fee), fee2: formatVND(kv2.tiers[0].fee),
    })),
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
        { name: 'Chi phí nuôi xe', short: 'Chi phí nuôi xe', desc: 'Xăng, nhớt, bảo dưỡng, gửi xe mỗi tháng. So tối đa 4 xe.', href: '/chi-phi-nuoi-xe', cta: 'Mở công cụ', icon: ICONS['chi-phi'] },
        { name: 'Trả góp xe máy', short: 'Trả góp', desc: 'Tiền trả mỗi tháng, tổng lãi, lãi suất thật. So tối đa 3 gói.', href: '/tra-gop-xe-may', cta: 'Mở công cụ', icon: ICONS.calc },
        { name: 'So sánh 2 xe', short: 'So sánh xe', desc: 'Giá lăn bánh, thông số, tiền xăng đặt cạnh nhau.', href: '/so-sanh-xe', cta: 'Mở công cụ', icon: ICONS.compare },
        { name: 'Giá lăn bánh', short: 'Giá lăn bánh', desc: 'Giá xe + trước bạ + biển số + bảo hiểm, từng phiên bản.', href: '/gia-lan-banh', cta: 'Mở công cụ', icon: ICONS.doc },
        { name: 'Tìm xe hợp với bạn', short: 'Tìm xe', desc: 'Theo ngân sách, số km mỗi ngày: 5 xe rẻ nhất sau 3 năm.', href: '/tim-xe', cta: 'Mở công cụ', icon: ICONS.search },
        { name: 'Kiểm định khí thải', short: 'Khí thải', desc: 'Xe bạn phải kiểm định từ khi nào, mức khí thải bao nhiêu.', href: '/kiem-dinh-khi-thai', cta: 'Mở công cụ', icon: ICONS.fuel, desktop: true },
        { name: 'Xe điện hay xe xăng', short: 'Xe điện', desc: 'Tiền sạc ở nhà theo giá điện bậc thang so với tiền xăng.', href: '/xe-dien-hay-xe-xang', cta: 'Mở công cụ', icon: ICONS.bolt, desktop: true },
        { name: 'Phí sang tên xe cũ', short: 'Sang tên', desc: 'Trước bạ 1% theo số năm đã dùng + lệ phí đăng ký.', href: '/phi-sang-ten-xe', cta: 'Mở công cụ', icon: ICONS.swap, desktop: true },
        { name: 'Giá và ăn xăng các xe', short: 'Giá xe máy', desc: `Bảng ${cars.length} mẫu xe, giá từng phiên bản, thông số.`, href: '/xe', cta: 'Xem bảng xe', icon: ICONS['chon-xe'] },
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
