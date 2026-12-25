// 3 trang: Giá xăng và lịch sử, Xe điện hay xe xăng, Phí sang tên xe cũ.
// Kết quả dựng sẵn bằng model; JS trên trang tính lại khi đổi lựa chọn.
import { site } from '../config.js';
import { ron95, nextAdjustment } from '../models/xang.model.js';
import * as xe from '../models/xe.model.js';
import { lineChart } from '../models/bieudo.js';
import { chargeCost, monthKwh, DAYS } from '../models/dien.model.js';
import { transfer } from '../models/sangten.model.js';
import { money } from '../models/mucphat.model.js';
import { vnToday } from '../models/moc.model.js';
import hist from '../../data/lich-su-xang.json' with { type: 'json' };
import dien from '../../data/dien.json' with { type: 'json' };
import xeDienData from '../../data/xe-dien.json' with { type: 'json' };
import sangTenRules from '../../data/phi-sang-ten.json' with { type: 'json' };
import phat from '../../data/phat-xe-may.json' with { type: 'json' };
import phatOto from '../../data/phat-o-to.json' with { type: 'json' };
import { formatVND, formatSo } from '../models/so.js';
import { meta, formatDate } from './shared.js';

const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const src = (s) => ({ ...s, date: s.accessed ? formatDate(s.accessed) : '' });
const dm = (iso) => formatDate(iso.slice(0, 10)).slice(0, 5); // 03/12
const KMS = [10, 20, 30, 50];
const onSale = () => xe.withPage().filter((m) => m.status === 'dang-ban');

// ---------- Giá xăng ----------
// Lịch sử: file lịch sử + kỳ hiện tại (phòng khi lịch sử chưa kịp ghi), mới nhất trước, không trùng kỳ
export function fuelHistory(x = ron95(), items = hist.items) {
  const all = [...items];
  if (!x.example && x.effective && !all.some((i) => i.effective === x.effective)) all.push({ effective: x.effective, price: x.price, priceRegion2: x.priceRegion2, url: x.source?.url });
  return all.sort((a, b) => b.effective.localeCompare(a.effective));
}

export function giaXang(today = vnToday()) {
  const x = ron95();
  const items = fuelHistory(x);
  const old = [...items].reverse(); // cũ → mới cho biểu đồ
  const chart = (n, opts) => {
    const ky = old.slice(-n);
    return lineChart(ky.map((i) => dm(i.effective)), [
      { id: 'xang', name: 'Xăng E10 RON 95-III', values: ky.map((i) => i.price) },
      { id: 'dau', name: 'Dầu DO 0,05S-II', values: ky.map((i) => i.dau ?? null) },
    ], opts);
  };
  const prev = items[1];
  const next = nextAdjustment(x.effective, today);
  return {
    view: 'pages/gia-xang',
    data: {
      ...meta({
        title: `Giá xăng hôm nay: E10 RON 95 ${formatVND(x.price)}/lít (từ ${formatDate(x.effective.slice(0, 10))})`,
        description: `Giá xăng E10 RON 95-III kỳ này ${formatVND(x.price)}/lít (vùng 1, Petrolimex, từ ${formatDate(x.effective.slice(0, 10))}). Biểu đồ và bảng giá qua từng kỳ điều chỉnh, mỗi kỳ có link thông cáo gốc.`,
        path: '/gia-xang',
        current: '/gia-xang',
        crumbs: [{ name: 'Giá xăng', path: '/gia-xang' }],
      }),
      price: formatVND(x.price), region2: formatVND(x.priceRegion2),
      time: x.effective.slice(11, 16), date: formatDate(x.effective.slice(0, 10)),
      product: x.product, source: x.source,
      change: prev ? { down: x.price < prev.price, same: x.price === prev.price, diff: formatVND(Math.abs(x.price - prev.price)), date: formatDate(prev.effective.slice(0, 10)) } : null,
      next: next ? formatDate(next) : null,
      chartD: chart(12, { w: 1160, h: 260 }), chartM: chart(8, { w: 360, h: 230, labelAll: 4 }), // điện thoại: chỉ ghi số ở điểm cao, thấp, kỳ mới nhất (khỏi đè chữ)
      count: items.length,
      rows: items.map((i, k) => {
        const p = items[k + 1];
        return { time: i.effective.slice(11, 16), date: formatDate(i.effective.slice(0, 10)), iso: i.effective.slice(0, 10), v1: formatVND(i.price), v2: formatVND(i.priceRegion2), url: i.url,
          delta: p ? (i.price === p.price ? 'không đổi' : `${i.price < p.price ? '▼' : '▲'} ${formatVND(Math.abs(i.price - p.price))}`) : '–', down: p && i.price < p.price, up: p && i.price > p.price };
      }),
      since: formatDate(items.at(-1).effective.slice(0, 10)),
      ...fuelTables(x.price),
    },
  };
}

