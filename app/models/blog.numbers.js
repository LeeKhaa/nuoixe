// Số dùng trong bài blog: tính bằng model của site, bài viết chỉ ghi {{khóa}}.
// Đổi dữ liệu hay công thức → số trong bài tự đổi theo, không có số gõ tay.
import { ron95, fuelNote } from './xang.model.js';
import * as xe from './xe.model.js';
import { monthly } from './chiphi.model.js';
import { plan } from './tragop.model.js';
import { formatSo, formatVND } from './so.js';
import phi from '../../data/phi-lan-banh.json' with { type: 'json' };
import sangTen from '../../data/phi-sang-ten.json' with { type: 'json' };
import lePhi from '../../data/le-phi-thi-bang-lai.json' with { type: 'json' };
import { transfer } from './sangten.model.js';
import fs from 'node:fs';

// Số research cho blog (data/so-lieu-blog.json): mỗi số có nguồn, đoạn trích nguyên văn và ngày tra.
const SL_FILE = new URL('../../data/so-lieu-blog.json', import.meta.url);
const digits = (s) => String(s).replace(/\D/g, '');
export function validateResearched(it) {
  const e = [];
  const k = it?.key || '?';
  if (!/^[a-z0-9][a-z0-9-]*$/.test(String(it?.key || ''))) e.push(`${k}: key chỉ gồm chữ thường không dấu, số, gạch ngang`);
  if (typeof it?.value !== 'number' || !Number.isFinite(it.value) || it.value < 0) e.push(`${k}: value phải là số`);
  if (!it?.unit || typeof it.unit !== 'string') e.push(`${k}: thiếu unit (vd. "đ", "km", "tháng")`);
  if (!it?.note) e.push(`${k}: thiếu note (số này là gì)`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(it?.checked || ''))) e.push(`${k}: checked phải dạng YYYY-MM-DD`);
  const src = Array.isArray(it?.sources) ? it.sources : [];
  if (!src.length) e.push(`${k}: cần ít nhất 1 nguồn`);
  for (const s of src) {
    if (!/^https:\/\//.test(String(s?.url || ''))) e.push(`${k}: nguồn phải là link https`);
    // Đoạn trích phải chứa đúng con số (bỏ dấu chấm, phẩy, chữ đơn vị khi so)
    if (!s?.quote || (typeof it?.value === 'number' && !digits(s.quote).includes(digits(String(it.value).replace('.', ''))))) e.push(`${k}: đoạn trích nguồn ${s?.url || ''} phải chứa nguyên văn con số ${it?.value}`);
  }
  return e;
}
export function researched(file = SL_FILE) {
  if (!fs.existsSync(file)) return [];
  const items = JSON.parse(fs.readFileSync(file, 'utf8')).items || [];
  const errs = items.flatMap(validateResearched);
  const dup = items.map((x) => x.key).filter((x, i, a) => a.indexOf(x) !== i);
  if (dup.length) errs.push(`key trùng: ${[...new Set(dup)].join(', ')}`);
  if (errs.length) throw new Error(`data/so-lieu-blog.json:\n- ${errs.join('\n- ')}`);
  return items;
}
const show = (it) => (it.unit === 'đ' ? formatVND(it.value) : `${formatSo(it.value, Number.isInteger(it.value) ? 0 : 1)} ${it.unit}`);

const xang = ron95();
const pct = (x, d = 1) => `${formatSo(x * 100, d)}%`;
const fuel = (km, l100) => monthly({ kmPerDay: km, daysPerMonth: 26, l100, fuelPrice: xang.price });

