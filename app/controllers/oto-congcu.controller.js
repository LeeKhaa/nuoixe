// Công cụ cho ô tô: giá lăn bánh, trả góp, chi phí nuôi, so sánh 2 xe. Số dựng sẵn cho lựa chọn mặc định,
// đổi lựa chọn thì trình duyệt tính lại bằng cùng model.
import * as oto from '../models/oto.model.js';
import * as loc from '../models/oto-loc.model.js';
import * as ts from '../models/oto-thongso.model.js';
import * as xang from '../models/xang.model.js';
import { ratePct } from '../models/lanbanh-oto.model.js';
import * as loan from '../models/tragop-oto.model.js';
import { meta, formatDate, fitDesc } from './shared.js';
import { CSS, AREAS, lbVersions, choOf, specSource } from './oto-view.js';
import { detail } from './oto.controller.js';
import fees from '../../data/phi-lan-banh-o-to.json' with { type: 'json' };
import power from '../../data/dien.json' with { type: 'json' };
import pairs from '../../data/o-to-so-sanh.json' with { type: 'json' };

const DEFAULT_CAR = 'toyota-vios';
// Ô chọn xe: nhóm theo hãng, trong hãng xếp theo giá
const groupsOf = (cars) => [...new Set(cars.map((m) => m.brand))].sort((a, b) => a.localeCompare(b, 'vi'))
  .map((brand) => ({ brand, cars: cars.filter((c) => c.brand === brand).sort((x, y) => x.min - y.min).map((c) => ({ slug: c.slug, label: c.fullName })) }));
const bySlug = (cars, view) => Object.fromEntries(cars.map((c) => [c.slug, view(c)]));
const taxView = (c) => ({ name: c.fullName, banTai: c.loai === 'ban-tai', cho: choOf(c), versions: lbVersions(c) });

// Nguồn và cách tính từng khoản thuế phí
const feeRules = (keys = ['truocBa', 'bienSo', 'duongBo', 'baoHiem', 'dangKiem']) => keys.map((k) => ({
  label: fees[k].label, rule: k === 'truocBa' ? `${fees[k].rule} ${fees[k].dienRule}` : fees[k].rule,
  sources: fees[k].sources.map((x) => ({ name: x.name, url: x.url, date: formatDate(x.accessed) })),
}));

// /gia-lan-banh-o-to
export function lanBanh() {
  const cars = oto.all().filter((m) => !m.lanBanh);
  return {
    view: 'pages/gia-lan-banh-o-to',
    data: {
      ...meta({
        css: CSS,
        title: 'Giá lăn bánh ô tô: trước bạ, biển số, phí đường bộ',
        description: fitDesc(`Tính giá lăn bánh ô tô ${cars.length} mẫu xe: giá niêm yết + trước bạ (Hà Nội 12%, nơi khác 10%, xe điện 0%) + biển số + phí đường bộ + bảo hiểm.`, ['Mỗi khoản có nguồn và ngày tra.']),
        path: '/gia-lan-banh-o-to',
        current: '/gia-lan-banh-o-to',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }, { name: 'Giá lăn bánh ô tô', path: '/gia-lan-banh-o-to' }],
      }),
      groups: groupsOf(cars),
      def: { xe: DEFAULT_CAR, area: 'ha-noi' },
      areas: AREAS,
      rates: fees.truocBa.rates.map((r) => ({ value: r, label: ratePct(r) })),
      feeRules: feeRules(),
      note: fees.note,
      fees,
      cars: bySlug(cars, taxView),
    },
  };
}

// /tra-gop-o-to
export function traGop() {
  const cars = oto.all();
  return {
    view: 'pages/tra-gop-o-to',
    data: {
      ...meta({
        css: CSS,
        title: 'Tính trả góp ô tô: tiền trả mỗi tháng, tổng lãi',
        description: fitDesc(`Tính vay mua ô tô trả góp ${cars.length} mẫu xe: trả trước bao nhiêu, mỗi tháng trả bao nhiêu, tổng lãi, tiền cần có lúc nhận xe gồm cả trước bạ, biển số.`, ['Có lãi ưu đãi và lãi sau ưu đãi.']),
        path: '/tra-gop-o-to',
        current: '/tra-gop-o-to',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }, { name: 'Trả góp ô tô', path: '/tra-gop-o-to' }],
      }),
      groups: groupsOf(cars),
      def: { xe: DEFAULT_CAR, area: 'ha-noi', ...loan.DEFAULTS },
      areas: AREAS,
      fees,
      cars: bySlug(cars, (c) => ({ ...taxView(c), skip: !!c.lanBanh })),
    },
  };
}

