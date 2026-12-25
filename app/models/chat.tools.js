// Công cụ cho trợ lý AI: AI chỉ chọn công cụ + tham số; số do model của site tính.
// Mỗi công cụ trả { data, summary, links }: data cho AI viết câu trả lời, summary là câu trả lời dự phòng
// (dùng khi AI lỗi hoặc AI viết số không khớp), links là đường dẫn tới công cụ trên site.
import * as xe from './xe.model.js';
import { monthly } from './chiphi.model.js';
import { plan } from './tragop.model.js';
import { ron95, fuelNote } from './xang.model.js';
import { formatSo, formatVND } from './so.js';
import { findCar, findCars, sameName } from './xe.ten.js';
import { rollOn } from './lanbanh.model.js';
import { transfer } from './sangten.model.js';
import { check as khiThai, describe as khiThaiText } from './khithai.model.js';
import { fold as foldPhat, money as phatMoney } from './mucphat.model.js';
import { OTO_TOOLS, otoRun, findOto } from './chat.oto.js';
import feesLanBanh from '../../data/phi-lan-banh.json' with { type: 'json' };
import feesSangTen from '../../data/phi-sang-ten.json' with { type: 'json' };
import rulesKhiThai from '../../data/khi-thai.json' with { type: 'json' };
import phat from '../../data/phat-xe-may.json' with { type: 'json' };
import phatOto from '../../data/phat-o-to.json' with { type: 'json' };

const DAYS = 26;
const pct = (x, d = 1) => `${formatSo(x * 100, d)}%`;
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);

// Tìm xe theo tên người dùng gõ: "air blade", "airblade 160", "ab", "vison" (xem xe.ten.js)
export { findCar };
const carList = () => xe.withPage().map((m) => m.name).join(', ');
const notFound = (q) => ({ error: `Web chưa có dữ liệu xe "${q}". Các xe có dữ liệu: ${carList()}.`, links: [{ href: '/xe', label: 'Danh sách xe' }] });
// Tên chung nhiều bản ("Air Blade" = 125 và 160): ghi các bản còn lại để trợ lý nói rõ đang tính bản nào
const others = (q, car) => { const o = sameName(q, car); return o.length ? { ban_khac_cung_ten: o.map((m) => m.fullName) } : {}; };
const minPrice = (m) => m.price.min;
const AREAS = { 'ha-noi-hcm': 'kv1', 'tinh-khac': 'kv2' };
const areaOf = (v) => AREAS[v] || (/(tinh|khac|kv2)/.test(String(v || '')) ? 'kv2' : 'kv1');
const PLACES = rulesKhiThai.places.map((p) => p.value);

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
    name: 'tim_xe',
    description: 'Gợi ý xe máy theo ngân sách, xếp theo tổng chi phí 3 năm (giá lăn bánh + tiền xăng). Dùng khi hỏi nên mua xe nào, xe nào rẻ, xe nào tiết kiệm xăng trong tầm tiền.',
    parameters: { type: 'object', properties: {
      toi_da_trieu: { type: 'number', description: 'Ngân sách tối đa, triệu đồng. Ví dụ 35.' },
      toi_thieu_trieu: { type: 'number', description: 'Ngân sách tối thiểu, triệu đồng. Mặc định 0.' },
      loai: { type: 'string', enum: ['tay-ga', 'xe-so', 'con-tay'], description: 'Loại xe nếu người dùng nói.' },
      hang: { type: 'string', enum: ['Honda', 'Yamaha'], description: 'Hãng nếu người dùng nói.' },
      km_moi_ngay: { type: 'number', description: 'Mặc định 30.' },
      khu_vuc: { type: 'string', enum: ['ha-noi-hcm', 'tinh-khac'], description: 'Nơi đăng ký xe. Mặc định ha-noi-hcm.' },
    } },
  },
  {
    name: 'gia_lan_banh',
    description: 'Giá lăn bánh xe máy mới = giá xe + lệ phí trước bạ + biển số + bảo hiểm bắt buộc.',
    parameters: { type: 'object', properties: {
      xe: { type: 'string', description: 'Tên mẫu xe (lấy giá đề xuất bản rẻ nhất).' },
      gia_xe: { type: 'number', description: 'Giá xe (đồng) nếu người dùng cho.' },
      khu_vuc: { type: 'string', enum: ['ha-noi-hcm', 'tinh-khac'], description: 'Nơi đăng ký xe. Mặc định ha-noi-hcm.' },
    } },
  },
  {
    name: 'muc_phat',
    description: 'Tra mức phạt vi phạm giao thông xe máy hoặc ô tô, xe khách, xe tải (Nghị định 168/2024, sửa đổi bởi Nghị định 238/2026). Ví dụ: vượt đèn đỏ, nồng độ cồn, không mũ bảo hiểm, không thắt dây an toàn, quá tải, quá tốc độ.',
    parameters: { type: 'object', properties: {
      loi: { type: 'string', description: 'Lỗi vi phạm, vài chữ chính. Ví dụ "đèn đỏ", "nồng độ cồn".' },
      loai_xe: { type: 'string', enum: ['xe_may', 'o_to'], description: 'xe_may (mô tô, xe gắn máy) hoặc o_to (ô tô con, xe khách, xe tải). Mặc định xe_may.' },
    }, required: ['loi'] },
  },
  {
    name: 'phi_sang_ten',
    description: 'Phí sang tên xe máy cũ (lệ phí trước bạ lần 2 + lệ phí cấp đổi đăng ký).',
    parameters: { type: 'object', properties: {
      xe: { type: 'string', description: 'Tên mẫu xe (lấy giá xe mới).' },
      gia_xe_moi: { type: 'number', description: 'Giá xe mới cùng loại (đồng) nếu người dùng cho.' },
      so_nam_da_dung: { type: 'number', description: 'Xe đã dùng bao nhiêu năm.' },
      doi_bien: { type: 'boolean', description: 'Có đổi biển số mới không. Mặc định không.' },
    }, required: ['so_nam_da_dung'] },
  },
  {
    name: 'kiem_dinh_khi_thai',
    description: 'Xe máy có phải kiểm định khí thải không, từ khi nào, mức khí thải theo năm sản xuất (Quyết định 13/2026/QĐ-TTg).',
    parameters: { type: 'object', properties: {
      noi: { type: 'string', enum: ['ha-noi', 'tp-hcm', 'hai-phong', 'hue', 'da-nang', 'can-tho', 'tinh-khac'], description: 'Nơi xe chạy. Mặc định ha-noi.' },
      nam_san_xuat: { type: 'number', description: 'Năm sản xuất xe.' },
      xe_50cc: { type: 'boolean', description: 'Xe 50 cc thì true.' },
    }, required: ['nam_san_xuat'] },
  },
  {
    name: 'gia_xang',
    description: 'Giá xăng RON 95 site đang dùng để tính.',
    parameters: { type: 'object', properties: {} },
  },
  ...OTO_TOOLS,
];

