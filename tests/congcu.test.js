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
  const over = rank(txCars(), { budget: 'tren-100', km: 30, type: '', area: 'kv1' }, { fuelPrice: 20000, fees });
  assert.ok(over.length > 0 && over.every((x) => x.price >= 100e6));
  assert.equal(rank(txCars(), { budget: 'tren-100', km: 30, type: 'xe-so', area: 'kv1' }, { fuelPrice: 20000, fees }).length, 0);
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


import { bill, chargeCost, monthKwh } from '../app/models/dien.model.js';
import { transfer } from '../app/models/sangten.model.js';
import { lineChart } from '../app/models/bieudo.js';
import { fuelHistory } from '../app/controllers/thongtin.controller.js';
import dien from '../data/dien.json' with { type: 'json' };
import sangTen from '../data/phi-sang-ten.json' with { type: 'json' };
import xeDien from '../data/xe-dien.json' with { type: 'json' };

test('giá điện bậc thang: khớp ví dụ EVN (300 kWh = 708.400 đ chưa VAT)', () => {
  assert.equal(bill(300, dien.tiers), 708400);
  assert.equal(bill(100, dien.tiers), 190100);
  assert.equal(bill(0, dien.tiers), 0);
  assert.equal(bill(1000, dien.tiers), 190100 + 228900 + 578800 + 1036800 + 300 * 3844);
});

test('tiền sạc xe = phần tiền điện tăng thêm; vượt bậc thì chia đúng 2 bậc', () => {
  const a = chargeCost(250, 24.4, dien);
  assert.equal(Math.round(a.extra * 10), Math.round(24.4 * 2894 * 10));
  assert.deepEqual([a.fromTier, a.toTier], [3, 3]);
  const b = chargeCost(190, 24.4, dien);
  assert.equal(Math.round(b.extra), Math.round(10 * 2289 + 14.4 * 2894));
  assert.deepEqual([b.fromTier, b.toTier], [2, 3]);
  assert.equal(Math.round(b.withVat), Math.round(b.extra * (1 + dien.vat)));
  assert.equal(monthKwh(30, 31.24), 30 * 26 * 31.24 / 1000);
  for (const m of xeDien.models) assert.ok((m.whkm == null || m.whkm > 0) && m.price > 0 && m.source.url.startsWith('https://') && m.source.accessed);
  for (const s of [...dien.sources, dien.vatSource]) assert.ok(s.url.startsWith('https://') && s.accessed);
});

test('phí sang tên: 1% × giá mới × tỷ lệ còn lại + 35.000 (giữ biển) / 70.000 (đổi biển)', () => {
  assert.deepEqual(sangTen.remain.levels.map((l) => l.rate), [0.9, 0.7, 0.5, 0.3, 0.2]);
  const r = transfer(30000000, 2, 'keep', sangTen);
  assert.equal(r.base, 15000000);
  assert.equal(r.truocBa, 150000);
  assert.equal(r.total, 185000);
  assert.equal(transfer(30000000, 4, 'change', sangTen).total, 60000 + 70000);
});

test('biểu đồ đường: điểm cao nhất ở trên, nhiều kỳ chỉ ghi số ở cao, thấp, hiện tại', () => {
  const x = (values) => [{ id: 'xang', name: 'Xăng', values }];
  const c = lineChart(['a', 'b'], x([19000, 18000])).lines[0];
  assert.ok(c.points[0].cy < c.points[1].cy);
  assert.match(c.path, /^M[\d.]+ [\d.]+ L/);
  const many = lineChart(Array.from({ length: 20 }, (_, i) => String(i)), x(Array.from({ length: 20 }, (_, i) => 18000 + (i % 5) * 100))).lines[0];
  const shown = many.points.filter((p) => p.showValue);
  assert.ok(shown.length <= 3 && many.points.at(-1).showValue);
  assert.equal(lineChart(['a'], x([1])).lines[0].points.length, 1);
});

test('biểu đồ 2 đường: chung một thang giá, kỳ thiếu số thì ngắt đường, chưa có số nào thì bỏ đường', () => {
  const [xang, dau] = lineChart(['a', 'b', 'c', 'd'], [{ id: 'xang', values: [18000, 18500, 18000, 18600] }, { id: 'dau', values: [22000, null, 22000, 22300] }]).lines;
  assert.ok(Math.max(...dau.points.map((p) => p.cy)) < Math.min(...xang.points.map((p) => p.cy))); // dầu đắt hơn: luôn nằm trên
  assert.equal(dau.points.length, 3);
  assert.equal(dau.path.match(/M/g).length, 2);
  assert.equal(lineChart(['a'], [{ id: 'xang', values: [18000] }, { id: 'dau', values: [null] }]).lines.length, 1);
});

test('lịch sử giá xăng: thêm kỳ hiện tại nếu file lịch sử chưa có, mới nhất trước', () => {
  const h = fuelHistory({ effective: '2026-12-10T15:00', price: 18000, priceRegion2: 18400, source: { url: 'u' } }, [{ effective: '2026-12-03T15:00', price: 18580 }]);
  assert.deepEqual(h.map((i) => i.effective), ['2026-12-10T15:00', '2026-12-03T15:00']);
  assert.equal(fuelHistory({ example: true }, [{ effective: 'x', price: 1 }]).length, 1);
});

