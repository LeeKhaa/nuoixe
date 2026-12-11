// 3 công cụ nhỏ: Giá lăn bánh, Tìm xe hợp với bạn, Kiểm định khí thải.
// Kết quả dựng sẵn bằng model (trang có số ngay cả khi chưa chạy JavaScript); JS trên trang tính lại khi đổi lựa chọn.
import { site } from '../config.js';
import { ron95, fuelNote } from '../models/xang.model.js';
import * as xe from '../models/xe.model.js';
import { rollOn, plateTier } from '../models/lanbanh.model.js';
import { rank, BUDGETS, KMS, YEARS, DAYS } from '../models/timxe.model.js';
import { check, describe } from '../models/khithai.model.js';
import { vnToday } from '../models/moc.model.js';
import fees from '../../data/phi-lan-banh.json' with { type: 'json' };
import rules from '../../data/khi-thai.json' with { type: 'json' };
import { formatVND, formatSo, formatTr } from '../models/so.js';
import { meta, formatDate } from './shared.js';

const xang = ron95();
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const AREAS = Object.entries(fees.bienSo.areas).map(([value, a]) => ({ value, label: a.label }));
const feeRules = () => ['truocBa', 'bienSo', 'baoHiem'].map((k) => ({ label: fees[k].label, rule: fees[k].rule, src: fees[k].source.name, url: fees[k].source.url, date: formatDate(fees[k].source.accessed) }));
const onSale = () => xe.withPage().filter((m) => m.status === 'dang-ban');
const versionsOf = (m) => (m.versions?.length ? m.versions : [{ name: 'Giá đề xuất', price: m.price.min }]);

// ---------- Giá lăn bánh ----------
export const LB_DEFAULT = { xe: 'vision', area: 'kv1' };

// Số cho 1 phiên bản ở 1 khu vực (dùng chung cho trang và JS qua cùng model)
export function lbView(m, vi, area) {
  const v = versionsOf(m)[vi];
  const r = rollOn(v.price, area, fees);
  const tier = plateTier(v.price, area, fees).label;
  return {
    name: m.fullName, version: v.name, areaLabel: fees.bienSo.areas[area].label, total: formatVND(r.total),
    rows: [
      { label: 'Giá đề xuất của hãng', value: formatVND(v.price) },
      { label: `Lệ phí trước bạ (${formatSo(fees.truocBa.rate * 100)}%)`, value: formatVND(r.items[0].cost) },
      { label: `Biển số${tier ? ` (${tier})` : ''}`, value: formatVND(r.items[1].cost) },
      { label: 'Bảo hiểm bắt buộc 1 năm', value: formatVND(r.items[2].cost) },
    ],
    table: versionsOf(m).map((x) => ({ name: x.name, kv1: formatVND(rollOn(x.price, 'kv1', fees).total), kv2: formatVND(rollOn(x.price, 'kv2', fees).total) })),
  };
}

const grouped = (cars, selected) => [...new Set(cars.map((m) => m.brand))].map((brand) => ({
  brand, cars: cars.filter((m) => m.brand === brand).map((m) => ({ slug: m.slug, label: m.name, selected: m.slug === selected })),
}));

export function giaLanBanh() {
  const d = LB_DEFAULT;
  const m = xe.bySlug(d.xe);
  return {
    view: 'pages/gia-lan-banh',
    data: {
      ...meta({
        title: 'Giá lăn bánh xe máy: trước bạ, biển số, bảo hiểm',
        description: 'Tính giá lăn bánh xe máy Honda, Yamaha theo từng phiên bản: giá đề xuất + lệ phí trước bạ 2% + biển số (Hà Nội, TP.HCM hoặc tỉnh khác) + bảo hiểm bắt buộc. Biểu phí có nguồn.',
        path: '/gia-lan-banh',
        current: '/gia-lan-banh',
        crumbs: [{ name: 'Giá lăn bánh', path: '/gia-lan-banh' }],
      }),
      cars: grouped(onSale(), d.xe),
      versions: versionsOf(m).map((v, i) => ({ i, label: `${v.name} · ${formatVND(v.price)}`, selected: !i })),
      areas: AREAS.map((a) => ({ ...a, on: a.value === d.area })),
      result: { ...lbView(m, 0, d.area), href: `/xe/${m.slug}` },
      feeRules: feeRules(),
      clientJson: json({ fees, cars: Object.fromEntries(onSale().map((m) => [m.slug, { name: m.fullName, versions: versionsOf(m) }])) }),
    },
  };
}

