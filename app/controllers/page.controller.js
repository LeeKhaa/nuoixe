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
import { ICONS } from './blog.controller.js';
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
    // Văn bản gốc của từng khoản (lấy từ ghi chú trong data/phi-lan-banh.json), hiện dưới bảng
    laws: [['trước bạ', fees.truocBa.rule], ['biển số', fees.bienSo.rule], ['bảo hiểm', fees.baoHiem.rule]]
      .map(([k, r]) => { const m = String(r || '').match(/(Nghị định|Thông tư)\s+\d+\/\d{4}\/[A-ZĐ-]+/); return m && `${m[0].replace('Nghị định', 'NĐ').replace('Thông tư', 'TT')} (${k})`; })
      .filter(Boolean).join(', '),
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
  const lead = all[0] && { ...blog.card(all[0]), eager: true };
  const list = all.slice(1, 7).map((p) => { const c = blog.card(p); return { ...c, dayMonth: c.dateText.slice(0, 5) }; });
  return { lead, list };
}

// Cẩm nang theo chủ đề: mỗi cụm 3 bài mới nhất thật sự có trên web
function topicsBlock() {
  const all = blog.all();
  return cum.all().map((h) => {
    const ps = all.filter((p) => p.hub.slug === h.slug);
    return { label: h.short, href: h.path, count: ps.length, posts: ps.slice(0, 3).map((p) => ({ href: `/blog/${p.slug}`, title: p.title })) };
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
      ...meta({ path: '/', ld: [{ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', '@id': `${site.url}/#website`, name: site.name, url: `${site.url}/`, publisher: { '@id': ORG_ID }, inLanguage: 'vi' }, organizationLd()] }], description: 'Nuôi xe máy mỗi tháng hết bao nhiêu? Tính tiền xăng, gửi xe, bảo dưỡng theo mẫu xe của bạn. Tính trả góp và lãi suất thật. Miễn phí, không cần đăng ký.' }),
      icons: ICONS,
      fuel: fuelBlock(today),
      quick: quickBlock(cars),
      fees: feesBlock(),
      ...postsBlock(),
      topics: topicsBlock(),
      milestones: milestonesBlock(today),
      toolGroups: [
        { title: 'Tính tiền', items: [
          { name: 'Chi phí nuôi xe', note: 'so tối đa 4 xe', href: '/chi-phi-nuoi-xe' },
          { name: 'Trả góp xe máy', note: 'tiền mỗi tháng, lãi thật', href: '/tra-gop-xe-may' },
          { name: 'Xe điện hay xe xăng', note: 'giá điện bậc thang', href: '/xe-dien-hay-xe-xang' },
          { name: 'Giá lăn bánh', note: 'trước bạ, biển số, bảo hiểm', href: '/gia-lan-banh' },
        ] },
        { title: 'Tra cứu', items: [
          { name: 'Giá và ăn xăng các xe', note: `${cars.length} xe`, href: '/xe' },
          { name: 'So sánh 2 xe', note: 'thông số, tiền xăng', href: '/so-sanh-xe' },
          { name: 'Tìm xe hợp với bạn', note: 'theo ngân sách', href: '/tim-xe' },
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
