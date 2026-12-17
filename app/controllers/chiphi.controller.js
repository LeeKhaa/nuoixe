// Trang công cụ Chi phí nuôi xe. Controller chỉ chuẩn bị dữ liệu: số mặc định, danh sách xe,
// kết quả mặc định (tính bằng model để trang có số ngay cả khi chưa chạy JavaScript).
import { ron95, fuelNote } from '../models/xang.model.js';
import * as xe from '../models/xe.model.js';
import { monthly } from '../models/chiphi.model.js';
import { FIELDS, MAX_CARS } from '../models/chiphi.fields.js';
import { costTable } from '../models/chiphi.table.js';
import fees from '../../data/phi-lan-banh.json' with { type: 'json' };
import { formatVND, formatSo, toInput } from '../models/so.js';
import { meta, formatDate } from './shared.js';

const xang = ron95();
export const DEFAULT_CAR = 'air-blade-160';
export const DEFAULT_CAR_B = 'vario-160'; // xe thứ 2 mặc định của trang So sánh 2 xe

export function defaults() {
  return { km: 30, days: 26, weekend: null, price: xang.price, parking: null, wash: null, oilCost: null, oilKm: null, service: null, insurance: null };
}

// Xe chọn được: có mức ăn xăng (xe ngừng bán vẫn chọn được, có ghi chú).
const pickable = () => xe.all().filter((m) => m.fuel);

export const priceHint = () => `Mới nhất: ${formatVND(xang.price)}/lít (${fuelNote()}).`;
const insuranceHint = () => `Bảo hiểm bắt buộc TNDS: ${formatVND(fees.baoHiem.fee)}/năm.`;

function fieldView(f, values) {
  const value = values[f.id];
  return {
    id: f.id, name: f.id, label: f.label, unit: f.unit,
    inputmode: f.decimal ? 'decimal' : 'numeric',
    placeholder: f.placeholder || '',
    hint: f.id === 'price' && !xang.example ? priceHint()
      : f.id === 'oilCost' ? 'Dùng chung cho mọi xe. Sửa riêng từng xe trong bảng.'
      : f.id === 'insurance' ? insuranceHint() : f.hint || '',
    value: toInput(value),
    required: !!f.required,
    // Nút đưa ô giá xăng về giá mới nhất (giá site tự cập nhật mỗi ngày); tắt khi đang dùng đúng giá đó
    action: f.id === 'price' && !xang.example ? (value === xang.price ? 'Đang dùng giá mới nhất' : 'Dùng giá mới nhất') : '',
    actionDisabled: f.id === 'price' && value === xang.price,
  };
}

export const l100Hint = (m) => `Hãng công bố${m.fuel.method === 'udc' ? ' (cách đo mới UDC)' : ''} ≈ ${formatSo(100 / m.fuel.l100, 1)} km/lít`;

export function chiPhi() {
  const d = defaults();
  const a = xe.bySlug(DEFAULT_CAR);
  const r = monthly({ kmPerDay: d.km, daysPerMonth: d.days, l100: a.fuel.l100, fuelPrice: d.price, tank: a.tank });
  const table = costTable([r], [a.fullName]);
  const cars = pickable();

  // Dữ liệu cho JavaScript trên trình duyệt (gọn: chỉ thứ JS cần)
  const clientData = {
    defaults: d,
    defaultCar: DEFAULT_CAR,
    fuelExample: xang.example, fuelNote: fuelNote(),
    cars: Object.fromEntries(cars.map((m) => [m.slug, {
      name: m.fullName, brand: m.brand, l100: m.fuel.l100, method: m.fuel.method, tank: m.tank,
      price: m.price?.min || null, stopped: m.status === 'ngung-ban',
    }])),
  };

  return {
    view: 'pages/chi-phi',
    data: {
      ...meta({
        title: 'Tính chi phí nuôi xe máy mỗi tháng',
        description: 'Nuôi xe máy mỗi tháng hết bao nhiêu? Nhập quãng đường một lần, chọn tới 4 xe để so tiền xăng, nhớt, bảo dưỡng, gửi xe cạnh nhau. Miễn phí.',
        path: '/chi-phi-nuoi-xe',
        current: '/chi-phi-nuoi-xe',
        crumbs: [{ name: 'Chi phí nuôi xe', path: '/chi-phi-nuoi-xe' }],
      }),
      pgFrame: true,
      fuelExample: xang.example, fuelNote: fuelNote(),
      maxCars: MAX_CARS,
      brands: [...new Set(cars.map((m) => m.brand))],
      fieldsDi: ['km', 'days', 'weekend', 'price'].map((id) => fieldView(FIELDS.find((f) => f.id === id), d)),
      fieldsKhac: ['parking', 'wash', 'oilCost', 'oilKm', 'service', 'insurance'].map((id) => fieldView(FIELDS.find((f) => f.id === id), d)),
      car: { slug: a.slug, name: a.fullName, l100: toInput(a.fuel.l100), hint: l100Hint(a) },
      km: formatSo(r.km),
      table,
      sourceDate: formatDate(xe.updated()),
      faq: faq(a, d.price),
      clientJson: JSON.stringify(clientData).replace(/</g, '\\u003c'),
    },
  };
}

// Câu hỏi thường gặp: số tính bằng model, không viết tay.
function faq(a, price) {
  const f25 = monthly({ kmPerDay: 25, daysPerMonth: 26, l100: 2.0, fuelPrice: price });
  const ab = monthly({ kmPerDay: 30, daysPerMonth: 26, l100: a.fuel.l100, fuelPrice: price });
  return [
    { q: 'Đi 25 km mỗi ngày thì tốn bao nhiêu tiền xăng một tháng?',
      a: `Với xe ăn 2 L/100 km, đi 26 ngày, xăng ${formatVND(price)}/lít: khoảng ${formatVND(f25.total)} mỗi tháng (${formatSo(f25.litres, 1)} lít).` },
    { q: `${a.fullName} đi làm 30 km/ngày tốn bao nhiêu tiền xăng?`,
      a: `Theo mức ${formatSo(a.fuel.l100, 2)} L/100 km hãng công bố: ${formatSo(ab.km)} km/tháng, hết ${formatSo(ab.litres, 1)} lít, khoảng ${formatVND(ab.total)} với xăng ${formatVND(price)}/lít.` },
    { q: 'Số ăn xăng của hãng có đúng với thực tế không?',
      a: 'Hãng đo trong điều kiện chuẩn, nên thực tế thường khác tùy cách chạy, tải và đường. Bạn có thể sửa ô mức ăn xăng trên thẻ của từng xe theo số bạn đo được.' },
  ];
}
