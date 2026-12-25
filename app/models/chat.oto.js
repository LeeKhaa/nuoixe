// Công cụ ô tô cho trợ lý chat: nhận tên xe, tra giá + lăn bánh, gợi ý theo ngân sách, tính vay.
// Không đọc bảng thông số (data/o-to-thong-so.json gần 2 MB) để Worker nhẹ; số chỗ chỉ đổi phí bảo hiểm vài trăm nghìn
// nên lăn bánh ở đây làm tròn triệu, số chính xác ở trang xe.
import * as oto from './oto.model.js';
import { rollOnOto } from './lanbanh-oto.model.js';
import { carLoan, DEFAULTS } from './tragop-oto.model.js';
import { norm, LOOKUP } from './xe.ten.js';
import { formatSo, formatVND } from './so.js';
import fees from '../../data/phi-lan-banh-o-to.json' with { type: 'json' };

const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const trieu = (n) => `${formatSo(Math.round(n / 1e6))} triệu`;
const range = (m) => (m.min === m.max ? `từ ${trieu(m.min)}` : `${trieu(m.min)} – ${trieu(m.max)}`);
const page = (m) => ({ href: `/o-to/${m.slug}`, label: m.fullName });
const LIST = { href: '/o-to', label: 'Bảng giá ô tô' };
const areaOf = (v) => (fees.areas[v] ? v : 'ha-noi');

// ---------- Nhận tên xe ----------
let index;
const names = () => (index ||= oto.all().map((m) => ({ m, short: norm(m.name).split(' '), full: norm(m.fullName).split(' '), brand: norm(m.brand) })));
const has = (words, part) => words.some((_, i) => part.every((w, k) => words[i + k] === w));
const glue = (l) => l.join('');

// Các mẫu khớp câu hỏi: tên dài nhất thắng ("Xpander Cross" thắng "Xpander"); gõ thiếu ("grand i10") thì trả mọi mẫu có cụm đó
export function findOto(text) {
  const words = norm(text).split(' ').filter(Boolean);
  if (!words.length) return [];
  const joined = glue(words);
  const hit = names().filter((x) => has(words, x.full) || (glue(x.short).length >= 3 && (has(words, x.short) || words.includes(glue(x.short)))));
  if (hit.length) {
    const best = Math.max(...hit.map((x) => glue(x.short).length));
    return hit.filter((x) => glue(x.short).length === best).map((x) => x.m);
  }
  if (joined.length < 3 || names().some((x) => x.brand === words.join(' '))) return [];
  return names().filter((x) => has(x.full, words) || glue(x.full).includes(joined)).map((x) => x.m).slice(0, 4);
}

// Câu chỉ gõ tên ô tô ("Vios", "giá CX-5"): trả lời ngay bằng số của web, không cần AI
const EXTRA = new Set(['o', 'to', 'oto', 'hoi', 'lan', 'banh']);
export function isOtoLookup(text, cars = findOto(text)) {
  const own = new Set(cars.flatMap((m) => norm(`${m.fullName} ${m.name}`).split(' ')).concat(cars.map((m) => glue(norm(m.name).split(' ')))));
  return cars.length > 0 && norm(text).split(' ').every((w) => own.has(w) || LOOKUP.has(w) || EXTRA.has(w));
}

export const OTO_TOOLS = [
  {
    name: 'gia_o_to',
    description: 'Giá niêm yết từng phiên bản và giá lăn bánh của một mẫu ô tô (xe hơi), ví dụ Vios, Xpander, VF 5, CX-5.',
    parameters: { type: 'object', properties: {
      xe: { type: 'string', description: 'Tên mẫu ô tô.' },
      khu_vuc: { type: 'string', enum: ['ha-noi', 'tp-hcm', 'tinh-khac'], description: 'Nơi đăng ký xe. Mặc định ha-noi.' },
    }, required: ['xe'] },
  },
  {
    name: 'tim_o_to',
    description: 'Gợi ý ô tô theo ngân sách (giá niêm yết). Dùng khi hỏi tầm tiền này mua ô tô nào.',
    parameters: { type: 'object', properties: {
      toi_da_trieu: { type: 'number', description: 'Ngân sách tối đa, triệu đồng. 1 tỷ = 1000.' },
      toi_thieu_trieu: { type: 'number', description: 'Ngân sách tối thiểu, triệu đồng. Mặc định 0.' },
      hang: { type: 'string', description: 'Hãng nếu người dùng nói, ví dụ Toyota.' },
      xe_dien: { type: 'boolean', description: 'true nếu chỉ tìm ô tô điện.' },
    }, required: ['toi_da_trieu'] },
  },
  {
    name: 'tra_gop_o_to',
    description: 'Tính tiền trả mỗi tháng và tổng lãi khi vay ngân hàng mua ô tô.',
    parameters: { type: 'object', properties: {
      xe: { type: 'string', description: 'Tên mẫu ô tô để lấy giá bản thấp nhất.' },
      gia_xe: { type: 'number', description: 'Giá xe (đồng) nếu người dùng cho.' },
      tra_truoc_phan_tram: { type: 'number', description: 'Trả trước bao nhiêu %. Mặc định 30.' },
      so_nam: { type: 'number', description: 'Vay mấy năm (1–10). Mặc định 7.' },
      lai_suat_nam: { type: 'number', description: 'Lãi %/năm nếu người dùng cho.' },
    } },
  },
];

