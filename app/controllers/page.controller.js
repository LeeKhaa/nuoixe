// Controller: nhận yêu cầu → (gọi model) → chọn view + dữ liệu cho view.
// Không tự tính toán; công thức nằm trong app/models.
import * as blog from '../models/blog.model.js';
import { ron95, change, nextAdjustment } from '../models/xang.model.js';
import { fuelMonthly } from '../models/chiphi.model.js';
import * as moc from '../models/moc.model.js';
import fees from '../../data/phi-lan-banh.json' with { type: 'json' };
import * as xe from '../models/xe.model.js';
import { formatSo, formatVND, formatTr } from '../models/so.js';
import { meta, formatDate, organizationLd, websiteLd } from './shared.js';
import { ICONS } from './blog.controller.js';
import * as oto from '../models/oto.model.js';
import * as cum from '../models/cum.model.js';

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

// Bài mới: 1 bài lớn có ảnh + danh sách dòng các bài kế tiếp
function postsBlock() {
  const all = blog.all();
  const lead = all[0] && { ...blog.card(all[0]), eager: true, big: true };
  // Trang chủ chỉ hiện 8 bài mới nhất (1 bài lớn, hàng 3 bài vừa, 4 bài nhỏ); còn lại ở /blog
  return { lead, pair: all.slice(1, 4).map((p) => blog.card(p)), side: all.slice(4, 8).map((p) => blog.card(p, { small: true })) };
}

// Cẩm nang theo chủ đề: mỗi cụm 3 bài mới nhất thật sự có trên web
function topicsBlock() {
  const all = blog.all();
  return cum.all().map((h) => {
    const ps = all.filter((p) => p.hub.slug === h.slug);
    return { label: h.short, href: h.path, posts: ps.slice(0, 3).map((p) => ({ href: `/blog/${p.slug}`, title: p.title })) };
  });
}

// Mốc quy định: 2 mốc vừa áp dụng gần nhất + các mốc sắp tới, tối đa 5 dòng
function milestonesBlock(today) {
  const list = moc.list(today).map((m) => ({ ...m, dateText: formatDate(m.date) }));
  const done = list.filter((m) => m.done), next = list.filter((m) => !m.done);
  const pick = [...done.slice(-2), ...next].slice(0, 5);
  return pick.length ? pick : list.slice(-5);
}

