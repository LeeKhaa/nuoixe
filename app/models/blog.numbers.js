// Số dùng trong bài blog: tính bằng model của site, bài viết chỉ ghi {{khóa}}.
// Đổi dữ liệu hay công thức → số trong bài tự đổi theo, không có số gõ tay.
import fs from 'node:fs';
import * as xe from './xe.model.js';
import { monthly } from './chiphi.model.js';
import { plan } from './tragop.model.js';
import { formatSo, formatVND } from './so.js';

const xang = JSON.parse(fs.readFileSync(new URL('../../data/xang.json', import.meta.url), 'utf8')).ron95;
const pct = (x, d = 1) => `${formatSo(x * 100, d)}%`;
const fuel = (km, l100) => monthly({ kmPerDay: km, daysPerMonth: 26, l100, fuelPrice: xang.price });

export function numbers() {
  const n = {};
  const set = (k, v) => { n[k] = v; };
  const ab = xe.bySlug('air-blade-160');
  set('xang.gia', formatVND(xang.price));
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
  set('0.tra-thang', formatVND(zero.monthly));
  set('0.bao-hiem', formatVND(zero.insurance));
  set('0.thu-ho-ca-ky', formatVND(15000 * 12));
  set('0.thuc-nhan', formatVND(zero.loan - zero.upfront));
  set('0.tong-them', formatVND(zero.totalExtra));
  set('0.lai-that-nam', pct(zero.realYearly));
  set('0.re-hon-giam', formatVND(red.totalExtra - zero.totalExtra));
  set('0sach.tra-thang', formatVND(zeroClean.monthly));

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
  for (const slug of ['wave-alpha-110', 'vision', 'janus-125', 'vario-160', 'exciter-155-vva', 'winner-x', 'winner-r']) {
    const m = xe.bySlug(slug);
    set(`${slug}.ten`, m.fullName);
    set(`${slug}.l100`, formatSo(m.fuel.l100, 2));
    set(`${slug}.xang30`, formatVND(fuel(30, m.fuel.l100).total));
  }
  const wx = xe.bySlug('winner-x'), wr = xe.bySlug('winner-r');
  set('winner.chenh-l100', formatSo(wr.fuel.l100 - wx.fuel.l100, 2));
  set('winner.chenh-pct', pct(wr.fuel.l100 / wx.fuel.l100 - 1, 0));
  set('ngay-du-lieu', xe.updated().split('-').reverse().join('/'));
  return n;
}

// Thay {{khóa}} bằng số; khóa lạ → lỗi (để build hỏng thay vì đăng bài thiếu số).
export function fill(text, nums, file = '') {
  return text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, k) => {
    if (!(k in nums)) throw new Error(`${file}: không có số "${k}" trong blog.numbers.js`);
    return nums[k];
  });
}
