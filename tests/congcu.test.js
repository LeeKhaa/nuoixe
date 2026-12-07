import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rollOn, plateTier } from '../app/models/lanbanh.model.js';
import { rank } from '../app/models/timxe.model.js';
import { check, levelsFor, addMonths, describe } from '../app/models/khithai.model.js';
import { txCars } from '../app/controllers/congcu.controller.js';
import fees from '../data/phi-lan-banh.json' with { type: 'json' };
import rules from '../data/khi-thai.json' with { type: 'json' };


test('giá lăn bánh: bậc biển số Hà Nội, TP.HCM theo giá xe; tỉnh khác 1 mức', () => {
  assert.equal(plateTier(14e6, 'kv1', fees).label, 'xe đến 15 triệu');
  assert.equal(plateTier(31.5e6, 'kv1', fees).label, 'xe 15–40 triệu');
  assert.equal(plateTier(57e6, 'kv1', fees).label, 'xe trên 40 triệu');
  assert.equal(plateTier(57e6, 'kv2', fees).label, '');
  assert.equal(rollOn(31506545, 'kv1', fees).total, 31506545 + 630131 + 1400000 + 66000);
});

test('tìm xe: lọc đúng ngân sách và loại, xếp theo tổng 3 năm tăng dần, tối đa 5', () => {
  const list = rank(txCars(), { budget: '25-40', km: 30, type: 'tay-ga', area: 'kv1' }, { fuelPrice: 20000, fees });
  assert.ok(list.length > 0 && list.length <= 5);
  for (const c of list) { assert.equal(c.type, 'tay-ga'); assert.ok(c.price >= 25e6 && c.price < 40e6); }
  for (let i = 1; i < list.length; i++) assert.ok(list[i].total >= list[i - 1].total);
  const c = list[0];
  assert.equal(Math.round(c.total), Math.round(rollOn(c.price, 'kv1', fees).total + 30 * 26 * c.l100 / 100 * 20000 * 36));
  assert.equal(rank(txCars(), { budget: 'tren-100', km: 30, type: '', area: 'kv1' }, { fuelPrice: 20000, fees }).length, 0);
});

test('khí thải: ngày bắt đầu theo nơi, hạn 18 tháng, mức theo năm sản xuất (Quyết định 13/2026)', () => {
  assert.equal(addMonths('2027-07-01', 18), '2029-01-01');
  assert.equal(check({ place: 'tp-hcm', kind: 'mo-to', year: 2015 }, rules).start, '2027-07-01');
  assert.equal(check({ place: 'da-nang', kind: 'mo-to', year: 2015 }, rules).start, '2028-07-01');
  assert.equal(check({ place: 'tinh-khac', kind: 'mo-to', year: 2015 }, rules).start, '2030-07-01');
  const lv = (kind, y) => levelsFor(kind, y, rules).map((l) => l.level);
  assert.deepEqual(lv('mo-to', 2007), [1]);
  assert.deepEqual(lv('mo-to', 2008), [2]);
  assert.deepEqual(lv('mo-to', 2017), [3]);
  assert.deepEqual(lv('mo-to', 2026), [3, 4]);
  assert.deepEqual(lv('gan-may', 2015), [1]);
  assert.deepEqual(lv('gan-may', 2016), [null]);
  assert.deepEqual(lv('gan-may', 2020), [2]);
  assert.equal(check({ place: 'ha-noi', kind: 'mo-to', year: 2005 }, rules).min.meets, 'no');
  assert.equal(check({ place: 'ha-noi', kind: 'mo-to', year: 2010 }, rules).min.meets, 'yes');
  assert.equal(check({ place: 'hue', kind: 'mo-to', year: 2005 }, rules).min, null);
  assert.match(describe(check({ place: 'can-tho', kind: 'gan-may', year: 2016 }, rules), 2016).lead, /không ghi rõ/);
  for (const s of [...rules.sources, ...rules.citySources]) assert.ok(s.url.startsWith('https://') && s.accessed);
});

