import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as xe from '../app/models/xe.model.js';
import * as chiphi from '../app/models/chiphi.model.js';
import * as tragop from '../app/models/tragop.model.js';
import * as tgf from '../app/models/tragop.fields.js';

const round = (n, d = 0) => Math.round(n * 10 ** d) / 10 ** d;

// ---------- Dữ liệu xe ----------
test('data/xe.json hợp lệ: mọi số có nguồn và ngày tra', () => {
  assert.deepEqual(xe.validate(xe.load()), []);
});

test('validate bắt được dữ liệu sai', () => {
  const bad = { updated: '2026-12-05', models: [{ slug: 'Xe A', brand: 'H', name: 'A', type: 'oto', status: 'dang-ban', sources: [] }] };
  const errs = xe.validate(bad);
  assert.ok(errs.some((e) => e.includes('slug')));
  assert.ok(errs.some((e) => e.includes('loại xe')));
  assert.ok(errs.some((e) => e.includes('nguồn')));
  assert.ok(errs.some((e) => e.includes('đang bán')));
});

test('đủ các đời Winner, đời cũ ghi ngừng bán', () => {
  for (const s of ['winner-r', 'winner-x', 'winner-150']) assert.ok(xe.bySlug(s), s);
  assert.equal(xe.bySlug('winner-r').status, 'dang-ban');
  assert.equal(xe.bySlug('winner-x').statusLabel, 'Ngừng bán');
  assert.equal(xe.bySlug('winner-150').fuel, null, 'chưa có nguồn thì để trống');
});

test('cảnh báo khi so 2 xe đo ăn xăng khác cách', () => {
  assert.match(xe.fuelWarning(xe.bySlug('winner-r'), xe.bySlug('winner-x')), /không so trực tiếp/);
  assert.equal(xe.fuelWarning(xe.bySlug('vision'), xe.bySlug('air-blade-160')), null);
});

test('quy đổi km/lít', () => {
  assert.equal(xe.bySlug('air-blade-160').kmPerLitre, 44.8);
});

// ---------- Chi phí ----------
test('tiền xăng Air Blade 160, 30 km/ngày, 26 ngày, 20.000 đ/lít = 347.880 đ', () => {
  const r = chiphi.fuelMonthly({ kmPerDay: 30, daysPerMonth: 26, l100: 2.23, fuelPrice: 20000 });
  assert.equal(r.km, 780);
  assert.equal(round(r.cost), 347880);
});

test('tổng chi phí tháng và tỉ lệ từng khoản', () => {
  const r = chiphi.monthly({ kmPerDay: 30, daysPerMonth: 26, l100: 2.23, fuelPrice: 20000, parkingMonthly: 150000, washMonthly: 60000 });
  assert.equal(round(r.total), 557880);
  assert.equal(round(r.yearly), 6694560);
  assert.deepEqual(r.items.map((i) => i.key), ['xang', 'gui-xe', 'rua-xe'], 'khoản bằng 0 không hiện');
  assert.equal(round(r.items.reduce((s, i) => s + i.share, 0), 6), 1);
});

test('nhớt tính theo số lần thay; khoản năm chia 12; ô trống hoặc âm = 0', () => {
  const r = chiphi.monthly({ kmPerDay: 25, daysPerMonth: 26, l100: 1.82, fuelPrice: 20000, oilEveryKm: 1300, oilCost: 100000, serviceYearly: 1200000, washMonthly: -5 });
  assert.equal(round(r.items.find((i) => i.key === 'nhot').cost), 50000);
  assert.equal(round(r.items.find((i) => i.key === 'bao-duong').cost), 100000);
  assert.equal(r.items.find((i) => i.key === 'rua-xe'), undefined);
});

// ---------- Trả góp ----------
test('niên kim: 30 triệu, 12 tháng, 1%/tháng = 2.665.464 đ', () => {
  assert.equal(round(tragop.annuityPayment(30000000, 0.01, 12)), 2665464);
});

test('lãi 0% chia đều', () => {
  assert.equal(tragop.annuityPayment(1200000, 0, 12), 100000);
});

