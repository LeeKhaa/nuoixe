import test from 'node:test';
import assert from 'node:assert/strict';
import { num, hondaVersionOptions, hondaVersions, hondaSplit, hondaBrake, categoryFor, merge, specsFrom } from '../scripts/cap-nhat-xe.js';

const page = (label, price) => `<select   name="version"\n class="select2"> <option value="103" data-index="0">Phiên bản Thể thao</option>
  <option value="106"\n data-index="1">Phiên bản Tiêu chuẩn</option> </select>
  <div class="motor-360-container show" data-label_model="${label}"> <h2 class="proposal-price"> ${price} <span>VNĐ</span></h2></div>
  <div class="motor-360-container" data-label_model="${label}"> <h2 class="proposal-price"> ${price} </h2></div>`;

test('num đọc dấu phân cách nghìn và thập phân', () => {
  assert.equal(num('1.925'), 1925);
  assert.equal(num('6,59'), 6.59);
  assert.equal(num('155.1'), 155.1);
});

test('Honda: đọc ô chọn phiên bản dù có xuống dòng, giá theo từng phiên bản', () => {
  assert.deepEqual(hondaVersionOptions(page('Phiên bản Thể thao', '36.808.363')), [
    { id: '103', label: 'Phiên bản Thể thao' }, { id: '106', label: 'Phiên bản Tiêu chuẩn' }]);
  assert.deepEqual(hondaVersions(page('Phiên bản Tiêu chuẩn', '31.506.545')), [{ label: 'Phiên bản Tiêu chuẩn', price: 31506545 }]);
});

test('Honda: trang gộp 2 xe tách theo phân khối, bảng thông số chỉ cho bản khớp', () => {
  const it = { key: 'air-blade-160125', name: 'Air Blade 160/125', type: 'tay-ga' };
  const parts = hondaSplit(it, [
    { label: 'Air Blade 160 Phiên bản Thể thao', price: 58790000 },
    { label: 'Air Blade 125 Phiên bản Tiêu chuẩn', price: 42404727 }], { ...specsFrom({}), cc: 156.9 });
  assert.deepEqual(parts.map((p) => [p.key, p.name, p.specs.cc]), [['air-blade-160125#160', 'Air Blade 160', 156.9], ['air-blade-160125#125', 'Air Blade 125', null]]);
  assert.deepEqual(parts[1].versions, [{ name: 'Tiêu chuẩn', price: 42404727 }]);
});

test('Honda: phiên bản trùng tên xe gọi là Tiêu chuẩn', () => {
  const [p] = hondaSplit({ key: 'ct125', name: 'CT125' }, [{ label: 'CT125', price: 85997455 }], specsFrom({}));
  assert.equal(p.versions[0].name, 'Tiêu chuẩn');
});

test('Honda: phanh chỉ ghi câu chung, không đoán phiên bản', () => {
  assert.equal(hondaBrake('hệ thống chống bó cứng phanh ABS').abs, 'mot-so-ban');
  assert.equal(hondaBrake('phanh kết hợp CBS').abs, 'khong');
  assert.equal(hondaBrake('không nhắc'), null);
});

test('Yamaha: tìm trang dòng xe theo đường dẫn hoặc tên', () => {
  const cats = ['https://y.vn/xe/loai-xe/yzf-r15/', 'https://y.vn/xe/loai-xe/nvx/'];
  assert.equal(categoryFor({ firstUrl: 'https://y.vn/xe/nvx-abs-2026/', name: 'NVX' }, cats), cats[1]);
  assert.equal(categoryFor({ firstUrl: 'https://y.vn/xe/yzf-r15m-moi/', name: 'YZF-R15' }, cats), cats[0]);
});

const base = () => ({ updated: '2026-01-01', models: [{
  slug: 'vision', brand: 'Honda', name: 'Vision', type: 'tay-ga', status: 'dang-ban', cc: 109.5, tank: 4.8,
  fuel: { l100: 1.82, method: 'cu' }, price: { min: 31510000, max: 36810000 },
  versions: [{ name: 'Tiêu chuẩn', price: 31510000 }, { name: 'Thể thao', price: 36810000 }],
  specs: { source: 'https://catalog.example/vision.pdf', power: { kw: 6.59, rpm: 7500 } },
  sources: [{ name: 'Catalog', url: 'https://catalog.example/vision.pdf', accessed: '2026-01-01' }],
  official: { key: 'vision' }, verified: true }] });
const sc = (over = {}) => ({ brand: 'Honda', key: 'vision', url: 'https://www.honda.com.vn/xe-may/san-pham/vision', name: 'Vision', type: 'tay-ga',
  versions: [{ name: 'Tiêu chuẩn', price: 31506545 }, { name: 'Thể thao', price: 36808363 }], specs: specsFrom({}), ...over });

test('merge: cập nhật giá từng phiên bản theo trang hãng, giữ nguồn thông số cũ khi không đọc được', () => {
  const r = merge(base(), [sc()], '2026-12-06');
  const m = r.data.models[0];
  assert.deepEqual(m.price, { min: 31506545, max: 36808363 });
  assert.equal(m.specs.source, 'https://catalog.example/vision.pdf');
  assert.equal(m.sources[0].url, 'https://www.honda.com.vn/xe-may/san-pham/vision');
  assert.equal(r.errors.length, 0);
});

test('merge: giá đổi quá 30% thì báo lỗi và giữ giá cũ', () => {
  const r = merge(base(), [sc({ versions: [{ name: 'Tiêu chuẩn', price: 3150654 }] })], '2026-12-06');
  assert.equal(r.errors.length, 1);
  assert.equal(r.data.models[0].price.min, 31510000);
});

test('merge: xe mới thiếu ăn xăng/bình xăng không được thêm', () => {
  const r = merge(base(), [sc({ key: 'blade', name: 'Blade', specs: { ...specsFrom({}), cc: 109.1 } })], '2026-12-06');
  assert.equal(r.data.models.length, 1);
  assert.equal(r.skipped.length, 1);
});

test('merge: bỏ xe phân khối lớn', () => {
  const r = merge(base(), [sc({ key: 'sh350i', name: 'SH350i', specs: { ...specsFrom({}), cc: 329.6, l100: 3.2, tank: 9 } })], '2026-12-06');
  assert.equal(r.data.models.length, 1);
});

test('merge: xe phân khối lớn đã thêm tay vẫn được cập nhật giá', () => {
  const data = base();
  data.models.push({ ...data.models[0], slug: 'sh350i', name: 'SH350i', cc: 330, official: { key: 'sh350i', url: 'https://www.honda.com.vn/x' }, price: { min: 150000000, max: 150000000 }, versions: [{ name: 'Cao cấp', price: 150000000 }] });
  const r = merge(data, [sc({ key: 'sh350i', name: 'SH350i', specs: { ...specsFrom({}), cc: 330, l100: 3.49, tank: 9.3 }, versions: [{ name: 'Cao cấp', price: 153890000 }] })], '2026-12-26');
  assert.equal(r.data.models.length, 2);
  assert.equal(r.data.models[1].price.min, 153890000);
});