// ---------- Giá lăn bánh riêng từng xe (/gia-lan-banh/<xe>) ----------
// Chọn câu dài nhất còn vừa giới hạn (title ≤ 60, description ≤ 160 ký tự) để Google không cắt
const fitN = (n) => (list) => list.find((t) => [...t].length <= n) || list[list.length - 1];
const fit60 = fitN(60), fit160 = fitN(160);
export function giaLanBanhXe(slug) {
  const m = xe.bySlug(slug);
  const vs = versionsOf(m);
  const v0 = vs[0];
  const r1 = rollOn(v0.price, 'kv1', fees);
  const r2 = rollOn(v0.price, 'kv2', fees);
  const others = onSale().filter((c) => c.type === m.type && c.slug !== m.slug);
  const kv1 = fees.bienSo.areas.kv1.label, kv2 = fees.bienSo.areas.kv2.label;
  return {
    view: 'pages/gia-lan-banh-xe',
    data: {
      ...meta({
        title: fit60([`Giá lăn bánh ${m.fullName} ${site.year} ở Hà Nội, TP.HCM, tỉnh`, `Giá lăn bánh ${m.fullName} ${site.year} ở Hà Nội, TP.HCM`, `Giá lăn bánh ${m.fullName} ${site.year}`]),
        // ≤ 160 ký tự để Google không cắt: giá đề xuất và tên phiên bản đã có ngay đầu trang
        description: fit160([`${m.fullName} lăn bánh từ ${formatVND(r1.total)} ở ${kv1}, từ ${formatVND(r2.total)} ở tỉnh khác. Bảng giá ${vs.length} phiên bản gồm trước bạ 2%, biển số, bảo hiểm.`, `${m.fullName} lăn bánh từ ${formatVND(r1.total)} ở ${kv1}, từ ${formatVND(r2.total)} ở tỉnh khác. Gồm trước bạ 2%, biển số, bảo hiểm.`]),
        path: `/gia-lan-banh/${m.slug}`,
        current: '/gia-lan-banh',
        crumbs: [{ name: 'Giá lăn bánh', path: '/gia-lan-banh' }, { name: m.fullName, path: `/gia-lan-banh/${m.slug}` }],
      }),
      name: m.fullName, slug: m.slug, kv1, kv2,
      v0: { name: v0.name, price: formatVND(v0.price) },
      total1: formatVND(r1.total), total2: formatVND(r2.total),
      updated: formatDate(xe.updated()),
      rows: lbView(m, 0, 'kv1').rows,
      versions: vs.map((x) => ({ name: x.name, price: formatVND(x.price), kv1: formatSo(rollOn(x.price, 'kv1', fees).total), kv2: formatSo(rollOn(x.price, 'kv2', fees).total) })),
      typeLabel: (xe.TYPES[m.type] || 'xe').toLowerCase(),
      others: others.map((c) => ({ name: c.fullName, href: `/gia-lan-banh/${c.slug}` })),
      feeRules: feeRules(),
    },
  };
}

// ---------- Tìm xe ----------
export const TX_DEFAULT = { budget: '25-40', km: 30, type: 'tay-ga', area: 'kv1' };
const TYPES = [{ value: '', label: 'Tất cả' }, ...Object.entries(xe.TYPES).map(([value, label]) => ({ value, label }))];
export const txCars = () => onSale().map((m) => ({ slug: m.slug, name: m.fullName, type: m.type, price: Math.min(...versionsOf(m).map((v) => v.price)), l100: m.fuel.l100, method: m.fuel.method }));

export function txView(list) {
  return list.map((c, i) => ({
    n: i + 1, top: !i, name: c.name, href: `/xe/${c.slug}`, udc: c.method === 'udc',
    meta: `Lăn bánh ${formatTr(c.rollon)} tr · xăng ${formatVND(Math.round(c.fuelMonth / 1000) * 1000)}/tháng · ${formatSo(c.l100, 2)} L/100 km`,
    total: `${formatTr(c.total)} tr`,
  }));
}