test('gói B Air Blade 160: 1,5%/tháng giảm dần, 12 và 24 tháng', () => {
  const b12 = tragop.plan({ price: 57090000, downPct: 30, months: 12, ratePct: 1.5 });
  assert.equal(b12.down, 17127000);
  assert.equal(b12.loan, 39963000);
  assert.equal(b12.monthly, 3663808);
  assert.equal(b12.interest, 4002691);
  assert.equal(round(b12.realYearly * 100, 1), 18);
  const b24 = tragop.plan({ price: 57090000, downPct: 30, months: 24, ratePct: 1.5 });
  assert.equal(b24.monthly, 1995117);
  assert.equal(b24.interest, 7919805);
});

test('lịch trả: 3 dòng đầu khớp, hết nợ ở tháng cuối', () => {
  const rows = tragop.schedule(39963000, 0.015, 12);
  assert.deepEqual(rows[0], { month: 1, payment: 3663808, principal: 3064363, interest: 599445, balance: 36898637 });
  assert.deepEqual(rows[1], { month: 2, payment: 3663808, principal: 3110328, interest: 553480, balance: 33788309 });
  assert.equal(rows[11].balance, 0);
});

test('lãi phẳng 1,5%/tháng ≈ 2,64%/tháng thật ≈ 31,7%/năm', () => {
  const f = tragop.plan({ price: 57090000, downPct: 30, months: 12, ratePct: 1.5, method: 'phang' });
  assert.equal(f.monthly, 3929695);
  assert.equal(f.interest, 7193340);
  assert.equal(round(f.realMonthly * 100, 2), 2.64);
  assert.equal(round(f.realYearly * 100, 1), 31.7);
});

test('gói "0%" có bảo hiểm 5% và phí 15.000 đ/tháng: lãi thật ≈ 10,4%/năm, rẻ hơn gói B 1.824.541 đ', () => {
  const a = tragop.plan({ price: 57090000, downPct: 30, months: 12, ratePct: 0, insurancePct: 5, feeMonthly: 15000 });
  assert.equal(a.monthly, 3345250);
  assert.equal(a.upfront, 1998150);
  assert.equal(a.totalExtra, 2178150);
  assert.equal(round(a.realYearly * 100, 1), 10.4);
  const b = tragop.plan({ price: 57090000, downPct: 30, months: 12, ratePct: 1.5 });
  assert.equal(b.interest - a.totalExtra, 1824541);
  assert.deepEqual(a.causes.map((c) => c.key), ['bao-hiem', 'thu-ho'], 'nêu rõ phí nào gây ra lãi thật');
});

// ---------- GĐ3: trả góp mở rộng ----------
test('nghiệm thu F2: vay 30 triệu, 12 tháng, lãi phẳng 1,5% → ≈ 2,64%/tháng, 31,7%/năm', () => {
  const f = tragop.plan({ price: 30000000, months: 12, ratePct: 1.5, method: 'phang' });
  assert.equal(round(f.realMonthly * 100, 2), 2.64);
  assert.equal(round(f.realYearly * 100, 1), 31.7);
  assert.deepEqual(f.causes.map((c) => c.key), ['phang']);
});

test('trả trước bằng đồng; lãi theo năm đổi ra tháng', () => {
  const a = tragop.plan({ price: 57090000, down: 17127000, months: 12, ratePct: 18, rateUnit: 'nam' });
  assert.equal(a.loan, 39963000);
  assert.equal(a.monthly, 3663808);
});

test('phí hồ sơ tính vào tiền trả lúc ký, tổng phải trả và lãi thật', () => {
  const a = tragop.plan({ price: 30000000, months: 12, ratePct: 0, processingFee: 600000 });
  assert.equal(a.upfront, 600000);
  assert.equal(a.totalPaid, 30600000);
  assert.equal(a.totalExtra, 600000);
  assert.ok(a.realYearly > 0);
  assert.deepEqual(a.causes.map((c) => c.key), ['ho-so']);
});

test('gói 0% không phí: lãi thật 0, không có nguyên nhân', () => {
  const a = tragop.plan({ price: 30000000, months: 12, ratePct: 0 });
  assert.equal(a.monthly, 2500000);
  assert.equal(a.realYearly, 0);
  assert.deepEqual(a.causes, []);
});

