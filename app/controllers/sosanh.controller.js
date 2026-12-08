// Trang So sánh 2 xe. Số dựng sẵn bằng model (trang có kết quả ngay cả khi chưa chạy JavaScript).
import { ron95, fuelNote } from '../models/xang.model.js';
import * as xe from '../models/xe.model.js';
import { compare2, rows, summary } from '../models/sosanh.model.js';
import fees from '../../data/phi-lan-banh.json' with { type: 'json' };
import { formatVND, formatSo } from '../models/so.js';
import { meta, formatDate } from './shared.js';
import { DEFAULT_CAR, DEFAULT_CAR_B } from './chiphi.controller.js';

const xang = ron95();
export const DEFAULTS = { a: DEFAULT_CAR, b: DEFAULT_CAR_B, km: 30, years: 3, area: 'kv1' };
export const AREAS = Object.entries(fees.bienSo.areas).map(([value, a]) => ({ value, label: a.label }));
export const YEARS = [1, 2, 3, 5];

// Xe so được: có giá, mức ăn xăng và bình xăng (giống điều kiện có trang riêng)
export const carInput = (m) => ({ name: m.fullName, priceMin: m.price.min, l100: m.fuel.l100, method: m.fuel.method, tank: m.tank, cc: m.cc, specs: m.specs || null });

function options(selected) {
  const cars = xe.withPage();
  return [...new Set(cars.map((m) => m.brand))].map((brand) => ({
    brand,
    cars: cars.filter((m) => m.brand === brand).map((m) => ({
      slug: m.slug,
      label: m.name + (m.status === 'ngung-ban' ? ' (ngừng bán)' : '') + (m.fuel.method === 'udc' ? ' (đo cách mới)' : ''),
      selected: m.slug === selected,
    })),
  }));
}

const srcOf = (m) => {
  const s = m.sources.find((x) => x.url === m.specs?.source) || m.sources[0];
  return { name: m.fullName, label: s.name, url: s.url, date: formatDate(s.accessed), note: m.specs?.note || '' };
};

export function view(slugA, slugB, km = DEFAULTS.km, years = DEFAULTS.years, area = DEFAULTS.area) {
  const ma = xe.bySlug(slugA), mb = xe.bySlug(slugB);
  const ca = carInput(ma), cb = carInput(mb);
  const r = compare2(ca, cb, { kmPerDay: km, years, fuelPrice: xang.price, area, fees });
  const areaLabel = fees.bienSo.areas[area].label;
  return {
    a: { name: ma.fullName, href: `/xe/${ma.slug}` },
    b: { name: mb.fullName, href: `/xe/${mb.slug}` },
    rows: rows(r, ca, cb, years, areaLabel).map((x) => ({ ...x, betterA: x.better === 'a', betterB: x.better === 'b' })),
    sources: [srcOf(ma), srcOf(mb)],
    summary: summary(r, ca, cb, years),
    warn: xe.fuelWarning(ma, mb),
    costLink: `/chi-phi-nuoi-xe?xe=${ma.slug}&xe2=${mb.slug}&km=${km}`,
  };
}

export function soSanh() {
  const d = DEFAULTS;
  const clientData = {
    defaults: d,
    fuelPrice: xang.price,
    fees,
    cars: Object.fromEntries(xe.withPage().map((m) => [m.slug, { ...carInput(m), src: srcOf(m) }])),
  };
  const v = view(d.a, d.b, d.km, d.years, d.area);
  return {
    view: 'pages/so-sanh',
    data: {
      ...meta({
        title: 'So sánh 2 xe máy: giá lăn bánh, thông số, ăn xăng',
        description: 'Đặt 2 xe máy Honda, Yamaha cạnh nhau: giá lăn bánh, công suất, mô-men xoắn, phanh ABS, chiều cao yên, khối lượng, cốp, ăn xăng và tổng chi phí sau 1–5 năm. Số theo hãng công bố.',
        path: '/so-sanh-xe',
        current: '/so-sanh-xe',
        crumbs: [{ name: 'So sánh 2 xe', path: '/so-sanh-xe' }],
      }),
      carsA: options(d.a),
      carsB: options(d.b),
      km: d.km,
      years: YEARS.map((y) => ({ value: y, selected: y === d.years })),
      areas: AREAS.map((a) => ({ ...a, selected: a.value === d.area })),
      feeRules: ['truocBa', 'bienSo', 'baoHiem'].map((k) => ({ label: fees[k].label, rule: fees[k].rule, src: fees[k].source.name, url: fees[k].source.url, date: formatDate(fees[k].source.accessed) })),
      result: v,
      fuelPrice: formatVND(xang.price),
      fuelNote: fuelNote(),
      fuelExample: xang.example,
      dataDate: formatDate(xe.updated()),
      carCount: formatSo(xe.withPage().length),
      clientJson: JSON.stringify(clientData).replace(/</g, '\\u003c'),
    },
  };
}