export function timXe() {
  const d = TX_DEFAULT;
  const list = rank(txCars(), d, { fuelPrice: xang.price, fees });
  return {
    view: 'pages/tim-xe',
    data: {
      ...meta({
        title: 'Tìm xe máy hợp với bạn theo ngân sách và quãng đường',
        description: 'Chọn ngân sách, số km đi mỗi ngày và loại xe: web xếp 5 xe máy Honda, Yamaha rẻ nhất theo tổng chi phí 3 năm (giá lăn bánh + tiền xăng). Số theo hãng công bố.',
        path: '/tim-xe',
        current: '/tim-xe',
        crumbs: [{ name: 'Tìm xe', path: '/tim-xe' }],
      }),
      budgets: BUDGETS.map((b) => ({ value: b.value, label: b.label, on: b.value === d.budget })),
      kms: KMS.map((k) => ({ value: k, on: k === d.km })),
      types: TYPES.map((t) => ({ ...t, on: t.value === d.type })),
      areas: AREAS.map((a) => ({ ...a, on: a.value === d.area })),
      list: txView(list), count: list.length, years: YEARS, days: DAYS, km: d.km,
      fuelPrice: formatVND(xang.price), fuelNote: fuelNote(),
      carCount: formatSo(txCars().length),
      feeRules: feeRules(),
      clientJson: json({ defaults: d, fees, fuelPrice: xang.price, cars: txCars() }),
    },
  };
}

// ---------- Kiểm định khí thải ----------
export const KT_DEFAULT = { place: 'tp-hcm', kind: 'mo-to', year: 2015 };

export function khiThai(today = vnToday()) {
  const d = KT_DEFAULT;
  const thisYear = Number(today.slice(0, 4));
  const years = [];
  for (let y = thisYear; y >= 1990; y--) years.push({ value: y, selected: y === d.year });
  const r = describe(check(d, rules), d.year);
  const src = (s) => ({ ...s, date: s.accessed ? formatDate(s.accessed) : '' });
  return {
    view: 'pages/kiem-dinh-khi-thai',
    data: {
      ...meta({
        title: 'Xe máy có phải kiểm định khí thải không, từ khi nào?',
        description: 'Chọn nơi xe chạy, loại xe và năm sản xuất: biết ngày bắt đầu kiểm định khí thải, mức khí thải áp dụng và hạn cuối theo Quyết định 13/2026/QĐ-TTg. Hà Nội, TP.HCM từ 01/07/2027.',
        path: '/kiem-dinh-khi-thai',
        current: '/kiem-dinh-khi-thai',
        crumbs: [{ name: 'Kiểm định khí thải', path: '/kiem-dinh-khi-thai' }],
      }),
      places: rules.places.map((p) => ({ ...p, selected: p.value === d.place })),
      kinds: rules.kinds.map((k) => ({ value: k.value, label: k.label, on: k.value === d.kind })),
      years,
      result: { ...r, lez: d.place === 'ha-noi' },
      rules: {
        decision: rules.decision.name, signed: formatDate(rules.decision.signed), effective: formatDate(rules.decision.effective),
        freeFirst: rules.freeFirst, graceRule: rules.graceRule, minRule: rules.minLevel.rule, lezRule: rules.lez.rule,
        starts: Object.values(rules.start).map((s) => s.rule),
      },
      levelTable: rules.kinds.map((k) => ({
        label: `${k.label} (${k.legal})`,
        rows: k.levels.map((l) => ({
          years: !l.from ? `Trước ${Number(l.to.slice(0, 4)) + 1}` : !l.to ? `Từ ${formatDate(l.from)}`
            : l.from.slice(0, 4) === l.to.slice(0, 4) ? `Năm ${l.from.slice(0, 4)}`
              : `${l.from.slice(0, 4)} đến ${l.to.endsWith('-12-31') ? `hết ${l.to.slice(0, 4)}` : formatDate(l.to)}`,
          level: l.level === null ? 'Văn bản không ghi rõ' : `Mức ${l.level}`,
        })),
      })),
      sources: rules.sources.map(src),
      citySources: rules.citySources.map(src),
      lezSources: rules.lez.sources,
      clientJson: json(rules),
    },
  };
}
