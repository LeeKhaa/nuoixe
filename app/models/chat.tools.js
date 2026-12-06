// Công cụ cho trợ lý AI: AI chỉ chọn công cụ + tham số; số do model của site tính.
// Mỗi công cụ trả { data, summary, links }: data cho AI viết câu trả lời, summary là câu trả lời dự phòng
// (dùng khi AI lỗi hoặc AI viết số không khớp), links là đường dẫn tới công cụ trên site.
import * as xe from './xe.model.js';
import { monthly } from './chiphi.model.js';
import { plan } from './tragop.model.js';
import { ron95, fuelNote } from './xang.model.js';
import { formatSo, formatVND } from './so.js';

const DAYS = 26;
const pct = (x, d = 1) => `${formatSo(x * 100, d)}%`;
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);

// Tìm xe theo tên người dùng gõ: "ab 160", "air blade 160", "vison" → slug
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase().replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2').replace(/[^a-z0-9]+/g, ' ').trim();
const ALIASES = { ab: 'air blade', sh: 'sh mode', wave: 'wave alpha', ex: 'exciter' };
export function findCar(q) {
  if (!q) return null;
  let n = norm(q);
  for (const [k, v] of Object.entries(ALIASES)) n = n.replace(new RegExp(`\\b${k}\\b`), v);
  const cars = xe.withPage();
  const exact = cars.find((m) => norm(m.slug.replace(/-/g, ' ')) === n || norm(m.name) === n || norm(m.fullName) === n);
  if (exact) return exact;
  // Mọi từ trong câu hỏi đều có trong tên xe; ưu tiên tên ngắn (khớp sát hơn)
  const words = n.split(' ').filter((w) => w && !['honda', 'yamaha', 'xe'].includes(w));
  if (!words.length) return null;
  return cars.filter((m) => words.every((w) => norm(`${m.fullName} ${m.slug}`).split(' ').includes(w)))
    .sort((a, b) => a.name.length - b.name.length)[0] || null;
}

const carList = () => xe.withPage().map((m) => m.name).join(', ');
const notFound = (q) => ({ error: `Không tìm thấy xe "${q}". Các xe có dữ liệu: ${carList()}.`, links: [{ href: '/xe', label: 'Danh sách xe' }] });

export const TOOLS = [
  {
    name: 'tinh_chi_phi',
    description: 'Tính tiền xăng mỗi tháng của một xe máy theo quãng đường. Dùng khi hỏi tốn bao nhiêu xăng, chi phí đi lại.',
    parameters: { type: 'object', properties: {
      xe: { type: 'string', description: 'Tên mẫu xe, ví dụ "Air Blade 160". Bỏ trống nếu người dùng cho mức ăn xăng.' },
      km_moi_ngay: { type: 'number', description: 'Số km đi mỗi ngày (cả đi và về).' },
      ngay_moi_thang: { type: 'number', description: 'Số ngày đi mỗi tháng. Mặc định 26.' },
      l100: { type: 'number', description: 'Mức ăn xăng L/100 km nếu người dùng tự cho.' },
      gia_xang: { type: 'number', description: 'Giá xăng đồng/lít nếu người dùng tự cho.' },
    }, required: ['km_moi_ngay'] },
  },
  {
    name: 'tinh_tra_gop',
    description: 'Tính tiền trả góp mỗi tháng, tổng lãi, lãi suất thật của gói trả góp xe máy.',
    parameters: { type: 'object', properties: {
      xe: { type: 'string', description: 'Tên mẫu xe để lấy giá đề xuất, nếu người dùng không cho giá.' },
      gia_xe: { type: 'number', description: 'Giá xe (đồng).' },
      tra_truoc_phan_tram: { type: 'number', description: 'Trả trước bao nhiêu % giá xe. Mặc định 30.' },
      ky_han_thang: { type: 'number', description: 'Số tháng trả góp (6–36). Mặc định 12.' },
      lai_suat_thang: { type: 'number', description: 'Lãi suất %/tháng. Gói 0% thì 0.' },
      kieu_lai: { type: 'string', enum: ['giam-dan', 'phang'], description: 'giam-dan (trên dư nợ còn lại) hoặc phang (trên số vay ban đầu). Mặc định giam-dan.' },
      bao_hiem_phan_tram: { type: 'number', description: 'Bảo hiểm khoản vay, % khoản vay.' },
      phi_thu_ho_thang: { type: 'number', description: 'Phí thu hộ mỗi tháng (đồng).' },
    }, required: ['lai_suat_thang'] },
  },
  {
    name: 'tra_cuu_xe',
    description: 'Tra giá đề xuất, mức ăn xăng, dung tích bình của một mẫu xe máy.',
    parameters: { type: 'object', properties: { xe: { type: 'string', description: 'Tên mẫu xe.' } }, required: ['xe'] },
  },
  {
    name: 'so_sanh_xe',
    description: 'So 2 mẫu xe máy: giá, mức ăn xăng, tiền xăng mỗi tháng.',
    parameters: { type: 'object', properties: {
      xe_a: { type: 'string' }, xe_b: { type: 'string' },
      km_moi_ngay: { type: 'number', description: 'Mặc định 30.' },
    }, required: ['xe_a', 'xe_b'] },
  },
  {
    name: 'gia_xang',
    description: 'Giá xăng RON 95 site đang dùng để tính.',
    parameters: { type: 'object', properties: {} },
  },
];

