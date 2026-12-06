// Trang công cụ Trả góp. Controller chuẩn bị số mặc định, danh sách giá xe và kết quả mặc định
// (tính bằng model để trang có số ngay cả khi chưa chạy JavaScript).
import * as xe from '../models/xe.model.js';
import { plan } from '../models/tragop.model.js';
import { FIELDS, METHODS, idOf, toPlanInput, summaryRows, explain, compareLine } from '../models/tragop.fields.js';
import { formatVND, toInput } from '../models/so.js';
import { meta, formatDate } from './shared.js';

export const DEFAULT_PRICE_KEY = 'air-blade-160.0';

// Số mặc định là ví dụ minh họa (không phải gói của cửa hàng nào): gói "0%" có phí và vay 1,5%/tháng giảm dần.
export function defaults() {
  return {
    price: priceList().find((p) => p.key === DEFAULT_PRICE_KEY).price,
    priceKey: DEFAULT_PRICE_KEY,
    a: { down: 30, downUnit: 'pct', months: 12, rate: 0, rateUnit: 'thang', method: 'giam-dan', insurance: 5, processing: null, collection: 15000 },
    b: { down: 30, downUnit: 'pct', months: 12, rate: 1.5, rateUnit: 'thang', method: 'giam-dan', insurance: null, processing: null, collection: null },
  };
}

// Giá tham khảo theo phiên bản; xe không có phiên bản thì lấy giá thấp nhất.
export function priceList() {
  const list = [];
  for (const m of xe.onSale()) {
    const versions = m.versions?.length ? m.versions : m.price?.min ? [{ name: '', price: m.price.min }] : [];
    versions.forEach((v, i) => {
      if (v.price) list.push({ key: `${m.slug}.${i}`, brand: m.brand, label: `${m.name}${v.name ? ' ' + v.name : ''}`, price: v.price });
    });
  }
  return list;
}

function priceOptions(selected) {
  const list = priceList();
  return [...new Set(list.map((p) => p.brand))].map((brand) => ({
    brand,
    items: list.filter((p) => p.brand === brand).map((p) => ({ ...p, text: `${p.label} – ${formatVND(p.price)}`, selected: p.key === selected })),
  }));
}

function fieldView(f, values, planKey) {
  const id = idOf(f, planKey);
  const unitValue = values[f.id + 'Unit'];
  return {
    id, name: id, label: f.label, unit: f.unit,
    inputmode: f.decimal ? 'decimal' : 'numeric',
    hint: f.hint || '',
    value: toInput(values[f.id]),
    required: !!f.required,
    hasUnits: !!f.units,
    units: f.units ? f.units.map((u) => ({ ...u, selected: u.value === unitValue })) : [],
  };
}

const methodOptions = (v) => METHODS.map((m) => ({ ...m, selected: m.value === v }));

export function resultView(price, a, b) {
  const pa = plan(toPlanInput(price, a));
  const pb = plan(toPlanInput(price, b));
  const ra = summaryRows(pa), rb = summaryRows(pb);
  return {
    a: { monthly: formatVND(pa.monthly), apr: ra.at(-1).value },
    b: { monthly: formatVND(pb.monthly), apr: rb.at(-1).value },
    rows: ra.map((r, i) => ({ ...r, b: rb[i].value })),
    compare: compareLine(pa, pb),
    explain: [...explain(pa, 'Gói A'), ...explain(pb, 'Gói B')],
  };
}

export function traGop() {
  const d = defaults();
  const chung = FIELDS.filter((f) => f.group === 'chung');
  const goi = FIELDS.filter((f) => f.group === 'goi');
  const planView = (key, label, desc) => ({
    key, label, desc,
    methodId: key === 'b' ? 'method2' : 'method',
    methods: methodOptions(d[key].method),
    fields: goi.map((f) => fieldView(f, d[key], key)),
  });

  const clientData = {
    defaults: d,
    prices: Object.fromEntries(priceList().map((p) => [p.key, p.price])),
  };

  return {
    view: 'pages/tra-gop',
    data: {
      ...meta({
        title: 'Tính trả góp xe máy: tiền mỗi tháng và lãi suất thật',
        description: 'Mua xe máy trả góp mỗi tháng trả bao nhiêu, tổng lãi bao nhiêu? So gói 0% với vay lãi giảm dần, xem lãi suất thật sau khi cộng các loại phí. Miễn phí.',
        path: '/tra-gop-xe-may',
        current: '/tra-gop-xe-may',
        crumbs: [{ name: 'Trả góp xe máy', path: '/tra-gop-xe-may' }],
      }),
      priceOptions: priceOptions(d.priceKey),
      fieldsChung: chung.map((f) => fieldView(f, d)),
      plans: [
        planView('a', 'Gói A', 'Ví dụ: gói "0%" có bảo hiểm khoản vay và phí thu hộ'),
        planView('b', 'Gói B', 'Ví dụ: vay 1,5%/tháng, lãi giảm dần'),
      ],
      result: resultView(d.price, d.a, d.b),
      sourceDate: formatDate(xe.updated()),
      faq: faq(),
      clientJson: JSON.stringify(clientData).replace(/</g, '\\u003c'),
    },
  };
}

// Câu hỏi thường gặp: số tính bằng model.
function faq() {
  const flat = plan({ price: 30000000, months: 12, ratePct: 1.5, method: 'phang' });
  const red = plan({ price: 30000000, months: 12, ratePct: 1, method: 'giam-dan' });
  const zero = plan({ price: 30000000, months: 12, ratePct: 0, insurancePct: 5 });
  const pct = (x, dg = 1) => `${(x * 100).toFixed(dg).replace('.', ',')}%`;
  return [
    { q: 'Vay 30 triệu trả góp 12 tháng mỗi tháng trả bao nhiêu?',
      a: `Với lãi 1%/tháng tính giảm dần: ${formatVND(red.monthly)} mỗi tháng, tổng lãi ${formatVND(red.interest)}. Nếu là lãi phẳng 1,5%/tháng: ${formatVND(flat.monthly)} mỗi tháng.` },
    { q: 'Lãi phẳng và lãi giảm dần khác nhau thế nào?',
      a: `Lãi giảm dần tính trên số nợ còn lại, trả càng lâu nợ càng ít nên lãi càng nhỏ. Lãi phẳng tháng nào cũng tính trên số vay ban đầu. Vì vậy lãi phẳng 1,5%/tháng thật ra tương đương ${pct(flat.realMonthly, 2)}/tháng giảm dần (${pct(flat.realYearly)}/năm).` },
    { q: 'Trả góp 0% có thật sự không mất lãi?',
      a: `Không hẳn. Nếu phải mua bảo hiểm khoản vay 5% khi vay 30 triệu trong 12 tháng, bạn mất ${formatVND(zero.upfront)} ngay lúc ký, tương đương lãi thật ${pct(zero.realYearly)}/năm. Hãy hỏi rõ mọi khoản phí và nhập vào công cụ để so.` },
  ];
}