export function home(today = moc.vnToday()) {
  const cars = xe.withPage().filter((m) => m.status === 'dang-ban');
  const page = {
    view: 'pages/home',
    data: {
      ...meta({ path: '/', ld: [{ '@context': 'https://schema.org', '@graph': [websiteLd(), organizationLd({ full: true })] }], description: 'Nuôi xe máy mỗi tháng hết bao nhiêu? Tính tiền xăng, gửi xe, bảo dưỡng theo mẫu xe của bạn. Tính trả góp và lãi suất thật. Miễn phí, không cần đăng ký.' }),
      icons: ICONS,
      fuel: fuelBlock(today),
      quick: quickBlock(cars),
      fees: feesBlock(),
      ...postsBlock(),
      topics: topicsBlock(),
      milestones: milestonesBlock(today),
      // Máy tính: danh sách chữ chia nhóm (tên đầy đủ + ghi chú)
      toolGroups: [
        { title: 'Tính tiền', items: [
          { name: 'Chi phí nuôi xe', note: 'so tối đa 4 xe', href: '/chi-phi-nuoi-xe' },
          { name: 'Trả góp xe máy', note: 'tiền mỗi tháng, lãi thật', href: '/tra-gop-xe-may' },
          { name: 'Xe điện hay xe xăng', note: 'giá điện bậc thang', href: '/xe-dien-hay-xe-xang' },
          { name: 'Giá lăn bánh', note: 'trước bạ, biển số, bảo hiểm', href: '/gia-lan-banh' },
        ] },
        { title: 'Ô tô', items: [
          { name: 'Bảng giá ô tô', note: `${oto.all().length} mẫu, ${oto.brands().length} hãng`, href: '/o-to' },
          { name: 'Giá lăn bánh ô tô', note: 'theo tỉnh, từng phiên bản', href: '/gia-lan-banh-o-to' },
          { name: 'Trả góp ô tô', note: 'tiền mỗi tháng, tổng lãi', href: '/tra-gop-o-to' },
          { name: 'So sánh 2 ô tô', note: 'giá, thông số', href: '/so-sanh-o-to' },
        ] },
        { title: 'Tra cứu', items: [
          { name: 'Danh sách xe máy', note: `giá, ăn xăng ${cars.length} xe`, href: '/xe' },
          { name: 'Chọn xe', note: 'tìm theo ngân sách, so 2 xe', href: '/tim-xe' },
          { name: 'Mức phạt xe máy', note: 'tiền phạt, trừ điểm', href: '/muc-phat-xe-may' },
          { name: 'Mức phạt ô tô', note: 'xe con, khách, tải', href: '/muc-phat-o-to' },
        ] },
        { title: 'Thủ tục', items: [
          { name: 'Thi thử bằng lái', note: 'A1, A, B1, B, C, D, E', href: '/thi-bang-lai' },
          { name: 'Lệ phí thi bằng lái', note: 'sát hạch, cấp bằng', href: '/le-phi-thi-bang-lai' },
          { name: 'Phí sang tên xe cũ', note: 'trước bạ 1%, lệ phí đăng ký', href: '/phi-sang-ten-xe' },
          { name: 'Kiểm định khí thải', note: 'khi nào phải làm', href: '/kiem-dinh-khi-thai' },
        ] },
      ],
      // Điện thoại: lưới 4 cột, 5 hàng công cụ: tên ngắn trong ô, tên đầy đủ khi rê chuột / đọc màn hình
      tools: [
        { short: 'Nuôi xe', name: 'Chi phí nuôi xe', icon: 'wallet', href: '/chi-phi-nuoi-xe' },
        { short: 'Trả góp', name: 'Tính trả góp xe máy', icon: 'installment', href: '/tra-gop-xe-may' },
        { short: 'Lăn bánh', name: 'Giá lăn bánh', icon: 'receipt', href: '/gia-lan-banh' },
        { short: 'Xe điện', name: 'Xe điện hay xe xăng', icon: 'battery', href: '/xe-dien-hay-xe-xang' },
        { short: 'Giá xăng', name: 'Giá xăng hôm nay', icon: 'fuel', href: '/gia-xang' },
        { short: 'Giá xe máy', name: `Danh sách xe máy: giá, ăn xăng ${cars.length} xe`, icon: 'tag', href: '/xe' },
        { short: 'Tìm xe', name: 'Tìm xe theo ngân sách', icon: 'search', href: '/tim-xe' },
        { short: 'So sánh xe', name: 'So sánh 2 xe', icon: 'scale', href: '/so-sanh-xe' },
        { short: 'Giá ô tô', name: `Bảng giá ${oto.all().length} mẫu ô tô`, icon: 'car', href: '/o-to' },
        { short: 'Nuôi ô tô', name: 'Chi phí nuôi ô tô', icon: 'wallet', href: '/chi-phi-nuoi-o-to' },
        { short: 'Trả góp ô tô', name: 'Trả góp ô tô', icon: 'installment', href: '/tra-gop-o-to' },
        { short: 'So sánh ô tô', name: 'So sánh 2 ô tô', icon: 'scale', href: '/so-sanh-o-to' },
        { short: 'Phạt xe máy', name: 'Mức phạt xe máy', icon: 'bikeFine', href: '/muc-phat-xe-may' },
        { short: 'Phạt ô tô', name: 'Mức phạt ô tô', icon: 'carFine', href: '/muc-phat-o-to' },
        { short: 'Thi xe máy', name: 'Thi thử bằng lái xe máy A1, A', icon: 'helmet', href: '/thi-bang-lai-xe-may' },
        { short: 'Thi ô tô', name: 'Thi thử bằng lái ô tô B, C, D, E', icon: 'wheel', href: '/thi-bang-lai-o-to' },
        { short: 'Lệ phí thi', name: 'Lệ phí thi bằng lái', icon: 'license', href: '/le-phi-thi-bang-lai' },
        { short: 'Sang tên', name: 'Phí sang tên xe cũ', icon: 'transfer', href: '/phi-sang-ten-xe' },
        { short: 'Khí thải', name: 'Kiểm định khí thải', icon: 'exhaust', href: '/kiem-dinh-khi-thai' },
        { short: 'Số liệu', name: 'Bảng số liệu dùng trên web', icon: 'chart', href: '/bang-so-lieu' },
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
