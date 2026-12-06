import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare2, rows, summary, breakEvenMonths } from '../app/models/sosanh.model.js';
import { rollOn, plateFee } from '../app/models/lanbanh.model.js';
import fees from '../data/phi-lan-banh.json' with { type: 'json' };
import { fuelMonthly } from '../app/models/chiphi.model.js';
import * as xe from '../app/models/xe.model.js';
import { carInput } from '../app/controllers/sosanh.controller.js';

const A = { name: 'Xe A', priceMin: 30000000, l100: 2.0, method: 'cu', tank: 5 };
const B = { name: 'Xe B', priceMin: 32000000, l100: 1.5, method: 'cu', tank: 4 };
const input = { kmPerDay: 30, years: 3, fuelPrice: 20000, area: 'kv2', fees };

test('so sánh: tổng = giá thấp nhất + xăng N năm, khớp model chi phí', () => {
  const r = compare2(A, B, input);
  const fa = fuelMonthly({ kmPerDay: 30, daysPerMonth: 26, l100: 2.0, fuelPrice: 20000 }).cost;
  assert.equal(r.a.fuelMonth, fa);
  assert.equal(r.a.roll.total, 30000000 + 600000 + 105000 + 66000);
  assert.equal(r.a.total, r.a.roll.total + fa * 36);
  assert.equal(r.diff, Math.abs(r.a.total - r.b.total));
});

test('so sánh: số tháng hoà vốn khi xe đắt hơn tiết kiệm xăng hơn', () => {
  const r = compare2(A, B, input);
  // lăn bánh chênh 2.040.000 đ (giá 2 triệu + trước bạ 40.000); xăng chênh 78.000 đ/tháng → ≈ 26,2 tháng
  assert.ok(Math.abs(breakEvenMonths(r.a, r.b) - 2040000 / 78000) < 1e-9);
  assert.equal(compare2(A, { ...B, l100: 2.5 }, input).breakEven, null, 'xe đắt hơn mà tốn xăng hơn: không bao giờ hoà vốn');
  assert.match(summary(r, A, B, 3), /bù lại sau khoảng 27 tháng/);
});

test('so sánh: hai cách đo khác nhau thì không tô ô xăng, kết luận có cảnh báo', () => {
  const C = { ...B, method: 'udc' };
  const r = compare2(A, C, input);
  const rs = rows(r, A, C, 3);
  for (const k of ['l100', 'kml', 'fuelMonth', 'fuelTotal']) assert.equal(rs.find((x) => x.key === k).better, null, k);
  assert.equal(rs.find((x) => x.key === 'price').better, 'a');
  assert.match(summary(r, A, C, 3), /chỉ để tham khảo/);
});

test('so sánh: mọi xe có trang đều so được (đủ giá, ăn xăng, bình)', () => {
  for (const m of xe.withPage()) {
    const c = carInput(m);
    assert.ok(c.priceMin > 0 && c.l100 > 0 && c.tank > 0, m.slug);
  }
});


test('lăn bánh: trước bạ 2%, biển số theo khu vực và mức giá (Thông tư 155/2025), bảo hiểm 66.000 đ', () => {
  assert.equal(plateFee(14000000, 'kv1', fees), 700000);
  assert.equal(plateFee(15000000, 'kv1', fees), 700000);
  assert.equal(plateFee(40000000, 'kv1', fees), 1400000);
  assert.equal(plateFee(40000001, 'kv1', fees), 2800000);
  assert.equal(plateFee(90000000, 'kv2', fees), 105000);
  const r = rollOn(57090000, 'kv1', fees);
  assert.deepEqual(r.items.map((i) => i.cost), [1141800, 2800000, 66000]);
  assert.equal(r.total, 57090000 + 1141800 + 2800000 + 66000);
  assert.throws(() => plateFee(1, 'kv9', fees), /kv9/);
});

test('thông số hãng: xe đang bán có trang đều có nguồn trang sản phẩm; thiếu thì hiện "Hãng chưa công bố", không đoán', () => {
  for (const m of xe.withPage().filter((x) => x.status === 'dang-ban')) {
    assert.ok(m.specs, m.slug);
    assert.ok(/honda\.com\.vn|yamaha-motor\.com\.vn/.test(m.specs.source), m.slug);
  }
  const ab125 = carInput(xe.bySlug('air-blade-125'));
  const r = compare2(ab125, carInput(xe.bySlug('air-blade-160')), input);
  const rs = rows(r, ab125, carInput(xe.bySlug('air-blade-160')), 3);
  assert.equal(rs.find((x) => x.key === 'power').a, 'Hãng chưa công bố');
  assert.equal(rs.find((x) => x.key === 'power').better, null);
  assert.equal(rs.find((x) => x.key === 'trunk').a, '23,2 lít');
});

test('thông số hãng: công suất đổi kW → mã lực', () => {
  const v = carInput(xe.bySlug('vision'));
  const rs = rows(compare2(v, v, input), v, v, 3);
  assert.equal(rs.find((x) => x.key === 'power').a, '6,59 kW (≈ 8,8 mã lực) tại 7.500 vòng/phút');
  assert.equal(rs.find((x) => x.key === 'torque').a, '9,29 Nm tại 6.000 vòng/phút');
});