// Mức điện của xe điện (kWh/100 km) = dung lượng pin / tầm hoạt động hãng công bố
function kwh100(spec) {
  const n = (k) => parseFloat(String(ts.pick(spec, k) || '').replace(/\./g, '').replace(',', '.'));
  const pin = n('Dung lượng pin'), km = n('Tầm hoạt động');
  return pin > 5 && km > 50 ? Math.round((pin / km) * 1000) / 10 : null;
}
// /chi-phi-nuoi-o-to
export function chiPhi() {
  const cars = oto.all().filter((m) => !m.lanBanh && m.loai !== 'ban-tai');
  const view = (c) => {
    const dien = loc.fuelsOf(c).includes('dien') && loc.fuelsOf(c).length === 1, l100 = loc.fuelUseOf(c).map((x) => x.l100);
    return { name: c.fullName, dien, dau: loc.fuelsOf(c)[0] === 'dau', cho: choOf(c), use: dien ? kwh100(loc.specOf(c)) : l100.length ? Math.max(...l100) : null };
  };
  const x = xang.ron95();
  return {
    view: 'pages/chi-phi-nuoi-o-to',
    data: {
      ...meta({
        css: CSS,
        title: 'Chi phí nuôi ô tô mỗi tháng: xăng, gửi xe, bảo hiểm',
        description: fitDesc('Tính chi phí nuôi ô tô mỗi tháng: tiền xăng hoặc tiền sạc theo mẫu xe và giá hôm nay, phí đường bộ, bảo hiểm bắt buộc, gửi xe, bảo dưỡng.', ['Đổi số nào cũng tính lại ngay.']),
        path: '/chi-phi-nuoi-o-to',
        current: '/chi-phi-nuoi-o-to',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }, { name: 'Chi phí nuôi ô tô', path: '/chi-phi-nuoi-o-to' }],
      }),
      groups: groupsOf(cars),
      def: { xe: DEFAULT_CAR, km: 1000, fuel: x.price, home: power.defaultKwh },
      fuelNote: `${x.product}, ${xang.fuelNote()}`,
      feeRules: feeRules(['duongBo', 'baoHiem']),
      specSource: specSource(DEFAULT_CAR),
      fees: { duongBo: { monthly: fees.duongBo.monthly }, baoHiem: { duoi6: fees.baoHiem.duoi6, tu6: fees.baoHiem.tu6, vat: fees.baoHiem.vat } },
      power: { tiers: power.tiers, vat: power.vat },
      cars: bySlug(cars, view),
    },
  };
}

// ---------- So sánh 2 ô tô ----------
// /so-sanh-o-to: chọn xe bất kỳ (đổi xe thì trình duyệt tải dữ liệu trang /o-to/<mã>).
// /so-sanh-o-to/<a>-vs-<b>: cặp hay được cân nhắc cạnh nhau (data/o-to-so-sanh.json), dựng sẵn từng trang.
export const pairPath = ([a, b]) => `/so-sanh-o-to/${a}-vs-${b}`;
export const pairList = () => pairs;
const pairLink = (p) => ({ href: pairPath(p), label: p.map((s) => oto.bySlug(s).name).join(' và ') });

export function soSanh(pair) {
  const cars = oto.all();
  const [a, b] = (pair || pairs[0]).map((s) => detail(s).data);
  const path = pair ? pairPath(pair) : '/so-sanh-o-to';
  const near = pair ? pairs.filter((p) => p !== pair && p.some((s) => pair.includes(s))) : pairs;
  return {
    view: 'pages/so-sanh-o-to',
    data: {
      ...meta(pair ? {
        css: CSS,
        title: [`So sánh ${a.name} và ${b.name}: giá, thông số`, `So sánh ${a.name} và ${b.name}`].find((t, i) => t.length <= 60 || i === 1),
        description: fitDesc(`So sánh ${a.name} (${a.priceRange}) và ${b.name} (${b.priceRange}): giá lăn bánh, động cơ, mức ăn xăng, kích thước, trang bị an toàn từng phiên bản.`, ['Đổi phiên bản để so lại.']),
        path,
        current: '/so-sanh-o-to',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }, { name: 'So sánh ô tô', path: '/so-sanh-o-to' }, { name: `${a.name} và ${b.name}`, path }],
      } : {
        css: CSS,
        title: 'So sánh 2 ô tô: giá, lăn bánh, thông số',
        description: fitDesc(`So sánh 2 mẫu ô tô trong ${cars.length} mẫu đang bán: giá niêm yết, giá lăn bánh, động cơ, mức ăn xăng, kích thước, trang bị an toàn từng phiên bản.`, ['Chép link để gửi người khác.']),
        path,
        current: '/so-sanh-o-to',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }, { name: 'So sánh ô tô', path }],
      }),
      heading: pair ? `So sánh ${a.name} và ${b.name}` : 'So sánh 2 ô tô',
      groups: groupsOf(cars),
      def: { a: a.slug, b: b.slug },
      a, b,
      pairs: near.map(pairLink),
    },
  };
}
export const soSanhCap = (cap) => {
  const pair = pairs.find((p) => p.join('-vs-') === cap);
  if (!pair) throw new Error(`Không có cặp ${cap}`);
  return soSanh(pair);
};