export function numbers() {
  const n = {};
  const set = (k, v) => { n[k] = v; };
  const ab = xe.bySlug('air-blade-160');
  const bhThang = phi.baoHiem.fee / 12;
  set('phi.bao-hiem', formatVND(phi.baoHiem.fee));
  set('phi.bao-hiem-thang', formatVND(bhThang));
  set('xang.gia', formatVND(xang.price));
  set('xang.ghi-chu', fuelNote());
  set('ab160.ten', ab.fullName);
  set('ab160.gia', formatVND(ab.price.min));
  set('ab160.l100', formatSo(ab.fuel.l100, 2));
  set('ab160.kml', formatSo(ab.kmPerLitre, 1));

  // Gói trả góp mẫu: Air Blade 160 bản thấp nhất, trả trước 30%, 12 tháng
  const base = { price: ab.price.min, downPct: 30, months: 12 };
  const flat = plan({ ...base, ratePct: 1.5, method: 'phang' });
  const red = plan({ ...base, ratePct: 1.5 });
  const red24 = plan({ ...base, months: 24, ratePct: 1.5 });
  const zero = plan({ ...base, ratePct: 0, insurancePct: 5, feeMonthly: 15000 });
  const zeroClean = plan({ ...base, ratePct: 0 });
  set('vay.tra-truoc', formatVND(red.down));
  set('vay.so-vay', formatVND(red.loan));
  set('lai.thang-dau', formatVND(red.schedule[0].interest));
  set('lai.thang-hai', formatVND(red.schedule[1].interest));
  set('phang.tra-thang', formatVND(flat.monthly));
  set('phang.tong-lai', formatVND(flat.interest));
  set('phang.lai-that-thang', pct(flat.realMonthly, 2));
  set('phang.lai-that-nam', pct(flat.realYearly));
  set('giam.tra-thang', formatVND(red.monthly));
  set('giam.tong-lai', formatVND(red.interest));
  set('giam.lai-that-nam', pct(red.realYearly));
  set('giam24.tra-thang', formatVND(red24.monthly));
  set('giam24.tong-lai', formatVND(red24.interest));
  set('chenh.phang-giam', formatVND(flat.interest - red.interest));
  // Lịch trả nợ lãi giảm dần của gói mẫu: tháng 1, 2, 3, 6 và tháng cuối
  for (const m of [1, 2, 3, 6, 12]) {
    const r = red.schedule[m - 1];
    set(`lich.t${m}.goc`, formatVND(r.principal));
    set(`lich.t${m}.lai`, formatVND(r.interest));
    set(`lich.t${m}.con`, formatVND(r.balance));
  }
  // Bảng quy đổi: lãi phẳng x%/tháng tương đương lãi suất thật mỗi năm (tính trên dư nợ còn lại)
  for (const r of [1, 1.2, 1.5, 2]) {
    const k = String(r).replace('.', '-');
    set(`qd${k}.k12`, pct(plan({ ...base, ratePct: r, method: 'phang' }).realYearly));
    set(`qd${k}.muc`, pct(r / 100));
    set(`qd${k}.giam12`, pct(plan({ ...base, ratePct: r }).realYearly));
  }
  set('0.tra-thang', formatVND(zero.monthly));
  set('0.bao-hiem', formatVND(zero.insurance));
  set('0.thu-ho-ca-ky', formatVND(15000 * 12));
  set('0.thuc-nhan', formatVND(zero.loan - zero.upfront));
  set('0.tong-them', formatVND(zero.totalExtra));
  set('0.lai-that-nam', pct(zero.realYearly));
  set('0.re-hon-giam', formatVND(red.totalExtra - zero.totalExtra));
  set('0sach.tra-thang', formatVND(zeroClean.monthly));

  // Trả trước bao nhiêu: cùng xe ví dụ, lãi giảm dần 1,5%/tháng, các mức trả trước khác nhau
  for (const p of [0, 20, 30, 40, 50]) {
    const g12 = plan({ ...base, downPct: p, ratePct: 1.5 });
    const g24 = plan({ ...base, downPct: p, months: 24, ratePct: 1.5 });
    set(`tt${p}.pct`, `${p}%`);
    set(`tt${p}.tra-truoc`, formatVND(g12.down));
    set(`tt${p}.so-vay`, formatVND(g12.loan));
    set(`tt${p}.gop12`, formatVND(g12.monthly));
    set(`tt${p}.lai12`, formatVND(g12.interest));
    set(`tt${p}.gop24`, formatVND(g24.monthly));
    set(`tt${p}.lai24`, formatVND(g24.interest));
  }
  const ttLai = (downPct, months) => plan({ ...base, downPct, months, ratePct: 1.5 }).interest;
  set('tt.bot-lai-30-50-12', formatVND(ttLai(30, 12) - ttLai(50, 12)));
  set('tt.bot-lai-30-50-24', formatVND(ttLai(30, 24) - ttLai(50, 24)));
  set('tt.them-lai-30-0-12', formatVND(ttLai(0, 12) - ttLai(30, 12)));
  set('tt.chenh-tra-truoc-30-50', formatVND(Math.round((ab.price.min * 20) / 100)));
  // Lãi của mỗi 1 triệu đồng vay thêm (giảm dần 1,5%/tháng)
  const per = (months) => plan({ price: 1e6, downPct: 0, months, ratePct: 1.5 }).interest;
  set('tt.trieu', formatVND(1e6));
  set('tt.lai-moi-trieu12', formatVND(per(12)));
  set('tt.lai-moi-trieu24', formatVND(per(24)));
  set('tt.lai-moi-trieu36', formatVND(per(36)));

  // Kỳ hạn 12/24/36 tháng: cùng xe ví dụ, trả trước 30%, lãi giảm dần 1,5%/tháng
  const red36 = plan({ ...base, months: 36, ratePct: 1.5 });
  const abFuel = fuel(30, ab.fuel.l100).total + bhThang;
  for (const [k, p] of [['12', red], ['24', red24], ['36', red36]]) {
    set(`ky${k}.tra-thang`, formatVND(p.monthly));
    set(`ky${k}.tong-lai`, formatVND(p.interest));
    set(`ky${k}.tong-tra`, formatVND(p.totalPaid));
    set(`ky${k}.ra-thang`, formatVND(p.monthly + abFuel));
  }
  set('ky.nhe-12-24', formatVND(red.monthly - red24.monthly));
  set('ky.them-lai-12-24', formatVND(red24.interest - red.interest));
  set('ky.nhe-24-36', formatVND(red24.monthly - red36.monthly));
  set('ky.them-lai-24-36', formatVND(red36.interest - red24.interest));
  set('ky.lai-24-gap-12', `${formatSo(red24.interest / red.interest, 1)} lần`);
  set('ky.nuoi30', formatVND(abFuel));

  // Tiền xăng
  const f25 = fuel(25, 2.0);
  const fab = fuel(30, ab.fuel.l100);
  set('xang25.km', formatSo(f25.km));
  set('xang25.lit', formatSo(f25.litres, 1));
  set('xang25.tien', formatVND(f25.total));
  set('ab30.km', formatSo(fab.km));
  set('ab30.lit', formatSo(fab.litres, 2));
  set('ab30.tien', formatVND(fab.total));
  set('ab.day-binh', formatVND(ab.tank * xang.price));
  set('ab.binh', formatSo(ab.tank, 1));
  // 20.000 đ xăng đi được bao xa, đi 60 km hết bao nhiêu (xe ăn 2 L/100 km)
  const lit20k = 20000 / xang.price;
  set('xang20k.lit', formatSo(lit20k, 2));
  set('xang20k.km', formatSo(lit20k * 50));
  set('xang60.lit', formatSo(60 * 2 / 100, 1));
  set('xang60.tien', formatVND(60 * 2 / 100 * xang.price));
  // Mọi mẫu xe có trang: {slug}.ten, .gia, .l100, .xang30, .gop12… (xem CAR_KEYS)
  for (const m of xe.withPage()) {
    const g = (months) => plan({ price: m.price.min, downPct: 30, months, ratePct: 1.5 });
    const g12 = g(12), g24 = g(24);
    const v = {
      ten: m.fullName, gia: formatVND(m.price.min), 'gia-cao': formatVND(m.price.max),
      l100: formatSo(m.fuel.l100, 2), kml: formatSo(m.kmPerLitre, 1), binh: formatSo(m.tank, 1),
      'day-binh': formatVND(m.tank * xang.price),
      xang15: formatVND(fuel(15, m.fuel.l100).total), xang30: formatVND(fuel(30, m.fuel.l100).total), xang50: formatVND(fuel(50, m.fuel.l100).total),
      'tra-truoc': formatVND(g12.down), gop12: formatVND(g12.monthly), 'gop12-lai': formatVND(g12.interest),
      gop24: formatVND(g24.monthly), 'gop24-lai': formatVND(g24.interest),
      nuoi30: formatVND(fuel(30, m.fuel.l100).total + bhThang),
      'km-20k': formatSo((20000 / xang.price) * m.kmPerLitre),
      'tien-60km': formatVND((60 * m.fuel.l100 / 100) * xang.price),
    };
    // Thông số hãng công bố (có thì mới có ô)
    if (m.specs?.weight?.kg) v.kg = `${formatSo(m.specs.weight.kg, 0)} kg`;
    if (m.specs?.seatHeight) v.yen = `${formatSo(m.specs.seatHeight, 0)} mm`;
    for (const [k, val] of Object.entries(v)) set(`${m.slug}.${k}`, val);
  }
  const wx = xe.bySlug('winner-x'), wr = xe.bySlug('winner-r');
  set('winner.chenh-l100', formatSo(wr.fuel.l100 - wx.fuel.l100, 2));
  set('winner.chenh-pct', pct(wr.fuel.l100 / wx.fuel.l100 - 1, 0));
  set('ngay-du-lieu', xe.updated().split('-').reverse().join('/'));
  // Lệ phí thi bằng lái xe máy (A1, A, B1) theo data/le-phi-thi-bang-lai.json, dùng chung với trang /le-phi-thi-bang-lai và trụ cột
  set('lephi.ly-thuyet', formatVND(lePhi.moto.items[0].vnd));
  set('lephi.thuc-hanh', formatVND(lePhi.moto.items[1].vnd));
  set('lephi.cap-bang', formatVND(lePhi.license.vnd));
  set('lephi.tong', formatVND(lePhi.moto.items.reduce((s, i) => s + i.vnd, 0) + lePhi.license.vnd));
  set('lephi.thong-tu', lePhi.source.name);
  // Số research: {{sl.<key>}} = giá trị kèm đơn vị, {{sl.<key>.ngay}} = ngày tra
  for (const it of researched()) {
    set(`sl.${it.key}`, show(it));
    set(`sl.${it.key}.ngay`, it.checked.split('-').reverse().join('/'));
  }
  // Gửi xe Hà Nội: tính từ số research (vé tháng, lượt cả ngày và đêm)
  const slv = Object.fromEntries(researched().map((it) => [it.key, it.value]));
  const thang = slv['gui-xe-thang-hn'], thangLoi = slv['gui-xe-thang-hn-loi'], luot = slv['gui-xe-luot-hn'];
  if (thang && thangLoi && luot) {
    const vi = xe.bySlug('vision'), wa = xe.bySlug('wave-alpha-110');
    set('gx.luot26', formatVND(26 * luot));
    set('gx.hoa-von', formatSo(Math.ceil(thang / luot)));
    set('gx.hoa-von-loi', formatSo(Math.ceil(thangLoi / luot)));
    set('gx.tiet-kiem-thang', formatVND(26 * luot - thang));
    set('gx.nam', formatVND(12 * thang));
    set('gx.nam-loi', formatVND(12 * thangLoi));
    set('gx.vision-nuoi30-gui', formatVND(fuel(30, vi.fuel.l100).total + bhThang + thang));
    set('gx.vision-nuoi30-gui-loi', formatVND(fuel(30, vi.fuel.l100).total + bhThang + thangLoi));
    set('gx.wave-xang15-chenh', formatVND(thang - fuel(15, wa.fuel.l100).total));
  }
  // Sang tên xe máy cũ (data/phi-sang-ten.json, có nguồn): lệ phí trước bạ lần 2 + lệ phí cấp đổi đăng ký
  set('sangten.truoc-ba', pct(sangTen.truocBa2.rate, 0));
  set('sangten.giu-bien', formatVND(sangTen.dangKy.keep.fee));
  set('sangten.doi-bien', formatVND(sangTen.dangKy.change.fee));
  sangTen.remain.levels.forEach((lv, i) => set(`sangten.con-lai-${i + 1}`, pct(lv.rate, 0)));
  for (const slug of SANGTEN_CARS) {
    const m = xe.bySlug(slug);
    if (!m) continue;
    [[0, '1nam'], [2, '5nam'], [4, '10nam']].forEach(([lv, tag]) => {
      const t = transfer(m.price.min, lv, 'keep', sangTen);
      set(`sangten.${slug}.${tag}`, formatVND(t.truocBa));
      set(`sangten.${slug}.${tag}-tong`, formatVND(t.total));
    });
  }
  return n;
}