import { money as mpMoney, match as mpMatch } from '../app/models/mucphat.model.js';
import phatData from '../data/phat-xe-may.json' with { type: 'json' };

test('mức phạt: số tiền viết gọn, tìm không dấu, lọc theo nhóm', () => {
  assert.equal(mpMoney({ min: 400000, max: 600000 }), '400.000–600.000 đ');
  assert.equal(mpMoney({ min: 800000, max: 1000000 }), '800.000 đ–1 triệu');
  assert.equal(mpMoney({ min: 6000000, max: 8000000 }), '6–8 triệu');
  assert.equal(mpMoney({ warning: true }), 'Cảnh cáo');
  const red = phatData.items.find((i) => i.name.startsWith('Vượt đèn đỏ'));
  assert.ok(mpMatch(red, '', 'den do') && mpMatch(red, 'tin-hieu', 'Đèn ĐỎ') && !mpMatch(red, 'con', ''));
});

test('mức phạt: lỗi nào cũng có nhóm hợp lệ, căn cứ điều khoản, khung tiền đúng chiều', () => {
  const ids = new Set(phatData.groups.map((g) => g.id));
  for (const i of phatData.items) {
    assert.ok(ids.has(i.group), i.name);
    assert.match(i.ref, /Điều (7|14|18)\b/, i.name);
    if (!i.warning) assert.ok(i.min > 0 && i.max > i.min, i.name);
  }
  for (const d of [phatData.decree, phatData.amend]) assert.match(d.url, /^https:\/\/congbao\.chinhphu\.vn\//);
});

import otoData from '../data/phat-o-to.json' with { type: 'json' };

test('mức phạt ô tô: tiền theo đầu người, không phạt tiền; lọc loại xe giữ lỗi chung', () => {
  assert.equal(mpMoney({ min: 400000, max: 600000, per: 'người vượt' }), '400.000–600.000 đ / người vượt');
  assert.equal(mpMoney({ extra: 'Tịch thu xe' }), 'Không phạt tiền');
  const chung = { group: 'toc-do', name: 'Chạy quá tốc độ trên 35 km/h' };
  const tai = { group: 'tai', name: 'Nhận, trả hàng trên đường cao tốc', xe: 'tai' };
  for (const xe of ['', 'con', 'khach', 'tai']) assert.ok(mpMatch(chung, '', '', xe), xe);
  assert.deepEqual(['', 'con', 'khach', 'tai'].map((xe) => mpMatch(tai, '', '', xe)), [true, false, false, true]);
});

test('mức phạt ô tô: mỗi lỗi có nhóm, điều khoản ô tô, khung tiền đúng chiều, không trùng căn cứ', () => {
  const ids = new Set(otoData.groups.map((g) => g.id));
  const refs = new Set();
  for (const i of otoData.items) {
    assert.ok(ids.has(i.group), i.name);
    assert.match(i.ref, /^(điểm [a-zđ] )?khoản \d+a?\b.* Điều (6|13|17|18|20|21|22|23|24|34|35)$/, i.ref);
    assert.ok(!refs.has(i.ref), `trùng căn cứ ${i.ref}`);
    refs.add(i.ref);
    if ('max' in i) assert.ok(i.min > 0 && i.max > i.min, i.name);
    else assert.ok(i.warning || i.extra, `lỗi không phạt tiền phải là cảnh cáo hoặc tịch thu: ${i.name}`);
    if (i.points) assert.match(String(i.points), /^(2|3|4|6|8|10|4–10)$/, i.name);
    if (i.xe) assert.ok(['khach', 'tai'].includes(i.xe), i.name);
    if (i.from) assert.ok(i.from > otoData.amend.effective, i.name);
  }
  // Khung tiền chuẩn của Điều 6 (NĐ 168): khoản → [min, max] triệu
  const K6 = { 1: [0.4, 0.6], 2: [0.6, 0.8], 3: [0.8, 1], 4: [2, 3], 5: [4, 6], 6: [6, 8], 7: [12, 14], 8: [16, 18], 9: [18, 20], 10: [20, 22], 11: [30, 40], 12: [40, 50], 13: [50, 70] };
  for (const i of otoData.items.filter((x) => / Điều 6$/.test(x.ref) && 'max' in x)) {
    const k = Number(i.ref.match(/khoản (\d+)/)[1]);
    assert.deepEqual([i.min / 1e6, i.max / 1e6], K6[k], i.ref);
  }
  // Lỗi NĐ 238 bổ sung phải có mặt
  for (const r of ['khoản 1a Điều 6', 'khoản 8a Điều 20', 'điểm n khoản 5 Điều 20', 'điểm e khoản 8 Điều 21']) assert.ok(otoData.items.some((i) => i.ref === r && i.nd238), r);
  for (const d of [otoData.decree, otoData.amend]) assert.match(d.url, /^https:\/\/congbao\.chinhphu\.vn\//);
});
