import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare2, rows, summary, breakEvenMonths } from '../app/models/sosanh.model.js';
import { fuelMonthly } from '../app/models/chiphi.model.js';
import * as xe from '../app/models/xe.model.js';
import { carInput } from '../app/controllers/sosanh.controller.js';

const A = { name: 'Xe A', priceMin: 30000000, l100: 2.0, method: 'cu', tank: 5 };
const B = { name: 'Xe B', priceMin: 32000000, l100: 1.5, method: 'cu', tank: 4 };
const input = { kmPerDay: 30, years: 3, fuelPrice: 20000 };

test('so sánh: tổng = giá thấp nhất + xăng N năm, khớp model chi phí', () => {
  const r = compare2(A, B, input);
  const fa = fuelMonthly({ kmPerDay: 30, daysPerMonth: 26, l100: 2.0, fuelPrice: 20000 }).cost;
  assert.equal(r.a.fuelMonth, fa);
  assert.equal(r.a.total, 30000000 + fa * 36);
  assert.equal(r.diff, Math.abs(r.a.total - r.b.total));
});

test('so sánh: số tháng hoà vốn khi xe đắt hơn tiết kiệm xăng hơn', () => {
  const r = compare2(A, B, input);
  // xăng chênh mỗi tháng: 780 km × 0,5 L/100 km × 20.000 = 78.000 đ → 2 triệu ÷ 78.000 ≈ 25,6 tháng
  assert.ok(Math.abs(breakEvenMonths(r.a, r.b) - 2000000 / 78000) < 1e-9);
  assert.equal(compare2(A, { ...B, l100: 2.5 }, input).breakEven, null, 'xe đắt hơn mà tốn xăng hơn: không bao giờ hoà vốn');
  assert.match(summary(r, A, B, 3), /bù lại sau khoảng 26 tháng/);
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