// Bảng tính từ giá kỳ này: đổ N nghìn được bao nhiêu lít; đổ đầy bình từng xe hết bao nhiêu (dung tích bình theo hãng).
const AMOUNTS = [20000, 30000, 50000, 100000];
const POPULAR = ['vision', 'wave-alpha-110'];
export function fuelTables(price, models = onSale()) {
  const lit = (v) => (Math.round((v / price) * 100) / 100).toLocaleString('vi-VN');
  const pop = POPULAR.map((s) => models.find((m) => m.slug === s)).filter((m) => m?.fuel?.l100);
  const km = (v, m) => Math.round(((v / price) / m.fuel.l100) * 100);
  return {
    popular: pop.map((m) => ({ name: m.fullName })),
    byAmount: AMOUNTS.map((v) => ({ money: formatVND(v), lit: lit(v), km: pop.map((m) => ({ v: km(v, m) })) })),
    fullTank: models.filter((m) => m.tank).sort((a, b) => a.tank - b.tank || a.fullName.localeCompare(b.fullName, 'vi'))
      .map((m) => ({ slug: m.slug, name: m.fullName, tank: m.tank.toLocaleString('vi-VN'), money: formatVND(Math.round((m.tank * price) / 100) * 100) })),
  };
}

// ---------- Xe điện hay xe xăng ----------
export const XD_DEFAULT = { dien: 'neos', xang: 'vision', km: 30, kwh: dien.defaultKwh };
const gasCars = () => onSale().map((m) => ({ slug: m.slug, name: m.fullName, l100: m.fuel.l100, method: m.fuel.method, price: Math.min(...(m.versions?.length ? m.versions.map((v) => v.price) : [m.price.min])) }));

export function xdView(e, g, km, kwh, fuelPrice = ron95().price) {
  const charge = monthKwh(km, e.whkm);
  const c = chargeCost(kwh, charge, dien);
  const litres = km * DAYS * g.l100 / 100;
  const gas = litres * fuelPrice;
  const r1k = (n) => Math.round(n / 1000) * 1000;
  const save = gas - c.withVat;
  return {
    km, save: formatVND(r1k(Math.abs(save))), cheaper: save >= 0 ? 'Xe điện rẻ hơn mỗi tháng' : 'Xe xăng rẻ hơn mỗi tháng',
    rows: [
      { label: `Tiền điện ${e.name} (${formatSo(charge, 1)} kWh)`, value: formatVND(r1k(c.withVat)) },
      { label: `Tiền xăng ${g.name} (${formatSo(litres, 1)} lít)`, value: formatVND(r1k(gas)) },
      { label: `Sau 3 năm, ${save >= 0 ? 'xe điện' : 'xe xăng'} rẻ hơn`, value: formatVND(Math.round(Math.abs(save) * 36 / 1e5) * 1e5) },
      { label: `Giá xe ${e.name}`, value: formatVND(e.price) },
      { label: `Giá xe ${g.name}`, value: formatVND(g.price) },
    ],
    tier: c.fromTier === c.toTier ? `Điện sạc rơi vào bậc ${c.toTier} (${formatSo(dien.tiers[c.toTier - 1].price)} đ/kWh chưa VAT).` : `Điện sạc rơi vào bậc ${c.fromTier} và bậc ${c.toTier}: nhà vượt sang bậc giá cao hơn khi sạc xe.`,
  };
}