// AI hay gọi nhầm công cụ xe máy với tên ô tô ("Vios lăn bánh bao nhiêu"): chuyển sang công cụ ô tô tương ứng
const SANG_OTO = {
  tra_cuu_xe: 'gia_o_to',
  gia_lan_banh: 'gia_o_to',
  tinh_tra_gop: 'tra_gop_o_to',
};

const run = {
  ...otoRun,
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
    const data = { xe: name, km_moi_ngay: km, ngay_moi_thang: days, l100: formatSo(l100, 2), km_thang: formatSo(r.km), lit_thang: formatSo(r.litres, 1), gia_xang: formatVND(price), tien_xang_thang: formatVND(r.total), gia_xang_la_vi_du: !a.gia_xang && xang.example, do_cach_moi_UDC: car?.fuel.method === 'udc', ...(car ? others(a.xe, car) : {}) };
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
    const data = { gia_xe: formatVND(price), xe: car?.fullName || null, tra_truoc: formatVND(p.down), so_vay: formatVND(p.loan), ky_han_thang: months, lai_suat_quang_cao: `${String(rate).replace('.', ',')}%/tháng`, kieu_lai: method === 'phang' ? 'lãi phẳng' : 'lãi giảm dần', tra_moi_thang: formatVND(p.monthly), tong_lai: formatVND(p.interest), tong_phi: formatVND(p.fees), dat_hon_mua_thang: formatVND(p.totalExtra), lai_suat_that_nam: `${pct(p.realYearly)}/năm`, ...(car && !a.gia_xe ? { ...others(a.xe, car), gia_la_ban_re_nhat: true } : {}) };
    return {
      data,
      summary: `Vay ${data.so_vay} (trả trước ${data.tra_truoc}) trong ${months} tháng, ${data.kieu_lai} ${data.lai_suat_quang_cao}: trả ${data.tra_moi_thang} mỗi tháng, tổng lãi ${data.tong_lai}, đắt hơn mua thẳng ${data.dat_hon_mua_thang}, lãi suất thật ${data.lai_suat_that_nam}. Số tham khảo, hợp đồng thật có thể khác.`,
      links: [{ href: `/tra-gop-xe-may?gia=${price}`, label: 'Mở công cụ trả góp' }],
    };
  },
  tra_cuu_xe(a) {
    // Tên chung nhiều bản ("Air Blade", "SH", "Winner"): trả đủ các bản, tối đa 4
    const cars = (findCars(a.xe)[0]?.cars || []).slice(0, 4);
    if (!cars.length) return notFound(a.xe);
    const one = (m) => {
      const range = m.price.min === m.price.max ? formatVND(m.price.min) : `${formatVND(m.price.min)} – ${formatVND(m.price.max)}`;
      const d = { xe: m.fullName, loai: m.typeLabel, tinh_trang: m.statusLabel, gia_de_xuat: range, an_xang: `${formatSo(m.fuel.l100, 2)} L/100 km`, km_moi_lit: formatSo(m.kmPerLitre, 1), binh_xang: `${formatSo(m.tank, 1)} lít`, do_cach_moi_UDC: m.fuel.method === 'udc' };
      return { d, text: `${m.fullName} (${m.typeLabel.toLowerCase()}${m.status === 'dang-ban' ? '' : `, ${m.statusLabel.toLowerCase()}`}): giá đề xuất ${range}, ăn xăng ${d.an_xang} (khoảng ${d.km_moi_lit} km/lít), bình xăng ${d.binh_xang}.` };
    };
    const rows = cars.map(one);
    const ngay = xe.updated().split('-').reverse().join('/');
    const data = rows.length === 1 ? { ...rows[0].d, ngay_tra: ngay } : { so_ban: rows.length, cac_ban: rows.map((r) => r.d), ngay_tra: ngay };
    return {
      data,
      summary: `${rows.length > 1 ? `Web có ${rows.length} mẫu xe khớp tên này. ` : ''}${rows.map((r) => r.text).join(' ')} Số hãng công bố, tra ngày ${ngay}.`,
      links: cars.slice(0, 3).map((m) => ({ href: `/xe/${m.slug}`, label: `Trang ${m.name}` })),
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
  tim_xe(a) {
    const max = num(a.toi_da_trieu, null), min = num(a.toi_thieu_trieu, 0);
    if (!(max > 0)) return { error: 'Cần ngân sách tối đa (triệu đồng).', links: [{ href: '/tim-xe', label: 'Công cụ tìm xe' }] };
    const km = Math.min(500, Math.max(1, num(a.km_moi_ngay, 30)));
    const area = areaOf(a.khu_vuc);
    const fuel = ron95().price;
    const list = xe.withPage().filter((m) => m.status === 'dang-ban' && minPrice(m) <= max * 1e6 && minPrice(m) >= min * 1e6
      && (!a.loai || m.type === a.loai) && (!a.hang || m.brand.toLowerCase() === String(a.hang).toLowerCase()))
      .map((m) => {
        const lan = rollOn(minPrice(m), area, feesLanBanh).total;
        const xang = monthly({ kmPerDay: km, daysPerMonth: DAYS, l100: m.fuel.l100, fuelPrice: fuel }).total;
        return { m, lan, xang, tong: lan + xang * 36 };
      }).sort((x, y) => x.tong - y.tong).slice(0, 5);
    if (!list.length) return { error: `Web không có xe đang bán nào giá từ ${formatSo(min)} đến ${formatSo(max)} triệu${a.loai ? ` loại ${xe.TYPES[a.loai]}` : ''}.`, links: [{ href: '/tim-xe', label: 'Công cụ tìm xe' }] };
    const data = { ngan_sach: `${formatSo(min)}–${formatSo(max)} triệu`, km_moi_ngay: km, khu_vuc: feesLanBanh.bienSo.areas[area].label, xe_goi_y: list.map((x) => ({ xe: x.m.fullName, loai: x.m.typeLabel, gia_tu: formatVND(minPrice(x.m)), lan_banh: formatVND(x.lan), tien_xang_thang: formatVND(x.xang), tong_3_nam: formatVND(x.tong) })) };
    return {
      data,
      summary: `Xe rẻ nhất sau 3 năm trong tầm ${data.ngan_sach} (đi ${formatSo(km)} km/ngày, đăng ký ${data.khu_vuc}): ${data.xe_goi_y.map((x) => `${x.xe} lăn bánh ${x.lan_banh}, xăng ${x.tien_xang_thang}/tháng`).join('; ')}. Số tham khảo.`,
      links: [{ href: '/tim-xe', label: 'Tìm xe hợp với bạn' }, ...list.slice(0, 2).map((x) => ({ href: `/xe/${x.m.slug}`, label: `Trang ${x.m.name}` }))],
    };
  },
  gia_lan_banh(a) {
    const car = a.xe ? findCar(a.xe) : null;
    const price = num(a.gia_xe, car ? minPrice(car) : null);
    if (!price) return a.xe && !car ? notFound(a.xe) : { error: 'Cần giá xe hoặc tên mẫu xe.', links: [{ href: '/gia-lan-banh', label: 'Công cụ giá lăn bánh' }] };
    const area = areaOf(a.khu_vuc);
    const r = rollOn(price, area, feesLanBanh);
    const data = { xe: car?.fullName || null, gia_xe: formatVND(price), khu_vuc: feesLanBanh.bienSo.areas[area].label, cac_khoan: r.items.map((i) => ({ khoan: i.label, tien: formatVND(i.cost) })), tong_lan_banh: formatVND(r.total), chua_gom_chenh_gia_dai_ly: true, ...(car && !a.gia_xe ? { ...others(a.xe, car), gia_la_ban_re_nhat: true } : {}) };
    return {
      data,
      summary: `${car ? `${car.fullName} giá ${data.gia_xe}` : `Xe giá ${data.gia_xe}`}, đăng ký ${data.khu_vuc}: ${data.cac_khoan.map((k) => `${k.khoan} ${k.tien}`).join(', ')}. Lăn bánh khoảng ${data.tong_lan_banh}, chưa gồm chênh giá đại lý.`,
      links: [{ href: car ? `/gia-lan-banh/${car.slug}` : '/gia-lan-banh', label: 'Tính giá lăn bánh' }],
    };
  },
  muc_phat(a) {
    // Ô tô khi gọi rõ loai_xe hoặc câu hỏi nói ô tô, xe khách, xe tải
    const oto = a.loai_xe === 'o_to' || (a.loai_xe !== 'xe_may' && /\b(o ?to|xe (hoi|con|khach|tai|dau keo|container))\b/.test(foldPhat(a.loi || '')));
    const P = oto ? { d: phatOto, href: '/muc-phat-o-to', ten: 'ô tô' } : { d: phat, href: '/muc-phat-xe-may', ten: 'xe máy' };
    const STOP = new Set(['loi', 'phat', 'bao', 'nhieu', 'tien', 'xe', 'may', 'muc', 'bi', 'khi', 'thi', 'co', 'khong', 'la', 'gi', 'cua', 'nam', 'moi', 'o', 'to', 'oto', 'hoi']);
    // Cách gọi đời thường → chữ trong tên lỗi ("uống rượu" = nồng độ cồn, "nẹt pô" = rú ga)
    const SYN = { ruou: 'nong do con', bia: 'nong do con', say: 'nong do con', nhau: 'nong do con', con: 'nong do con', mu: 'mu bao hiem', non: 'mu bao hiem', bang: 'bang lai', gplx: 'bang lai', dien: 'dien thoai', toc: 'toc do', day: 'day an toan' };
    const raw = foldPhat(a.loi || '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w));
    const words = [...new Set(raw.flatMap((w) => (SYN[w] ? SYN[w].split(' ') : [w])))];
    if (!words.length) return { error: 'Cần tên lỗi vi phạm, ví dụ "vượt đèn đỏ".', links: [{ href: P.href, label: 'Tra mức phạt' }] };
    // Khớp nguyên chữ; cần ít nhất nửa số chữ người dùng gõ ("bay trên trời" không ra lỗi nào)
    const need = Math.max(1, Math.ceil(words.length / 2));
    // Cộng thêm khi tên lỗi có đúng cụm chữ đã gõ ("vượt đèn đỏ") hoặc khung % chứa số % đã gõ ("quá tải 60%")
    const phrase = raw.join(' ');
    const pct = Number(foldPhat(a.loi || '').match(/(\d+)\s*%/)?.[1]);
    const inPct = (name) => [...name.matchAll(/tren (\d+)%(?: den (\d+)%)?/g)].some(([, lo, hi]) => pct > Number(lo) && (!hi || pct <= Number(hi)));
    const scored = P.d.items.map((i) => {
      const f = foldPhat(i.name).replace(/[^a-z0-9% ]/g, ' ').replace(/\s+/g, ' ');
      const have = new Set(f.split(' '));
      const n = words.filter((w) => have.has(w)).length;
      return { i, n, s: n + (raw.length > 1 && f.includes(phrase) ? raw.length : 0) + (pct && inPct(f) ? 2 : 0) };
    }).filter((x) => x.n >= need).sort((x, y) => y.s - x.s);
    const best = scored.filter((x) => x.s === scored[0]?.s).slice(0, 4);
    if (!best.length) return { error: `Không thấy lỗi "${a.loi}" trong bảng mức phạt ${P.ten} của web.`, links: [{ href: P.href, label: 'Tra mức phạt' }] };
    const data = { loai_xe: P.ten, van_ban: `${P.d.decree.name}${P.d.amend ? `, sửa đổi bởi ${P.d.amend.name}` : ''}`, cac_loi: best.map(({ i }) => ({ loi: i.name, muc_phat: phatMoney(i), ...(i.points ? { tru_diem: `${i.points} điểm` } : {}), ...(i.ban ? { tuoc_bang: i.ban } : {}), ...(i.extra ? { phat_them: i.extra } : {}), can_cu: i.ref })) };
    return {
      data,
      summary: `${data.cac_loi.map((l) => `${l.loi}: ${l.muc_phat} (${l.can_cu})`).join('; ')}. Theo ${data.van_ban}.`,
      links: [{ href: P.href, label: `Bảng mức phạt ${P.ten}` }],
    };
  },
  phi_sang_ten(a) {
    const car = a.xe ? findCar(a.xe) : null;
    const price = num(a.gia_xe_moi, car ? minPrice(car) : null);
    if (!price) return a.xe && !car ? notFound(a.xe) : { error: 'Cần giá xe mới cùng loại hoặc tên mẫu xe.', links: [{ href: '/phi-sang-ten-xe', label: 'Công cụ phí sang tên' }] };
    const y = num(a.so_nam_da_dung, null);
    if (!(y >= 0)) return { error: 'Cần số năm xe đã dùng.', links: [{ href: '/phi-sang-ten-xe', label: 'Công cụ phí sang tên' }] };
    const level = y <= 1 ? 0 : y <= 3 ? 1 : y <= 6 ? 2 : y <= 10 ? 3 : 4;
    const r = transfer(price, level, a.doi_bien ? 'change' : 'keep', feesSangTen);
    const data = { xe: car?.fullName || null, gia_xe_moi: formatVND(price), thoi_gian_da_dung: feesSangTen.remain.levels[level].label, ty_le_con_lai: pct(r.rate, 0), gia_tinh_truoc_ba: formatVND(r.base), le_phi_truoc_ba: formatVND(r.truocBa), le_phi_dang_ky: formatVND(r.reg), tong: formatVND(r.total) };
    return {
      data,
      summary: `Sang tên ${car ? car.fullName : 'xe'} đã dùng ${data.thoi_gian_da_dung.toLowerCase()}: trước bạ ${data.le_phi_truoc_ba} (1% × ${data.gia_tinh_truoc_ba}), lệ phí đăng ký ${data.le_phi_dang_ky}, tổng khoảng ${data.tong}. Số tham khảo, giá tính trước bạ thật theo bảng giá của Bộ Tài chính.`,
      links: [{ href: '/phi-sang-ten-xe', label: 'Tính phí sang tên' }],
    };
  },
  kiem_dinh_khi_thai(a) {
    const year = num(a.nam_san_xuat, null);
    if (!(year >= 1980 && year <= 2100)) return { error: 'Cần năm sản xuất của xe.', links: [{ href: '/kiem-dinh-khi-thai', label: 'Kiểm định khí thải' }] };
    const place = PLACES.includes(a.noi) ? a.noi : 'ha-noi';
    const r = khiThai({ place, kind: a.xe_50cc ? 'gan-may' : 'mo-to', year: Math.round(year) }, rulesKhiThai);
    const t = khiThaiText(r, Math.round(year));
    const data = { noi: r.place.label, loai_xe: r.kind.label, nam_san_xuat: Math.round(year), ket_luan: t.title, muc_khi_thai: t.lead, cac_moc: t.steps.map((s) => `${s.dateText}: ${s.text}${s.note ? ` ${s.note.text}` : ''}`) };
    return {
      data,
      summary: `${data.noi}, ${data.loai_xe.toLowerCase()} sản xuất năm ${data.nam_san_xuat}: ${t.title}. ${t.lead} ${data.cac_moc.join(' ')}`,
      links: [{ href: '/kiem-dinh-khi-thai', label: 'Xe tôi có phải kiểm định?' }],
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
  if (SANG_OTO[name] && args?.xe && !findCar(args.xe) && findOto(args.xe).length) name = SANG_OTO[name];
  try { return run[name](args || {}); } catch (e) { return { error: 'Không tính được với số này.', links: [] }; }
}
