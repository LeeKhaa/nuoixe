// Trang công cụ Chi phí nuôi xe. Controller chỉ chuẩn bị dữ liệu: số mặc định, danh sách xe,
// kết quả mặc định (tính bằng model để trang có số ngay cả khi chưa chạy JavaScript).
import { ron95, fuelNote } from '../models/xang.model.js';
import * as xe from '../models/xe.model.js';
import { monthly } from '../models/chiphi.model.js';
import { FIELDS } from '../models/chiphi.fields.js';
import { formatVND, formatSo, toInput } from '../models/so.js';
import { meta, formatDate } from './shared.js';

const xang = ron95();
export const DEFAULT_CAR = 'air-blade-160';
export const DEFAULT_CAR_B = 'vario-160';

export function defaults() {
  return { km: 30, days: 26, weekend: null, price: xang.price, parking: null, wash: null, oilCost: null, oilKm: null, service: null, insurance: null };
}

// Xe chọn được: có mức ăn xăng. Nhóm theo hãng, xe ngừng bán ghi chú.
function carOptions(selected) {
  const cars = xe.all().filter((m) => m.fuel);
  const brands = [...new Set(cars.map((m) => m.brand))];
  return brands.map((brand) => ({
    brand,
    cars: cars.filter((m) => m.brand === brand).map((m) => ({
      slug: m.slug,
      label: m.name + (m.status === 'ngung-ban' ? ' (ngừng bán)' : '') + (m.fuel.method === 'udc' ? ' – đo cách mới' : ''),
      selected: m.slug === selected,
    })),
  }));
}

export const priceHint = () => `Mới nhất: ${formatVND(xang.price)}/lít (${fuelNote()}).`;

function fieldView(f, values, car = 'a', l100) {
  const id = f.id + (car === 'b' && f.group === 'xe' ? '2' : '');
  const value = f.id === 'l100' ? l100 : values[f.id];
  return {
    id, name: id, label: f.label, unit: f.unit,
    inputmode: f.decimal ? 'decimal' : 'numeric',
    placeholder: f.placeholder || '',
    hint: f.id === 'l100' ? 'Số hãng công bố.' : f.id === 'price' && !xang.example ? priceHint() : f.hint || '',
    value: toInput(value),
    required: !!f.required,
    // Nút đưa ô giá xăng về giá mới nhất (giá site tự cập nhật mỗi ngày); tắt khi đang dùng đúng giá đó
    action: f.id === 'price' && !xang.example ? (value === xang.price ? 'Đang dùng giá mới nhất' : 'Dùng giá mới nhất') : '',
    actionDisabled: f.id === 'price' && value === xang.price,
  };
}

export function chiPhi() {
  const d = defaults();
  const a = xe.bySlug(DEFAULT_CAR);
  const b = xe.bySlug(DEFAULT_CAR_B);
  const r = monthly({ kmPerDay: d.km, daysPerMonth: d.days, l100: a.fuel.l100, fuelPrice: d.price, tank: a.tank });
  const chung = FIELDS.filter((f) => f.group === 'chung');
  const perCar = FIELDS.filter((f) => f.group === 'xe');

  // Dữ liệu cho JavaScript trên trình duyệt (gọn: chỉ thứ JS cần)
  const clientData = {
    defaults: d,
    defaultCar: DEFAULT_CAR,
    defaultCarB: DEFAULT_CAR_B,
    fuelExample: xang.example, fuelNote: fuelNote(),
    cars: Object.fromEntries(xe.all().filter((m) => m.fuel).map((m) => [m.slug, { name: m.fullName, l100: m.fuel.l100, method: m.fuel.method, tank: m.tank }])),
  };

  return {
    view: 'pages/chi-phi',
    data: {
      ...meta({
        title: 'Tính chi phí nuôi xe máy mỗi tháng',
        description: 'Nuôi xe máy mỗi tháng hết bao nhiêu? Tính tiền xăng, gửi xe, nhớt, bảo dưỡng theo mẫu xe và quãng đường của bạn. So 2 xe cạnh nhau. Miễn phí.',
        path: '/chi-phi-nuoi-xe',
        current: '/chi-phi-nuoi-xe',
        crumbs: [{ name: 'Chi phí nuôi xe', path: '/chi-phi-nuoi-xe' }],
      }),
      fuelExample: xang.example, fuelNote: fuelNote(),
      carsA: carOptions(DEFAULT_CAR),
      carsB: carOptions(DEFAULT_CAR_B),
      fieldsXe: chung.slice(0, 4).map((f) => fieldView(f, d)),
      fieldsKhac: chung.slice(4).map((f) => fieldView(f, d)),
      fieldsA: perCar.map((f) => fieldView(f, d, 'a', a.fuel.l100)),
      fieldsB: perCar.map((f) => fieldView(f, d, 'b', b.fuel.l100)),
      result: {
        title: `Nuôi ${a.fullName} mỗi tháng`,
        total: formatSo(r.total),
        yearly: formatVND(r.yearly),
        perKm: formatVND(r.perKm),
        km: formatSo(r.km),
        litres: formatSo(r.litres, 1),
        refuels: formatSo(r.refuels, 1),
        rows: r.items.map((i) => ({ label: i.label, value: formatVND(i.cost), share: (i.share * 100).toFixed(1) + '%' })),
      },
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
      a: 'Hãng đo trong điều kiện chuẩn, nên thực tế thường khác tùy cách chạy, tải và đường. Bạn có thể sửa ô "Mức ăn xăng" theo số bạn đo được.' },
  ];
}