const eCalc = () => xeDienData.models.filter((m) => m.whkm > 0);

export function xeDien() {
  const d = XD_DEFAULT;
  const e = { ...xeDienData.models.find((m) => m.slug === d.dien) };
  e.name = `${e.brand} ${e.name}`;
  const cars = gasCars();
  const g = cars.find((c) => c.slug === d.xang);
  return {
    view: 'pages/xe-dien',
    data: {
      ...meta({
        title: 'Xe máy điện hay xe xăng: tiền sạc điện, tiền xăng mỗi tháng',
        description: 'So tiền sạc xe máy điện Yamaha, Yadea ở nhà (giá điện bậc thang EVN) với tiền xăng xe Honda, Yamaha mỗi tháng, sau 3 năm. Kèm bảng giá xe máy điện chính hãng.',
        path: '/xe-dien-hay-xe-xang',
        current: '/xe-dien-hay-xe-xang',
        crumbs: [{ name: 'Xe điện hay xe xăng', path: '/xe-dien-hay-xe-xang' }],
      }),
      // Ô chọn xe chỉ có mẫu hãng công bố Wh/km; bảng giá liệt kê mọi mẫu
      eCars: [...new Set(eCalc().map((m) => m.brand))].map((brand) => ({ brand, cars: eCalc().filter((m) => m.brand === brand).map((m) => ({ slug: m.slug, label: `${m.name} · ${formatSo(m.whkm, 2)} Wh/km`, selected: m.slug === d.dien })) })),
      eList: [...xeDienData.models].sort((a, b) => a.brand.localeCompare(b.brand) || a.price - b.price).map((m) => ({
        slug: m.slug, name: `${m.brand} ${m.name}`, price: formatVND(m.price), speed: m.speed ? `${m.speed} km/h` : '', range: m.range || '',
        whkm: m.whkm ? `${formatSo(m.whkm, 2)} Wh/km` : '', url: m.source.url, date: formatDate(m.source.accessed),
        specs: [['Ắc quy', m.battery], ['Thời gian sạc', m.charge], ['Công suất', [m.power, m.maxPower && `tối đa ${m.maxPower}`].filter(Boolean).join(', ')], ['Khối lượng', m.weight], ['Phanh', m.brake]].filter(([, v]) => v) })),
      eCount: xeDienData.models.length,
      gCars: [...new Set(cars.map((c) => c.name.split(' ')[0]))].map((brand) => ({ brand, cars: cars.filter((c) => c.name.startsWith(brand)).map((c) => ({ slug: c.slug, label: `${c.name.replace(`${brand} `, '')} · ${formatSo(c.l100, 2)} L/100 km`, selected: c.slug === d.xang })) })),
      kms: KMS.map((k) => ({ value: k, on: k === d.km })),
      kwh: d.kwh, defaultNote: dien.defaultNote,
      result: xdView(e, g, d.km, d.kwh),
      e: { ...e, src: src(e.source) },
      tiers: dien.tiers.map((t, i, all) => ({ n: i + 1, range: t.upTo === null ? `Từ ${formatSo(all[i - 1].upTo + 1)} kWh` : `${i ? formatSo(all[i - 1].upTo + 1) : '0'}–${formatSo(t.upTo)} kWh`, price: formatSo(t.price) })),
      vatPct: formatSo(dien.vat * 100), vatRule: dien.vatRule, vatSource: src(dien.vatSource),
      dienSources: dien.sources.map(src), effective: formatDate(dien.effective), days: DAYS,
      fuelPrice: formatVND(ron95().price),
      clientJson: json({ dien, eCars: Object.fromEntries(eCalc().map((m) => [m.slug, { name: `${m.brand} ${m.name}`, whkm: m.whkm, price: m.price, src: src(m.source), range: m.range || '', charge: m.charge || '' }])), gCars: Object.fromEntries(cars.map((c) => [c.slug, c])), fuelPrice: ron95().price }),
    },
  };
}

// ---------- Phí sang tên ----------
export const ST_DEFAULT = { xe: 'vision', level: 2, plate: 'keep' };

