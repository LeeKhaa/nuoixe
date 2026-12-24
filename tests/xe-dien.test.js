import test from 'node:test';
import assert from 'node:assert/strict';
import { parseList, parseInfo, parseSpecs, norm, match, merge, shortName } from '../scripts/cap-nhat-xe-dien.js';
import xeDien from '../data/xe-dien.json' with { type: 'json' };

const card = (name, price, slug) => `<div class="product type-product post-1"><h2 class="woocommerce-loop-product__title">${name}</h2>${price ? `<span class="price"><bdi>${price}&nbsp;<span>VND</span></bdi></span>` : ''}<a href="https://www.yadea.com.vn/san-pham/${slug}/">CHỌN MUA</a></div>`;

test('Yadea: trang danh mục → tên gọn, giá, mã; thẻ không giá vẫn giữ để lấy giá đề xuất', () => {
  const l = parseList(card('Xe Máy Điện YADEA VELAX U', '52,990,000', 'yadea-velax-u') + card('Xe Máy Điện YADEA ODORA S2', '', 'yadea-odora-s2'));
  assert.deepEqual(l, [{ name: 'VELAX U', price: 52990000, buy: 'yadea-velax-u' }, { name: 'ODORA S2', price: null, buy: 'yadea-odora-s2' }]);
  assert.equal(shortName('YADEA iCANDY Lite'), 'iCANDY Lite');
});

test('Yadea: trang thông tin → tốc độ, quãng đường, Wh/km hãng ghi, giá đề xuất', () => {
  const html = '<h1>YADEA ODORA S2</h1><p>Giá bán lẻ đề xuất:</p><p><span>16,500,000 VND</span></p>'
    + '<div>Tốc độ tối đa</div><div>46 Km/h</div><div>Quãng đường</div><div>80 Km*</div>'
    + '<td>Mức tiêu thụ năng lượng</td><td>44,55 Wh/km</td><a href="https://www.yadea.com.vn/san-pham/yadea-odora-s2/">mua</a>'
    + '<p>Đăng ký lái thử</p><a href="https://www.yadea.com.vn/san-pham/khac/">x</a>';
  const i = parseInfo(html);
  assert.equal(i.speed, 46); assert.equal(i.range, '80 km'); assert.equal(i.whkm, 44.55); assert.equal(i.listed, 16500000);
  assert.deepEqual(i.buy, ['yadea-odora-s2']); // link trong ô đăng ký lái thử cuối trang không tính
  assert.equal(parseInfo('<b>Tốc độ tối đa</b><b>35 Km/h</b><b>Quãng đường</b><b>>60 Km*</b>').range, 'Trên 60 km');
  assert.equal(parseInfo('<p>Không có số</p>').whkm, null); // không tự tính Wh/km
});

test('Yadea: bảng nhiều phiên bản → lấy cột có tốc độ trùng dòng tóm tắt', () => {
  const t = ['Tốc độ tối đa', '64 km/h*', '94 km/h*', '68 km/h*', 'Dung lượng pin', '72V30Ah', '72V27Ah*2', '72V45Ah', 'Thời gian sạc', '6-8h', '6-8h', '5h',
    'Công suất danh định', '2000W', '3000W', '2000 w', 'Khối lượng bản thân', '110 Kg', '121 Kg', '121 Kg'].join(' | ');
  assert.deepEqual(parseSpecs(t, 94), { battery: '72V27Ah × 2', charge: '6-8h', power: '3000 W', weight: '121 kg' });
  assert.deepEqual(parseSpecs(t, 68), { battery: '72V45Ah', charge: '5h', power: '2000 W', weight: '121 kg' });
  // Một mẫu, 2 phiên bản ắc quy cạnh nhau; câu quảng cáo dài không lấy làm ô phanh
  const one = ['Dung lượng ắc quy', '60V22Ah', '60V20Ah', 'Hệ thống phanh', 'Hệ thống phanh đĩa trước giúp tăng hiệu quả và tính ổn định khi phanh, phanh sau tang trống bền bỉ', 'Hệ thống phanh', 'Trước đĩa/ Sau tang chống'].join(' | ');
  assert.deepEqual(parseSpecs(one, 46), { battery: '60V22Ah hoặc 60V20Ah', brake: 'Trước đĩa/ Sau tang trống' });
});

test('Yadea: ghép danh mục với trang thông tin, kể cả mã trang hãng gõ sai', () => {
  assert.equal(norm('xe-may-dien-yadea-x-sky-h'), 'x-sky-h');
  assert.equal(norm('yadea-voltguard-u80-2pin'), 'voltguard-u80');
  const infos = [{ slug: 'yadea-orla-2024', buy: ['yadea-orla-2024'] }, { slug: 'zxone', buy: ['xzone'], listed: null }, { slug: 'yadea-odora-s2', buy: ['yadea-odora-s2'], listed: 16500000 }];
  const r = match([{ name: 'ORLA P', price: 21690000, buy: 'yadea-orla-2024' }, { name: 'X-ZONE', price: 15990000, buy: 'xzone' }, { name: 'ODORA S2', price: null, buy: 'yadea-odora-s2' }, { name: 'KHÔNG GIÁ', price: null, buy: 'la' }], infos);
  assert.deepEqual(r.map((x) => [x.name, x.price, x.info?.slug]), [['ORLA P', 21690000, 'yadea-orla-2024'], ['X-ZONE', 15990000, 'zxone'], ['ODORA S2', 16500000, 'yadea-odora-s2']]);
});

test('Yadea: ghi dữ liệu giữ hãng khác; giá đổi quá 30% thì giữ giá cũ và báo', () => {
  const data = { models: [{ slug: 'neos', brand: 'Yamaha', name: "NEO's", whkm: 31.24, price: 36900000, source: {} }, { slug: 'yadea-vekoo', brand: 'Yadea', name: 'VEKOO', price: 15990000, source: { url: 'u', accessed: '2026-12-01' } }] };
  const r = merge(data, [{ name: 'VEKOO', price: 25990000, buy: 'vekoo', info: { url: 'u', whkm: 37.62, speed: 38, range: '65 km' } }], '2026-12-24');
  assert.equal(r.data.models[0].slug, 'neos');
  assert.equal(r.data.models[1].price, 15990000);
  assert.equal(r.data.models[1].whkm, 37.62);
  assert.match(r.errors[0], /đổi quá 30%/);
});

test('dữ liệu xe điện: Yadea có giá, nguồn trang hãng; Wh/km chỉ khi hãng ghi', () => {
  const y = xeDien.models.filter((m) => m.brand === 'Yadea');
  assert.ok(y.length >= 15);
  for (const m of y) {
    assert.ok(m.price > 5e6 && m.price < 2e8, m.name);
    assert.match(m.source.url, /^https:\/\/www\.yadea\.com\.vn\//);
    assert.ok(m.whkm === null || (m.whkm > 10 && m.whkm < 120), m.name);
  }
  assert.equal(new Set(xeDien.models.map((m) => m.slug)).size, xeDien.models.length);
});