// Thay {{khóa}} bằng số; khóa lạ → lỗi (để build hỏng thay vì đăng bài thiếu số).
export { fill } from './blog.rules.js';

// Giải nghĩa khóa số để đưa cho AI viết nháp (AI chỉ được ghi {{khóa}}, không tự viết số).
export const CAR_KEYS = {
  ten: 'tên đầy đủ', gia: 'giá đề xuất thấp nhất', 'gia-cao': 'giá đề xuất cao nhất', l100: 'ăn xăng L/100 km (hãng công bố)',
  kml: 'số km mỗi lít', binh: 'dung tích bình xăng (lít)', 'day-binh': 'tiền đổ đầy bình',
  xang15: 'tiền xăng/tháng khi đi 15 km/ngày, 26 ngày', xang30: 'tiền xăng/tháng khi đi 30 km/ngày, 26 ngày', xang50: 'tiền xăng/tháng khi đi 50 km/ngày, 26 ngày',
  'tra-truoc': 'trả trước 30% giá thấp nhất', gop12: 'trả góp mỗi tháng: trả trước 30%, 12 tháng, lãi giảm dần 1,5%/tháng', 'gop12-lai': 'tổng lãi gói 12 tháng đó',
  gop24: 'trả góp mỗi tháng: trả trước 30%, 24 tháng, lãi giảm dần 1,5%/tháng', 'gop24-lai': 'tổng lãi gói 24 tháng đó',
  'km-20k': 'số km đi được với 20.000 đ tiền xăng (mức ăn xăng hãng công bố)', 'tien-60km': 'tiền xăng đi 60 km',
  nuoi30: 'tiền xăng (30 km/ngày, 26 ngày) + bảo hiểm bắt buộc chia 12, mỗi tháng; chưa gồm gửi xe, nhớt, bảo dưỡng',
  kg: 'khối lượng bản thân, kèm "kg" (chỉ xe có số hãng công bố)', yen: 'chiều cao yên, kèm "mm" (chỉ xe có số hãng công bố)',
};
const SANGTEN_CARS = ['vision', 'wave-alpha-110', 'air-blade-125', 'lead-125', 'sh-mode-125', 'winner-x', 'exciter-155-vva'];
export const GENERAL_KEYS = {
  'sangten.truoc-ba': 'lệ phí trước bạ xe máy từ lần 2 (sang tên xe cũ), % giá tính lệ phí',
  'sangten.giu-bien': 'lệ phí cấp đổi đăng ký khi sang tên, giữ biển cũ (Thông tư 155/2025/TT-BTC)',
  'sangten.doi-bien': 'lệ phí cấp đổi đăng ký kèm biển số mới khi sang tên (xe mô tô)',
  'sangten.con-lai-1': 'tỷ lệ chất lượng còn lại xe dùng trong 1 năm (tính lệ phí trước bạ)', 'sangten.con-lai-2': 'tỷ lệ còn lại: trên 1 đến 3 năm',
  'sangten.con-lai-3': 'tỷ lệ còn lại: trên 3 đến 6 năm', 'sangten.con-lai-4': 'tỷ lệ còn lại: trên 6 đến 10 năm', 'sangten.con-lai-5': 'tỷ lệ còn lại: trên 10 năm',
  'phi.bao-hiem': 'bảo hiểm TNDS bắt buộc xe máy trên 50 cc, 1 năm, gồm VAT (Nghị định 67/2023)', 'phi.bao-hiem-thang': 'bảo hiểm đó chia 12 tháng',
  'xang20k.lit': 'số lít mua được với 20.000 đ', 'xang20k.km': 'số km đi được với 20.000 đ, xe ăn 2 L/100 km',
  'xang60.lit': 'số lít để đi 60 km, xe ăn 2 L/100 km', 'xang60.tien': 'tiền xăng đi 60 km, xe ăn 2 L/100 km',
  'xang.gia': 'giá xăng RON 95 site đang dùng (đồng/lít)', 'xang.ghi-chu': 'ghi chú giá xăng, vd. "giá vùng 1 từ 03/12/2026"; viết trong ngoặc sau {{xang.gia}}', 'ngay-du-lieu': 'ngày tra dữ liệu xe',
  'vay.so-vay': 'số vay ví dụ (Air Blade 160, trả trước 30%)', 'phang.tong-lai': 'tổng lãi phẳng 1,5%/tháng 12 tháng của khoản vay ví dụ',
  'giam.tong-lai': 'tổng lãi giảm dần 1,5%/tháng 12 tháng của khoản vay ví dụ', 'phang.lai-that-nam': 'lãi suất thật/năm của lãi phẳng 1,5%/tháng',
  'giam.lai-that-nam': 'lãi suất thật/năm của lãi giảm dần 1,5%/tháng',
  'lich.t1.goc': 'lịch trả nợ gói mẫu (lãi giảm dần 1,5%, 12 tháng): gốc tháng 1; có t1/t2/t3/t6/t12 × goc/lai/con (gốc, lãi, nợ còn lại)',
  'qd1-5.k12': 'lãi phẳng 1,5%/tháng (12 tháng) quy ra lãi suất thật/năm; có qd1, qd1-2, qd1-5, qd2 × k12 (lãi phẳng) / giam12 (lãi giảm dần cùng con số)', '0.lai-that-nam': 'lãi suất thật/năm của gói 0% có bảo hiểm 5% + phí thu hộ 15.000 đ/tháng',
  '0.tong-them': 'tổng tiền trả thêm của gói 0% đó so với mua thẳng',
};