test('lịch trả lãi phẳng: lãi cố định, hết nợ tháng cuối', () => {
  const rows = tragop.schedule(39963000, 0.015, 12, 'phang');
  assert.equal(rows[0].interest, 599445);
  assert.equal(rows[11].interest, 599445);
  assert.equal(rows[11].balance, 0);
  assert.equal(rows.reduce((s, r) => s + r.principal, 0), 39963000);
});

// ---------- GĐ2: chi phí mở rộng + đọc số ----------
import * as so from '../app/models/so.js';

test('nghiệm thu F1: 25 km/ngày, 26 ngày, 2,0 L/100 km, 20.000 đ/L → xăng 260.000 đ', () => {
  assert.equal(round(chiphi.fuelMonthly({ kmPerDay: 25, daysPerMonth: 26, l100: 2.0, fuelPrice: 20000 }).cost), 260000);
});

test('km cuối tuần × 4,33 tuần', () => {
  assert.equal(round(chiphi.kmMonthly({ kmPerDay: 10, daysPerMonth: 20, weekendKm: 30 }), 1), 329.9);
});

test('số lần đổ đầy bình mỗi tháng', () => {
  const r = chiphi.monthly({ kmPerDay: 30, daysPerMonth: 26, l100: 2.23, fuelPrice: 20000, tank: 4.4 });
  assert.equal(round(r.refuels, 2), 3.95);
  assert.equal(chiphi.monthly({ kmPerDay: 30, l100: 2, fuelPrice: 20000 }).refuels, null);
});

test('so 2 xe: chênh tháng, năm, 3 năm', () => {
  const a = chiphi.monthly({ kmPerDay: 30, daysPerMonth: 26, l100: 2.23, fuelPrice: 20000 });
  const b = chiphi.monthly({ kmPerDay: 30, daysPerMonth: 26, l100: 2.20, fuelPrice: 20000 });
  const d = chiphi.compare(a, b);
  assert.equal(round(d.month), -4680);
  assert.equal(round(d.year), -56160);
  assert.equal(round(d.threeYears), -168480);
});

test('đọc số kiểu Việt', () => {
  assert.deepEqual(so.parseSo('20.000'), { value: 20000, error: null });
  assert.deepEqual(so.parseSo('2,23'), { value: 2.23, error: null });
  assert.deepEqual(so.parseSo('2.23'), { value: 2.23, error: null });
  assert.deepEqual(so.parseSo(' 1.200.000 đ'), { value: 1200000, error: null });
  assert.deepEqual(so.parseSo(''), { value: null, error: null });
  assert.ok(so.parseSo('abc').error);
  assert.ok(so.parseSo('1,2,3').error);
  assert.equal(so.parseSo('-5').value, -5, 'số âm đọc được, ô sẽ tự báo lỗi');
});

test('viết số kiểu Việt', () => {
  assert.equal(so.formatVND(3663808), '3.663.808 đ');
  assert.equal(so.formatSo(2.23, 2), '2,23');
  assert.equal(so.toInput(20000), '20.000');
  assert.equal(so.toInput(2.23), '2,23');
});

test('ô trả góp: kiểm theo đơn vị đang chọn, kỳ hạn số tròn, trả trước < giá xe', () => {
  const down = tgf.FIELDS.find((f) => f.id === 'down');
  assert.equal(tgf.checkField(down, '30', 'pct').value, 30);
  assert.match(tgf.checkField(down, '95', 'pct').error, /90 %/);
  assert.equal(tgf.checkField(down, '17.127.000', 'vnd').value, 17127000);
  const months = tgf.FIELDS.find((f) => f.id === 'months');
  assert.match(tgf.checkField(months, '12,5').error, /tròn/);
  assert.match(tgf.checkField(months, '48').error, /6 đến 36/);
  assert.deepEqual(tgf.crossCheck({ down: 60000000, downUnit: 'vnd' }, 57090000), { down: 'Trả trước phải ít hơn giá xe.' });
  assert.deepEqual(tgf.crossCheck({ down: 30, downUnit: 'pct' }, 57090000), {});
});

test('giải thích lãi phẳng nêu lãi thật và số lần so với quảng cáo', () => {
  const f = tragop.plan({ price: 30000000, months: 12, ratePct: 1.5, method: 'phang' });
  const [line] = tgf.explain(f, 'Gói B');
  assert.match(line, /lãi phẳng/);
  assert.match(line, /2,64%\/tháng/);
  assert.match(line, /31,7%\/năm/);
  assert.match(line, /gấp 1,8 lần/);
});

