// Controller: nhận yêu cầu → (gọi model) → chọn view + dữ liệu cho view.
// Không tự tính toán; công thức nằm trong app/models.
import * as blog from '../models/blog.model.js';
import { ron95, change, nextAdjustment } from '../models/xang.model.js';
import { fuelMonthly } from '../models/chiphi.model.js';
import * as moc from '../models/moc.model.js';
import fees from '../../data/phi-lan-banh.json' with { type: 'json' };
import * as xe from '../models/xe.model.js';
import { formatSo, formatVND, formatTr } from '../models/so.js';
import { meta, formatDate, organizationLd, ORG_ID } from './shared.js';
import { ICONS, hubIcon } from './blog.controller.js';
import * as cum from '../models/cum.model.js';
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
  // Giá từng vùng kèm chênh so với kỳ trước của chính vùng đó
  const region = (label, now, before) => {
    const r = { label, price: formatSo(now) };
    if (!Number.isFinite(now)) return null;
    if (!Number.isFinite(before)) return r;
    const d = now - before;
    if (d === 0) return { ...r, same: true, prevPrice: formatVND(before) };
    return { ...r, dir: d < 0 ? 'down' : 'up', arrow: d < 0 ? '▼' : '▲', word: d < 0 ? 'giảm' : 'tăng', diff: formatSo(Math.abs(d)), prevPrice: formatVND(before) };
  };
  block.regions = [region('Vùng 1', x.price, ch?.previous.price), region('Vùng 2', x.priceRegion2, ch?.previous.priceRegion2)].filter(Boolean);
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
    plate1: `từ ${formatVND(kv1.tiers[0].fee)} đến ${formatVND(kv1.tiers.at(-1).fee)}`, plate2: formatVND(kv2.tiers[0].fee),
    insurance: formatVND(fees.baoHiem.fee), tierText,
    // Mỗi bậc biển số một dòng: Hà Nội, TP.HCM theo giá xe; tỉnh khác một mức
    plates: kv1.tiers.map((t, i) => ({
      label: t.upTo ? `${i ? `${formatTr(kv1.tiers[i - 1].upTo)}–` : 'đến '}${formatTr(t.upTo)} triệu` : `trên ${formatTr(kv1.tiers[i - 1].upTo)} triệu`,
      fee1: formatVND(t.fee), fee2: formatVND(kv2.tiers[0].fee),
    })),
    sources: [fees.truocBa.source, fees.bienSo.source, fees.baoHiem.source],
  };
}

// Khung Tính nhanh tiền xăng: danh sách xe theo hãng + số tính sẵn cho xe, quãng đường mặc định
// (trang tĩnh vẫn có số khi chưa chạy JS; home.js tính lại bằng cùng model khi người dùng đổi).
const QUICK_CAR = 'air-blade-160', QUICK_KM = 30, QUICK_DAYS = 26;
export function quickBlock(cars, fuelPrice = ron95().price) {
  const pick = cars.find((m) => m.slug === QUICK_CAR) || cars[0];
  const r = fuelMonthly({ kmPerDay: QUICK_KM, daysPerMonth: QUICK_DAYS, l100: pick.fuel.l100, fuelPrice });
  return {
    km: QUICK_KM, days: QUICK_DAYS, price: fuelPrice,
    brands: [...new Set(cars.map((m) => m.brand))].sort().map((brand) => ({
      brand,
      cars: cars.filter((m) => m.brand === brand).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
        .map((m) => ({ slug: m.slug, name: m.name, l100: m.fuel.l100, selected: m === pick })),
    })),
    monthly: formatSo(Math.round(r.cost)), yearly: formatVND(r.cost * 12),
    litres: `${formatSo(r.litres, 1)} lít`, perKm: formatVND((pick.fuel.l100 / 100) * fuelPrice),
  };
}

export function home(today = moc.vnToday()) {
  const cars = xe.withPage().filter((m) => m.status === 'dang-ban');
  const page = {
    view: 'pages/home',
    data: {
      ...meta({ path: '/', ld: [{ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', '@id': `${site.url}/#website`, name: site.name, url: `${site.url}/`, publisher: { '@id': ORG_ID }, inLanguage: 'vi' }, organizationLd()] }], description: 'Nuôi xe máy mỗi tháng hết bao nhiêu? Tính tiền xăng, gửi xe, bảo dưỡng theo mẫu xe của bạn. Tính trả góp và lãi suất thật. Miễn phí, không cần đăng ký.' }),
      icons: ICONS,
      fuel: fuelBlock(today),
      quick: quickBlock(cars),
      fees: feesBlock(),
      posts: blog.all().slice(0, 6).map(blog.card),
      // Cẩm nang theo chủ đề: link tới các trang trụ cột
      cumHubs: cum.all().map((h) => ({ href: h.path, label: h.h1 || h.short, lead: h.lead, icon: hubIcon(h.slug) })),
      milestones: moc.list(today).map((m) => ({ ...m, dateText: formatDate(m.date) })),
      tools: [
        { name: 'Trả góp xe máy', short: 'Trả góp', desc: 'Tiền trả mỗi tháng, tổng lãi, lãi thật', href: '/tra-gop-xe-may', icon: ICONS.calc },
        { name: 'So sánh 2 xe', short: 'So sánh xe', desc: 'Giá lăn bánh, thông số, tiền xăng', href: '/so-sanh-xe', icon: ICONS.compare },
        { name: 'Giá lăn bánh', short: 'Giá lăn bánh', desc: 'Giá xe + trước bạ + biển số + bảo hiểm', href: '/gia-lan-banh', icon: ICONS.doc },
        { name: 'Tìm xe hợp với bạn', short: 'Tìm xe', desc: '5 xe rẻ nhất sau 3 năm theo ngân sách', href: '/tim-xe', icon: ICONS.search },
        { name: 'Kiểm định khí thải', short: 'Khí thải', desc: 'Khi nào phải kiểm định, mức nào', href: '/kiem-dinh-khi-thai', icon: ICONS.fuel },
        { name: 'Xe điện hay xe xăng', short: 'Xe điện', desc: 'Tiền sạc theo giá điện bậc thang', href: '/xe-dien-hay-xe-xang', icon: ICONS.bolt },
        { name: 'Phí sang tên xe cũ', short: 'Sang tên', desc: 'Trước bạ 1% + lệ phí đăng ký', href: '/phi-sang-ten-xe', icon: ICONS.swap },
        { name: 'Giá và ăn xăng các xe', short: 'Giá xe máy', desc: `Bảng ${cars.length} xe, giá từng phiên bản`, href: '/xe', icon: ICONS['chon-xe'] },
      ],
    },
  };
  return page;
}

export function notFound() {
  return {
    view: 'pages/404',
    data: { ...meta({ title: 'Không tìm thấy trang', path: '/404' }), noindex: true },
  };
}