// Hộp "Số liệu trong bài lấy từ đâu": từ các ô {{khóa}} bài dùng, lấy nguồn đã ghi sẵn trong data/.
// Chỉ liệt kê nguồn thật có trong dữ liệu; ô số tính bằng công cụ (lãi, trả góp…) không có dòng nguồn riêng.
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const vnDate = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/');
const FUEL_CAR_FIELDS = new Set(['xang15', 'xang30', 'xang50', 'day-binh', 'km-20k', 'tien-60km', 'nuoi30']);
export function postSources(keys) {
  const out = [];
  const ks = [...new Set(keys)];
  const carSlugs = new Set(xe.all().map((m) => m.slug));
  const carOf = (k) => { const [a, b] = k.split('.'); return b && carSlugs.has(a) ? { slug: a, field: b } : null; };
  // Giá xăng
  if (ks.some((k) => /^xang(\d+k?)?\./.test(k) || FUEL_CAR_FIELDS.has(carOf(k)?.field))) {
    out.push({ label: 'Giá xăng', text: `${xang.source?.name || 'Petrolimex'}, kỳ áp dụng từ ${vnDate(xang.effective)}`, links: xang.source?.url ? [{ name: host(xang.source.url), url: xang.source.url }] : [] });
  }
  // Giá, thông số xe: nguồn ghi trong data/xe.json của từng xe bài nhắc tới
  const cars = [...new Set(ks.map((k) => carOf(k)?.slug || (k.startsWith('ab160.') ? 'air-blade-160' : null)).filter(Boolean))].map((s) => xe.bySlug(s)).filter(Boolean);
  if (cars.length || ks.includes('ngay-du-lieu')) {
    const srcs = cars.flatMap((m) => m.sources || []);
    const seen = new Map(); for (const s of srcs) { const h = host(s.url); if (h && !seen.has(h)) seen.set(h, s.url); }
    out.push({ label: 'Giá đề xuất, thông số xe', text: `tra ngày ${vnDate(xe.updated())}`, links: [...seen].slice(0, 4).map(([name, url]) => ({ name, url })) });
  }
  if (ks.some((k) => k.startsWith('phi.'))) {
    const law = (phi.baoHiem.rule.match(/Nghị định\s+\d+\/\d{4}\/[A-ZĐ-]+/) || [])[0];
    if (law) out.push({ label: 'Bảo hiểm bắt buộc', text: law, links: [] });
  }
  if (ks.some((k) => k.startsWith('sangten.'))) {
    const srcs = JSON.stringify(sangTen).match(/"source":\{[^}]*\}/g)?.map((x) => JSON.parse(`{${x}}`).source) || [];
    out.push({ label: 'Phí sang tên', text: srcs.map((s) => s.name).join(', '), links: [] });
  }
  if (ks.some((k) => k.startsWith('lephi.'))) {
    out.push({ label: 'Lệ phí thi bằng lái', text: `${lePhi.source.name} của ${lePhi.source.by}, áp dụng từ ${vnDate(lePhi.source.effective)}`, links: lePhi.source.url ? [{ name: host(lePhi.source.url), url: lePhi.source.url }] : [] });
  }
  const sl = ks.filter((k) => k.startsWith('sl.')).map((k) => k.slice(3));
  if (sl.length) {
    const items = researched().filter((it) => sl.includes(it.key));
    const seen = new Map(); for (const it of items) for (const s of it.sources) { const h = host(s.url); if (h && !seen.has(h)) seen.set(h, s.url); }
    const last = items.map((it) => it.checked).sort().pop();
    const links = [...seen].map(([name, url]) => ({ name, url }));
    const more = links.length > 5 ? ` và ${links.length - 5} nguồn khác` : '';
    if (seen.size) out.push({ label: 'Số liệu khác', text: last ? `tra ngày ${vnDate(last)}` : 'nguồn', links: links.slice(0, 5), more });
  }
  return out;
}
