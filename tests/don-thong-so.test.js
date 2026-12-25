import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanValue, size, tidyVersions } from '../scripts/don-thong-so.js';

test('Dọn thông số: kích thước đủ 3 chiều, một kiểu viết; thiếu chiều hoặc gõ sai thì bỏ trống', () => {
  assert.equal(size('4768 x1852x 1384'), '4.768 x 1.852 x 1.384');
  assert.equal(size('4,810 x 1,900 x 1,700 mm'), '4.810 x 1.900 x 1.700');
  assert.equal(size('5.401 × 2.028 × 1.922'), '5.401 x 2.028 x 1.922');
  assert.equal(size('4.716 x 1.934.'), null);
  assert.equal(size('4.829 x 1.60 x 1.444'), null);
});

test('Dọn thông số: ô 0, gạch ngang là ô trống; phẩy hàng nghìn, đơn vị viết một kiểu', () => {
  assert.equal(cleanValue('Cảm biến lùi', '0'), null);
  assert.equal(cleanValue('Treo sau', '-'), null);
  assert.equal(cleanValue('Dung tích (cc)', '1,987'), '1.987');
  assert.equal(cleanValue('Dung tích (cc)', '200'), null);
  assert.equal(cleanValue('Bán kính vòng quay (mm)', '5,7'), '5.700');
  assert.equal(cleanValue('Khoảng sáng gầm (mm)', '166,3'), '166,3');
  assert.equal(cleanValue('Dung lượng pin', '94,9'), '94,9 kWh');
  assert.equal(cleanValue('Khối lượng toàn tải', '1.540 kg'), '1.540 kg');
  assert.equal(cleanValue('Camera lùi', true), true);
});

test('Dọn thông số: bỏ phiên bản "(clone)" của trang nguồn', () => {
  const v = (name) => ({ name, groups: [['Nhóm', [['Số chỗ', '7']]]] });
  assert.deepEqual(tidyVersions([v('Ultimate'), v('Ultimate (clone)')]).map((x) => x.name), ['Ultimate']);
});

test('Dọn thông số: bỏ dòng phí lăn bánh lẫn trong bảng, đổi nhãn về tên chung', () => {
  const [v] = tidyVersions([{ name: 'A', groups: [['An toàn', [
    ['Hệ thống chống bó cứng phanh ABS', true], ['Chống bó cứng phanh (ABS)', null],
    ['Giá niêm yết: 799.000.000 Phí trước bạ (10%) : 79.900.000 Phí sử dụng đường bộ (01 năm):', '1.560.000'],
    ['Phí đăng kí biển số: 14.000.000 Phí đăng kiểm:', '340.000'], ['', 'x']]]] }]);
  assert.deepEqual(v.groups, [['An toàn', [['Chống bó cứng phanh (ABS)', true]]]]);
});