const notFound = (q) => ({ error: `Web chưa có ô tô "${q}". Web có giá của ${oto.brands().map((b) => b.name).join(', ')}.`, links: [LIST] });

export const otoRun = {
  gia_o_to(a) {
    const cars = findOto(a.xe);
    if (!cars.length) return notFound(a.xe);
    const area = areaOf(a.khu_vuc), place = fees.areas[area].label;
    const rows = cars.slice(0, 3).map((m) => {
      const cheap = m.versions?.[0];
      const lb = m.lanBanh ? null : rollOnOto(m.min, { area, banTai: m.loai === 'ban-tai', dien: !!(m.dien || cheap?.dien) }, fees).total;
      return {
        d: { xe: m.fullName, gia_niem_yet: range(m), ...(m.versions ? { phien_ban: m.versions.slice(0, 6).map((v) => ({ ban: v.name, gia: formatVND(v.price) })) } : {}),
          ...(lb ? { lan_banh_ban_re_nhat: `khoảng ${trieu(lb)}`, noi_dang_ky: place } : {}), ngay_tra: m.sources[0].accessed.split('-').reverse().join('/') },
        text: `${m.fullName}: giá niêm yết ${range(m)}${lb ? `, bản rẻ nhất lăn bánh ở ${place} khoảng ${trieu(lb)}` : ''}.`,
      };
    });
    return {
      data: rows.length === 1 ? rows[0].d : { cac_mau: rows.map((r) => r.d) },
      summary: `${rows.map((r) => r.text).join(' ')} Số tham khảo, chưa gồm khuyến mãi của đại lý.`,
      links: [...cars.slice(0, 2).map(page), ...(cars[0].lanBanh ? [] : [{ href: `/gia-lan-banh-o-to?xe=${cars[0].slug}`, label: 'Tính lăn bánh từng khoản' }])],
    };
  },
  tim_o_to(a) {
    const max = num(a.toi_da_trieu, null), min = num(a.toi_thieu_trieu, 0);
    if (!(max > 0)) return { error: 'Cần ngân sách tối đa (triệu đồng).', links: [LIST] };
    const fit = oto.all().filter((m) => m.min <= max * 1e6 && m.min >= min * 1e6 && (!a.xe_dien || m.dien)
      && (!a.hang || norm(m.brand).includes(norm(a.hang)))).sort((x, y) => y.min - x.min);
    if (!fit.length) return { error: `Web không có ô tô nào giá từ ${formatSo(min)} đến ${formatSo(max)} triệu theo yêu cầu này.`, links: [LIST] };
    const top = fit.slice(0, 5);
    const data = { ngan_sach: `đến ${formatSo(max)} triệu`, so_mau_phu_hop: fit.length, goi_y: top.map((m) => ({ xe: m.fullName, gia_niem_yet: range(m) })) };
    return {
      data,
      summary: `Có ${fit.length} mẫu ô tô giá niêm yết từ ${formatSo(min)} đến ${formatSo(max)} triệu. Sát ngân sách nhất: ${top.map((m) => `${m.fullName} (${range(m)})`).join(', ')}. Nhớ cộng thuế phí lăn bánh.`,
      links: [LIST, ...top.slice(0, 2).map(page)],
    };
  },
  tra_gop_o_to(a) {
    const car = a.xe ? findOto(a.xe)[0] : null;
    const price = num(a.gia_xe, car?.min);
    if (!price) return a.xe ? notFound(a.xe) : { error: 'Cần giá xe hoặc tên mẫu ô tô.', links: [{ href: '/tra-gop-o-to', label: 'Tính trả góp ô tô' }] };
    const down = clamp(num(a.tra_truoc_phan_tram, DEFAULTS.down), 0, 95), years = Math.round(clamp(num(a.so_nam, DEFAULTS.years), 1, 10));
    const own = num(a.lai_suat_nam, null), rate = clamp(own ?? DEFAULTS.rate2, 0, 40);
    const r = carLoan({ price, down: down / 100, months: years * 12, rate1: rate / 100, months1: 0, rate2: rate / 100, kind: 'goc-deu' });
    const data = { xe: car?.fullName || null, gia_xe: formatVND(price), tra_truoc: `${formatSo(down)}% (${formatVND(r.downPay)})`, so_tien_vay: formatVND(r.loan), so_nam: years,
      lai_suat: `${String(rate).replace('.', ',')}%/năm`, lai_suat_la_vi_du: own === null, tra_thang_dau: formatVND(r.first), tra_thang_cuoi: formatVND(r.rows.at(-1).payment), tong_lai: formatVND(r.interest) };
    return {
      data,
      summary: `${car ? `${car.fullName}, ` : ''}vay ${data.so_tien_vay} trong ${years} năm, lãi ${data.lai_suat}${own === null ? ' (mức ví dụ)' : ''} trên dư nợ còn lại: tháng đầu trả ${data.tra_thang_dau}, giảm dần, tháng cuối ${data.tra_thang_cuoi}; tổng lãi ${data.tong_lai}. Lãi thật hỏi ngân hàng.`,
      links: [{ href: `/tra-gop-o-to?gia=${price}`, label: 'Tính trả góp ô tô' }, ...(car ? [page(car)] : [])],
    };
  },
};