const run = {
  tinh_chi_phi(a) {
    const car = a.xe ? findCar(a.xe) : null;
    if (a.xe && !car && !a.l100) return notFound(a.xe);
    const xang = ron95();
    const l100 = num(a.l100, car?.fuel.l100);
    const km = num(a.km_moi_ngay, null);
    if (!l100) return { error: 'Cần tên xe hoặc mức ăn xăng (L/100 km).', links: [{ href: '/chi-phi-nuoi-xe', label: 'Công cụ chi phí' }] };
    if (!(km > 0 && km <= 500)) return { error: 'Cần số km mỗi ngày (từ 1 đến 500).', links: [] };
    const days = Math.min(31, Math.max(1, num(a.ngay_moi_thang, DAYS)));
    const price = num(a.gia_xang, xang.price);
    const r = monthly({ kmPerDay: km, daysPerMonth: days, l100, fuelPrice: price });
    const name = car ? car.fullName : `xe ăn ${formatSo(l100, 2)} L/100 km`;
    const data = { xe: name, km_moi_ngay: km, ngay_moi_thang: days, l100: formatSo(l100, 2), km_thang: formatSo(r.km), lit_thang: formatSo(r.litres, 1), gia_xang: formatVND(price), tien_xang_thang: formatVND(r.total), gia_xang_la_vi_du: !a.gia_xang && xang.example, do_cach_moi_UDC: car?.fuel.method === 'udc' };
    return {
      data,
      summary: `${name} đi ${formatSo(km)} km/ngày, ${days} ngày/tháng (${data.km_thang} km) hết khoảng ${data.lit_thang} lít, tiền xăng khoảng ${data.tien_xang_thang} mỗi tháng với xăng ${data.gia_xang}/lít. Số tham khảo.`,
      links: [{ href: `/chi-phi-nuoi-xe${car ? `?xe=${car.slug}` : ''}`, label: 'Tính đủ chi phí nuôi xe' }],
    };
  },
  tinh_tra_gop(a) {
    const car = a.xe ? findCar(a.xe) : null;
    const price = num(a.gia_xe, car?.price.min);
    if (!price) return a.xe && !car ? notFound(a.xe) : { error: 'Cần giá xe hoặc tên mẫu xe.', links: [{ href: '/tra-gop-xe-may', label: 'Công cụ trả góp' }] };
    const months = Math.round(Math.min(36, Math.max(6, num(a.ky_han_thang, 12))));
    const downPct = Math.min(90, Math.max(0, num(a.tra_truoc_phan_tram, 30)));
    const method = a.kieu_lai === 'phang' ? 'phang' : 'giam-dan';
    const rate = Math.min(10, Math.max(0, num(a.lai_suat_thang, 0)));
    const p = plan({ price, downPct, months, ratePct: rate, method, insurancePct: num(a.bao_hiem_phan_tram, 0), feeMonthly: num(a.phi_thu_ho_thang, 0) });
    const data = { gia_xe: formatVND(price), xe: car?.fullName || null, tra_truoc: formatVND(p.down), so_vay: formatVND(p.loan), ky_han_thang: months, lai_suat_quang_cao: `${String(rate).replace('.', ',')}%/tháng`, kieu_lai: method === 'phang' ? 'lãi phẳng' : 'lãi giảm dần', tra_moi_thang: formatVND(p.monthly), tong_lai: formatVND(p.interest), tong_phi: formatVND(p.fees), dat_hon_mua_thang: formatVND(p.totalExtra), lai_suat_that_nam: `${pct(p.realYearly)}/năm` };
    return {
      data,
      summary: `Vay ${data.so_vay} (trả trước ${data.tra_truoc}) trong ${months} tháng, ${data.kieu_lai} ${data.lai_suat_quang_cao}: trả ${data.tra_moi_thang} mỗi tháng, tổng lãi ${data.tong_lai}, đắt hơn mua thẳng ${data.dat_hon_mua_thang}, lãi suất thật ${data.lai_suat_that_nam}. Số tham khảo, hợp đồng thật có thể khác.`,
      links: [{ href: `/tra-gop-xe-may?gia=${price}`, label: 'Mở công cụ trả góp' }],
    };
  },
  tra_cuu_xe(a) {
    const m = findCar(a.xe);
    if (!m) return notFound(a.xe);
    const range = m.price.min === m.price.max ? formatVND(m.price.min) : `${formatVND(m.price.min)} – ${formatVND(m.price.max)}`;
    const data = { xe: m.fullName, loai: m.typeLabel, tinh_trang: m.statusLabel, gia_de_xuat: range, an_xang: `${formatSo(m.fuel.l100, 2)} L/100 km`, km_moi_lit: formatSo(m.kmPerLitre, 1), binh_xang: `${formatSo(m.tank, 1)} lít`, do_cach_moi_UDC: m.fuel.method === 'udc', ngay_tra: xe.updated().split('-').reverse().join('/') };
    return {
      data,
      summary: `${m.fullName}: giá đề xuất ${range}, ăn xăng ${data.an_xang} (khoảng ${data.km_moi_lit} km/lít), bình xăng ${data.binh_xang}. Số hãng công bố, tra ngày ${data.ngay_tra}.`,
      links: [{ href: `/xe/${m.slug}`, label: `Trang ${m.name}` }],
    };
  },
  so_sanh_xe(a) {
    const A = findCar(a.xe_a), B = findCar(a.xe_b);
    if (!A) return notFound(a.xe_a);
    if (!B) return notFound(a.xe_b);
    const km = Math.min(500, Math.max(1, num(a.km_moi_ngay, 30)));
    const price = ron95().price;
    const fa = monthly({ kmPerDay: km, daysPerMonth: DAYS, l100: A.fuel.l100, fuelPrice: price });
    const fb = monthly({ kmPerDay: km, daysPerMonth: DAYS, l100: B.fuel.l100, fuelPrice: price });
    const warn = xe.fuelWarning(A, B);
    const data = { km_moi_ngay: km, xe_a: { ten: A.fullName, gia_tu: formatVND(A.price.min), an_xang: `${formatSo(A.fuel.l100, 2)} L/100 km`, tien_xang_thang: formatVND(fa.total) }, xe_b: { ten: B.fullName, gia_tu: formatVND(B.price.min), an_xang: `${formatSo(B.fuel.l100, 2)} L/100 km`, tien_xang_thang: formatVND(fb.total) }, chenh_tien_xang_thang: formatVND(Math.abs(fa.total - fb.total)), chenh_gia: formatVND(Math.abs(A.price.min - B.price.min)), canh_bao: warn };
    return {
      data,
      summary: `${A.fullName}: từ ${data.xe_a.gia_tu}, ${data.xe_a.an_xang}, tiền xăng ${data.xe_a.tien_xang_thang}/tháng. ${B.fullName}: từ ${data.xe_b.gia_tu}, ${data.xe_b.an_xang}, tiền xăng ${data.xe_b.tien_xang_thang}/tháng (đi ${formatSo(km)} km/ngày).${warn ? ` ${warn}` : ''} Số tham khảo.`,
      links: [{ href: `/chi-phi-nuoi-xe?xe=${A.slug}&xe2=${B.slug}`, label: 'So chi phí 2 xe' }],
    };
  },
  gia_xang() {
    const x = ron95();
    const data = { gia_ron95: formatVND(x.price), la_so_vi_du: !!x.example, ghi_chu: fuelNote() };
    return { data, summary: `Site đang tính với xăng ${data.gia_ron95}/lít (${data.ghi_chu}${x.example ? ', hãy sửa theo giá gần bạn trong công cụ' : ''}).`, links: [{ href: '/chi-phi-nuoi-xe', label: 'Công cụ chi phí' }] };
  },
};

export function execute(name, args = {}) {
  if (!run[name]) return { error: `Không có công cụ ${name}.`, links: [] };
  try { return run[name](args || {}); } catch (e) { return { error: 'Không tính được với số này.', links: [] }; }
}