test('chi phí nhiều xe: xe rẻ nhất, chênh lệch, bảng đủ hàng', async () => {
  const { costTable } = await import('../app/models/chiphi.table.js');
  const base = { kmPerDay: 30, daysPerMonth: 26, fuelPrice: 20000, parkingMonthly: 150000 };
  const a = chiphi.monthly({ ...base, l100: 2.23 });
  const b = chiphi.monthly({ ...base, l100: 1.82 });
  const r = chiphi.rankMany([a, b, null]);
  assert.equal(r.cheapest, 1);
  assert.equal(Math.round(r.diffs[0]), Math.round(a.total - b.total));
  assert.equal(r.diffs[2], null);
  assert.equal(chiphi.rankMany([a]).cheapest, null, '1 xe thì không có "rẻ nhất"');
  const t = costTable([a, b, null], ['A', 'B', 'C']);
  assert.deepEqual(t.head.map((h) => h.tag), ['', 'Rẻ nhất', '']);
  assert.deepEqual(t.rows.map((x) => x.key), ['xang', 'nhot', 'bao-duong', 'bao-hiem', 'gui-rua', 'total', 'diff', 'year', 'litres', 'perKm']);
  const row = (k) => t.rows.find((x) => x.key === k).cells.map((c) => c.text);
  assert.equal(row('gui-rua')[0], '150.000 đ');
  assert.equal(row('nhot')[0], '–', 'khoản để trống ghi –');
  assert.equal(row('diff')[1], '—');
  assert.match(row('diff')[0], /^\+.*\/tháng$/);
  assert.equal(row('total')[2], '–', 'xe đang lỗi ô nhập');
  assert.equal(t.rows.find((x) => x.key === 'total').cells[0].share, '100.0%');
  assert.ok(!costTable([a], ['A']).rows.some((x) => x.key === 'diff'));
});

test('trả góp nhiều gói: gói rẻ nhất theo tổng phải trả, cảnh báo gói trả tháng thấp mà tốn hơn', () => {
  const price = 57090000;
  const ins = [
    { downPct: 30, months: 12, ratePct: 0, method: 'giam-dan', insurancePct: 5, feeMonthly: 15000 },
    { downPct: 30, months: 12, ratePct: 1.5, method: 'giam-dan' },
    { downPct: 20, months: 18, ratePct: 1.2, method: 'phang', processingFee: 500000, feeMonthly: 11000 },
  ];
  const ps = ins.map((x) => tragop.plan({ price, ...x }));
  assert.equal(tgf.cheapestOf(ps), 0);
  assert.equal(tgf.cheapestOf([ps[0]]), null);
  const t = tgf.planTable(ps, ['A', 'B', 'C']);
  const cells = (k) => t.rows.find((r) => r.key === k).cells;
  assert.deepEqual(t.head.map((h) => h.tag), ['Rẻ nhất', '', '']);
  assert.deepEqual(cells('monthly').map((c) => !!c.low), [false, false, true], 'gói C trả tháng ít nhất nhưng không rẻ nhất');
  assert.equal(cells('diff')[0].text, '—');
  assert.equal(cells('diff')[1].text, '+1.824.541 đ');
  assert.equal(cells('total')[2].share, '100.0%');
  const v = tgf.verdict(ps, ins.map((x) => ({ months: x.months, method: x.method })));
  assert.match(v, /^Gói A rẻ nhất cả kỳ\. Gói C trả mỗi tháng ít nhất nhưng tổng phải trả nhiều hơn Gói A 8\.385\.002 đ vì kỳ hạn dài hơn và tính lãi phẳng\.$/);
  assert.equal(tgf.verdict([ps[0]], [ins[0]]), '');
  assert.ok(!tgf.planTable([ps[0]], ['A']).rows.some((r) => r.key === 'diff'));
  assert.equal(tgf.planTable([ps[0], null], ['A', 'B']).rows[0].cells[1].text, '–');
  assert.equal(tgf.paramOf(tgf.FIELDS.find((f) => f.id === 'down'), 2), 'tt3');
  assert.equal(tgf.idOf(tgf.FIELDS.find((f) => f.id === 'down'), 'b'), 'down2', 'vẫn nhận "b" như bản cũ');
});
