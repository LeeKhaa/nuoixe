// Trang công cụ Trả góp. Controller chuẩn bị số mặc định, danh sách giá xe và kết quả mặc định
// (tính bằng model để trang có số ngay cả khi chưa chạy JavaScript).
import * as xe from '../models/xe.model.js';
import { plan } from '../models/tragop.model.js';
import { FIELDS, METHODS, MAX_PLANS, LETTERS, idOf, suffix, planLabel, toPlanInput, planTable, verdict, explain } from '../models/tragop.fields.js';
import { formatVND, toInput } from '../models/so.js';
import { meta, formatDate } from './shared.js';

export const DEFAULT_PRICE_KEY = 'air-blade-160.0';

// Số mặc định là ví dụ minh họa (không phải gói của cửa hàng nào): gói "0%" có phí và vay 1,5%/tháng giảm dần.
export function defaults() {
  return {
    price: priceList().find((p) => p.key === DEFAULT_PRICE_KEY).price,
    priceKey: DEFAULT_PRICE_KEY,
    plans: [
      { name: 'Ví dụ 0% có phí', down: 30, downUnit: 'pct', months: 12, rate: 0, rateUnit: 'thang', method: 'giam-dan', insurance: 5, processing: null, collection: 15000 },
      { name: 'Ví dụ vay 1,5%/tháng', down: 30, downUnit: 'pct', months: 12, rate: 1.5, rateUnit: 'thang', method: 'giam-dan', insurance: null, processing: null, collection: null },
    ],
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

const esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Ô giá xe (dùng partial field chung)
function priceField(d) {
  const f = FIELDS.find((x) => x.id === 'price');
  return { id: 'price', name: 'price', label: f.label, unit: f.unit, inputmode: 'numeric', hint: 'Giá cửa hàng báo, sửa nếu khác.', value: toInput(d.price), required: true };
}

// Bảng nhập các gói: mỗi hàng một điều kiện, mỗi gói một cột. Ô trong bảng có nhãn ẩn (đọc màn hình)
// và data-f / data-part để JavaScript chép cột khi thêm gói. Hàng: tên gói, cách tính lãi, rồi các ô của FIELDS.
export const INPUT_ROWS = [
  { f: 'name', label: 'Tên gói', hint: 'Tùy chọn, để dễ nhớ' },
  { f: 'method', label: 'Cách tính lãi', hint: 'Phẳng: tính lãi trên số vay ban đầu' },
  ...FIELDS.filter((f) => f.group === 'goi').map((f) => ({ f: f.id, label: f.label, hint: { down: '', months: '', rate: 'Gói "0%" thì nhập 0', insurance: 'Thường trả 1 lần lúc ký', processing: 'Trả 1 lần lúc ký', collection: 'Cộng vào mỗi kỳ trả' }[f.id] })),
];

function cellHtml(row, i, v) {
  const s = suffix(i);
  const label = (id) => `<label class="field__label visually-hidden" for="${id}" data-part="label">${esc(row.label)} – ${planLabel(i)}</label>`;
  if (row.f === 'name') {
    const id = `ten${s}`;
    return `${label(id)}<div class="field__control"><input class="field__input" id="${id}" name="${id}" data-f="name" data-part="input" autocomplete="off" maxlength="40" value="${esc(v.name)}" placeholder="${planLabel(i)}"></div><p class="field__error" id="${id}-err" data-part="err" role="alert"></p>`;
  }
  if (row.f === 'method') {
    const id = `method${s}`;
    return `${label(id)}<select class="select" id="${id}" name="${id}" data-f="method" data-part="input">${METHODS.map((m) => `<option value="${m.value}"${m.value === v.method ? ' selected' : ''}>${m.value === 'phang' ? 'Phẳng' : 'Giảm dần'}</option>`).join('')}</select><p class="field__error" id="${id}-err" data-part="err" role="alert"></p>`;
  }
  const f = FIELDS.find((x) => x.id === row.f);
  const id = idOf(f, i);
  const unit = f.units
    ? `<select class="field__unit-select" id="${id}U" name="${id}U" data-f="${f.id}" data-part="unit" aria-label="Đơn vị của ô ${esc(f.label)} – ${planLabel(i)}">${f.units.map((u) => `<option value="${u.value}"${u.value === v[f.id + 'Unit'] ? ' selected' : ''}>${u.label}</option>`).join('')}</select>`
    : `<span class="field__unit">${f.unit}</span>`;
  return `<div class="field" data-field="${id}" data-part="wrap">${label(id)}<div class="field__control"><input class="field__input" id="${id}" name="${id}" data-f="${f.id}" data-part="input" inputmode="${f.decimal ? 'decimal' : 'numeric'}" autocomplete="off" value="${esc(toInput(v[f.id]))}" aria-describedby="${id}-err">${unit}</div><p class="field__error" id="${id}-err" data-part="err" role="alert"></p></div>`;
}

export function resultView(price, plans) {
  const ps = plans.map((v) => plan(toPlanInput(price, v)));
  const labels = plans.map((v, i) => planLabel(i, v.name));
  return {
    table: planTable(ps, labels),
    filler: plans.length < MAX_PLANS,
    verdict: verdict(ps, plans),
    explain: ps.map((p, i) => ({ label: labels[i], lines: explain(p, `Gói ${LETTERS[i]}`) })),
    schedules: plans.map((v, i) => ({ i, label: labels[i], months: v.months })),
  };
}

export function traGop() {
  const d = defaults();
  const clientData = {
    defaults: d,
    prices: Object.fromEntries(priceList().map((p) => [p.key, p.price])),
  };
  const canAdd = d.plans.length < MAX_PLANS;
  return {
    view: 'pages/tra-gop',
    data: {
      ...meta({
        title: 'Tính trả góp xe máy: tiền mỗi tháng và lãi suất thật',
        description: 'Mua xe máy trả góp mỗi tháng trả bao nhiêu, tổng lãi bao nhiêu? So tới 3 gói vay cạnh nhau: gói 0%, lãi giảm dần, lãi phẳng, xem lãi suất thật sau khi cộng các loại phí. Miễn phí.',
        path: '/tra-gop-xe-may',
        current: '/tra-gop-xe-may',
        crumbs: [{ name: 'Trả góp xe máy', path: '/tra-gop-xe-may' }],
      }),
      priceOptions: priceOptions(d.priceKey),
      priceField: priceField(d),
      maxPlans: MAX_PLANS,
      count: d.plans.length,
      planHeads: d.plans.map((v, i) => ({ letter: LETTERS[i], label: planLabel(i) })),
      canAdd,
      inputRows: INPUT_ROWS.map((row) => ({ ...row, cells: d.plans.map((v, i) => ({ html: cellHtml(row, i, v) })) })),
      result: resultView(d.price, d.plans),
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