export function stView(name, price, level, plate) {
  const r = transfer(price, level, plate, sangTenRules);
  const lv = sangTenRules.remain.levels[level];
  return {
    title: `${name} · dùng ${lv.label.toLowerCase()}`, total: formatVND(r.total),
    rows: [
      { label: 'Giá xe mới (giá đề xuất bản rẻ nhất)', value: formatVND(price) },
      { label: `Giá tính trước bạ (× ${formatSo(r.rate * 100)}% còn lại)`, value: formatVND(r.base) },
      { label: `Lệ phí trước bạ lần 2 (${formatSo(sangTenRules.truocBa2.rate * 100)}%)`, value: formatVND(r.truocBa) },
      { label: r.regItem, value: formatVND(r.reg) },
    ],
  };
}

export function sangTen() {
  const d = ST_DEFAULT;
  const cars = xe.withPage().map((m) => ({ slug: m.slug, brand: m.brand, name: m.fullName, short: m.name, price: Math.min(...(m.versions?.length ? m.versions.map((v) => v.price) : [m.price.min])) }));
  const m = cars.find((c) => c.slug === d.xe);
  const R = sangTenRules;
  return {
    view: 'pages/phi-sang-ten',
    data: {
      ...meta({
        title: `Phí sang tên xe máy cũ ${site.year} hết bao nhiêu tiền? Tính ngay`,
        description: 'Tính tiền sang tên xe máy cũ: lệ phí trước bạ lần 2 (1% giá trị còn lại theo số năm dùng), lệ phí cấp đổi đăng ký 35.000 đ hoặc 70.000 đ theo Thông tư 155/2025.',
        path: '/phi-sang-ten-xe',
        current: '/phi-sang-ten-xe',
        crumbs: [{ name: 'Phí sang tên', path: '/phi-sang-ten-xe' }],
      }),
      cars: [...new Set(cars.map((c) => c.brand))].map((brand) => ({ brand, cars: cars.filter((c) => c.brand === brand).map((c) => ({ slug: c.slug, label: `${c.short} · ${formatVND(c.price)}`, selected: c.slug === d.xe })) })),
      levels: R.remain.levels.map((l, i) => ({ i, label: l.label.includes(' đến ') ? l.label.replace('Trên ', '').replace(' đến ', '–') : l.label, on: i === d.level })),
      plates: ['keep', 'change'].map((v) => ({ v, label: R.dangKy[v].label, on: v === d.plate })),
      result: stView(m.name, m.price, d.level, d.plate),
      rules: { truocBa: R.truocBa2.rule, remain: R.remain.rule, dangKy: R.dangKy.rule, levels: R.remain.levels.map((l) => ({ label: l.label, pct: `${formatSo(l.rate * 100)}%` })), keep: formatVND(R.dangKy.keep.fee), change: formatVND(R.dangKy.change.fee) },
      sources: [R.truocBa2.source, R.remain.source, R.dangKy.source].map(src),
      clientJson: json({ rules: R, cars: Object.fromEntries(cars.map((c) => [c.slug, { name: c.name, price: c.price }])) }),
    },
  };
}

// ---------- Mức phạt xe máy, ô tô ----------
// Hai trang chung một khung; nút chuyển Xe máy | Ô tô ở đầu trang. Ô tô có thêm lọc loại xe.
export const PHAT = {
  'xe-may': { path: '/muc-phat-xe-may', label: 'Xe máy', data: phat },
  'o-to': { path: '/muc-phat-o-to', label: 'Ô tô', data: phatOto },
};
const XE = [{ v: '', label: 'Mọi loại xe' }, { v: 'con', label: 'Xe con' }, { v: 'khach', label: 'Xe khách' }, { v: 'tai', label: 'Xe tải' }];

function phatPage(kind, text) {
  const { path, data: d } = PHAT[kind];
  const groups = Object.fromEntries(d.groups.map((g) => [g.id, g.label]));
  const doc = (x) => ({ ...x, date: formatDate(x.effective) });
  return {
    view: 'pages/muc-phat',
    data: {
      ...meta({ ...text.meta, path, current: PHAT['xe-may'].path, crumbs: [{ name: text.crumb, path }] }), // mục "Mức phạt" trên menu sáng ở cả 2 trang
      ...text.page,
      tabs: Object.entries(PHAT).map(([k, t]) => ({ href: t.path, label: t.label, on: k === kind })),
      xe: kind === 'o-to' ? XE : null,
      groups: d.groups,
      count: d.items.length,
      items: d.items.map((i) => ({ ...i, money: money(i), groupLabel: groups[i.group], from: i.from ? formatDate(i.from) : '' })),
      decree: doc(d.decree), amend: doc(d.amend), updated: formatDate(d.updated),
      clientJson: json({ items: d.items.map(({ group, name, xe }) => ({ group, name, xe })) }),
    },
  };
}

export function mucPhat() {
  return phatPage('xe-may', {
    crumb: 'Mức phạt xe máy',
    meta: {
      title: `Mức phạt xe máy ${site.year}: vượt đèn đỏ, nồng độ cồn, mũ bảo hiểm`,
      description: `${phat.items.length} lỗi xe máy thường gặp: mức phạt tiền, trừ điểm, tước bằng lái theo Nghị định 168/2024/NĐ-CP (đã gồm sửa đổi của Nghị định 238/2026). Ghi rõ điều khoản.`,
    },
    page: {
      h1: `Mức phạt lỗi xe máy ${site.year}`,
      lead: `Theo ${phat.decree.name}, đã gồm sửa đổi của ${phat.amend.name} (từ ${formatDate(phat.amend.effective)}, không đổi số tiền phạt xe máy). Mỗi lỗi ghi rõ điều khoản để bạn đối chiếu.`,
      placeholder: 'Tìm lỗi: đèn đỏ, nồng độ cồn, mũ bảo hiểm…',
      countLabel: 'lỗi xe máy thường gặp', countSub: 'xe mô tô, xe gắn máy',
      scope: 'Trang chỉ gồm lỗi thường gặp khi đi xe máy cá nhân, không gồm lỗi riêng của xe kinh doanh vận tải.',
      emptyHint: '"tốc độ", "cồn", "biển số"',
      links: [{ href: '/kiem-dinh-khi-thai', label: 'Xe máy có phải kiểm định khí thải không' }, { href: '/gia-lan-banh', label: 'Giá lăn bánh xe mới' }],
    },
  });
}

export function mucPhatOto() {
  const d = phatOto;
  return phatPage('o-to', {
    crumb: 'Mức phạt ô tô',
    meta: {
      title: `Mức phạt lỗi ô tô ${site.year}: ${d.items.length} lỗi theo NĐ 168, sửa đổi NĐ 238`,
      description: `Đủ ${d.items.length} lỗi của người lái ô tô, xe khách, xe tải: mức phạt, trừ điểm, tước bằng theo Nghị định 168/2024/NĐ-CP, đã gồm sửa đổi của Nghị định 238/2026.`,
    },
    page: {
      h1: `Mức phạt lỗi ô tô ${site.year}`,
      lead: `Đủ các lỗi của người lái ô tô trong ${d.decree.name}, đã cập nhật sửa đổi của ${d.amend.name} (từ ${formatDate(d.amend.effective)}). Lỗi được sửa có nhãn "Sửa theo NĐ 238". Mỗi lỗi ghi rõ điều khoản để bạn đối chiếu.`,
      placeholder: 'Tìm lỗi: đèn đỏ, cồn, dây an toàn…',
      countLabel: 'lỗi ô tô', countSub: 'ô tô con, xe khách, xe tải',
      scope: 'Gồm lỗi của người lái ô tô (quy tắc giao thông, điều kiện xe, giấy tờ, xe khách, xe tải, quá tải, quá khổ). Không gồm lỗi riêng của chủ xe, doanh nghiệp vận tải, xe máy chuyên dùng.',
      emptyHint: '"tốc độ", "cồn", "dây an toàn"',
      links: [{ href: '/thi-bang-lai-o-to', label: 'Thi thử bằng lái ô tô' }, { href: '/le-phi-thi-bang-lai', label: 'Lệ phí thi, cấp bằng lái' }],
    },
  });
}
