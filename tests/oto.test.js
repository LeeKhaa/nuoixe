// Ô tô: kiểm dữ liệu data/o-to.json (nguồn, giá, slug) và trang /o-to dựng ra
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import raw from '../data/o-to.json' with { type: 'json' };
import * as oto from '../app/models/oto.model.js';
import * as ctrl from '../app/controllers/oto.controller.js';
import * as view from '../app/controllers/oto-view.js';
import * as tools from '../app/controllers/oto-congcu.controller.js';
import { routes } from '../app/routes.js';
import { formatGia, formatGiaRange } from '../app/models/so.js';

test('data/o-to.json hợp lệ: mọi hãng có nguồn https + ngày tra, giá trong khoảng', () => {
  assert.deepEqual(oto.validate(raw), []);
  assert.ok(oto.all().length > 100);
});

test('validate bắt lỗi nguồn thiếu, slug trùng, giá sai, hãng lạ', () => {
  const b = { name: 'A', label: 'Giá', sources: [{ name: 's', url: 'https://a.vn', accessed: '2026-12-25', kind: 'chinh-hang' }] };
  const ok = { updated: '2026-12-25', brands: [b], models: [{ slug: 'a-x', brand: 'A', name: 'X', versions: [{ name: 'v', price: 500e6 }] }] };
  assert.deepEqual(oto.validate(ok), []);
  const bad = (patch) => oto.validate({ ...ok, ...patch }).length > 0;
  assert.ok(bad({ brands: [{ ...b, sources: [{ ...b.sources[0], url: 'http://a.vn' }] }] }));
  assert.ok(bad({ brands: [{ ...b, sources: [{ ...b.sources[0], accessed: '' }] }] }));
  assert.ok(bad({ brands: [{ ...b, sources: [{ ...b.sources[0], kind: 'bao' }] }] }));
  assert.ok(bad({ models: [ok.models[0], ok.models[0]] }));
  assert.ok(bad({ models: [{ ...ok.models[0], versions: [{ name: 'v', price: 5e6 }] }] }));
  assert.ok(bad({ models: [{ ...ok.models[0], brand: 'B' }] }));
  assert.ok(bad({ models: [{ ...ok.models[0], versions: undefined }] }));
  assert.ok(bad({ models: [{ ...ok.models[0], src: 3 }] }));
});

test('hãng lấy giá ở đại lý: trang ghi rõ giá thấp nhất trong các đại lý đã tra', () => {
  const m = oto.all().find((x) => x.sources.filter((s) => s.kind === 'dai-ly').length > 1);
  assert.ok(m, 'có hãng nhiều đại lý');
  assert.match(ctrl.detail(m.slug).data.note, /Giá thấp nhất trong \d+ đại lý .* đã tra/);
});

test('tên đầy đủ, giá gọn', () => {
  assert.equal(oto.bySlug('mazda2').fullName, 'Mazda2');
  assert.equal(oto.bySlug('toyota-vios').fullName, 'Toyota Vios');
  assert.equal(formatGia(569900000), '569,9 triệu');
  assert.equal(formatGia(1250000000), '1,25 tỷ');
  assert.equal(formatGiaRange(539e6, 569e6), '539–569 triệu');
  assert.equal(formatGiaRange(899e6, 1149e6), '899 triệu – 1,149 tỷ');
});

test('tiêu đề ≤ 60 ký tự, mô tả 120–160 ký tự cho mọi trang ô tô', () => {
  const pages = routes.filter((r) => /^\/(o-to|(gia-lan-banh|tra-gop|chi-phi-nuoi|so-sanh)-o-to)(\/|$)/.test(r.path));
  assert.ok(pages.length > 250);
  for (const page of pages.map((r) => r.handler())) {
    const { pageTitle, description, canonical } = page.data;
    const title = pageTitle.replace(/ [|–-] Cẩm Nang Xe Việt$/, "");
    assert.ok(title.length <= 60, `${canonical}: tiêu đề ${title.length} ký tự`);
    assert.ok(description.length >= 120 && description.length <= 160, `${canonical}: mô tả ${description.length} ký tự`);
  }
});

test('dist có /o-to và trang từng mẫu xe (sau npm run build)', { skip: !fs.existsSync(new URL('../dist/o-to/index.html', import.meta.url)) }, () => {
  const list = fs.readFileSync(new URL('../dist/o-to/index.html', import.meta.url), 'utf8');
  assert.match(list, /Danh sách xe/);
  assert.match(list, /aria-current="page"[^>]*>Ô tô/);
  for (const m of oto.all()) assert.ok(fs.existsSync(new URL(`../dist/o-to/${m.slug}/index.html`, import.meta.url)), m.slug);
  const xe = fs.readFileSync(new URL('../dist/xe/index.html', import.meta.url), 'utf8');
  assert.match(xe, /href="\/o-to"/);
});

// ---------- Giá lăn bánh ô tô ----------
import fees from '../data/phi-lan-banh-o-to.json' with { type: 'json' };
import { rollOnOto } from '../app/models/lanbanh-oto.model.js';

test('phí lăn bánh ô tô: mọi khoản có nguồn https + ngày tra', () => {
  for (const k of ['truocBa', 'bienSo', 'duongBo', 'baoHiem', 'dangKiem']) {
    assert.ok(fees[k].sources.length, k);
    for (const s of fees[k].sources) { assert.match(s.url, /^https:\/\//, k); assert.match(s.accessed, /^\d{4}-\d{2}-\d{2}$/, k); }
  }
});

test('lăn bánh ô tô: Hà Nội 12%, nơi khác 10%, bán tải 60%, xe điện 0%', () => {
  const p = 500e6, tb = (o) => rollOnOto(p, o, fees).items.find((i) => i.key === 'truocBa').cost;
  assert.equal(tb({ area: 'ha-noi' }), 60e6);
  assert.equal(tb({ area: 'tp-hcm' }), 50e6);
  assert.equal(tb({ area: 'ha-noi', banTai: true }), 36e6);
  assert.equal(tb({ area: 'ha-noi', dien: true }), 0);
  assert.equal(tb({ area: 'tinh-khac', rate: 0.12 }), 60e6);
  const r = rollOnOto(p, { area: 'tinh-khac' }, fees);
  // 500tr + 50tr + biển 140.000 + đường bộ 1.560.000 + bảo hiểm 480.700 + đăng kiểm 94.500
  assert.equal(r.total, 552275200);
  assert.deepEqual(r.missing, []);
  assert.equal(rollOnOto(p, { area: 'tinh-khac', cho: 'tu6' }, fees).total - r.total, 873400 - 480700);
  // Bán tải: phí đường bộ, đăng kiểm chưa có nguồn → không cộng, báo thiếu
  assert.deepEqual(rollOnOto(p, { area: 'ha-noi', banTai: true }, fees).missing, ['duongBo', 'dangKiem']);
});

test('trang ô tô có giá lăn bánh từng bản; xe tải, xe 16 chỗ không tính', () => {
  const vios = ctrl.detail('toyota-vios').data;
  assert.equal(vios.areas.length, 3);
  for (const r of vios.rows) for (const a of vios.areas) assert.match(r[a.value], /\sđ$/);
  assert.ok(ctrl.detail('ford-transit').data.lbSkip);
  const lb = tools.lanBanh().data;
  assert.ok(lb.cars['toyota-vios'] && !lb.cars['ford-transit']);
});

// ---------- Thông số kỹ thuật (VnExpress V-Car) ----------
import specs from '../data/o-to-thong-so.json' with { type: 'json' };
import * as ts from '../app/models/oto-thongso.model.js';
import { parsePb, assign, links } from '../scripts/cap-nhat-thong-so-o-to.js';

test('data/o-to-thong-so.json hợp lệ, mọi mã có trong data/o-to.json', () => {
  assert.deepEqual(ts.validate(specs), []);
  for (const slug of Object.keys(specs.models)) assert.ok(oto.bySlug(slug), slug);
  assert.ok(Object.keys(specs.models).length > 100);
});

const PB = `<title>MG G50 2025 1.5 MT COM - Thông số kỹ thuật, giá lăn bánh</title>
<option data-version-id="1">1.5 MT COM - 559 triệu</option><option data-version-id="2">1.5T AT LUX - 749 triệu</option>
Loại xe: MPV Xuất xứ: Nhập khẩu Phiên bản
<div class="list-collaps mb30 list-version-infor" data-version-id="1"><div class="collapsed">Động cơ/hộp số</div>
<div class="td1"><b>Hộp số</b></div><div class="td2"> MT 6 cấp </div>
<div class="td1"><b>Cần số điện tử </b></div><div class="td2"><svg class="icon-svg"><use xlink:href="#check2"></use></svg></div>
<div class="td1"><b>Số túi khí</b></div><div class="td2"> </div></div>
<div class="list-collaps mb30 list-version-infor" data-version-id="2"><div class="collapsed">Động cơ/hộp số</div>
<div class="td1"><b>Hộp số</b></div><div class="td2">DCT 7 cấp</div>
<div class="td1"><b>Cần số điện tử</b></div><div class="td2"><svg class="icon-svg red"><use xlink:href="#cancel"></use></svg></div></div>
<a href="/oto-xe-may/v-car/phien-ban-xe/mg-g50-2026-1-5-mt-com-1027">x</a> "v-car/phien-ban-xe/mg-g50-2024-cu-9"`;

test('đọc trang phiên bản V-Car: tên bản bỏ giá, ✓ / ✕ thành true / false, ô trống null', () => {
  const r = parsePb(PB);
  assert.equal(r.title, 'MG G50 2025');
  assert.equal(r.type, 'MPV');
  assert.equal(r.origin, 'Nhập khẩu');
  assert.deepEqual(r.versions.map((v) => v.name), ['1.5 MT COM', '1.5T AT LUX']);
  assert.deepEqual(r.versions[0].groups[0], ['Động cơ/hộp số', [['Hộp số', 'MT 6 cấp'], ['Cần số điện tử', true], ['Số túi khí', null]]]);
  assert.equal(r.versions[1].groups[0][1][1][1], false);
  // chỉ lấy link phiên bản thật (href), bỏ link đời cũ trong dữ liệu nhúng
  assert.deepEqual(links(PB, 'phien-ban-xe'), ['mg-g50-2026-1-5-mt-com-1027']);
});

test('chia phiên bản V-Car cho các mẫu chung một dòng xe', () => {
  const v = (name) => ({ name, groups: [] });
  const page = { versions: [v('1.5 AT'), v('1.5 Luxury'), v('Sport 1.5 Luxury')] };
  const r = assign(page, [{ slug: 'mazda2', name: 'Mazda2', versions: [{ name: '1.5L AT' }] }, { slug: 'mazda2-sport', name: 'Mazda2 Sport', versions: [{ name: '1.5L Luxury' }] }]);
  assert.deepEqual(r.mazda2.map((x) => x.name), ['1.5 AT', '1.5 Luxury']);
  assert.deepEqual(r['mazda2-sport'].map((x) => x.name), ['Sport 1.5 Luxury']);
  // Đời cũ không khớp tên bản nào thì không nhận thông số đời mới
  const cx5 = assign({ versions: [v('2.5 Deluxe'), v('2.5 HEV Premium')] }, [
    { slug: 'mazda-cx-5', name: 'CX-5', versions: [{ name: '2.0L Deluxe' }] },
    { slug: 'mazda-cx-5-the-he-moi', name: 'CX-5 thế hệ mới', versions: [{ name: '2.5 Deluxe' }, { name: '2.5 HEV Premium' }] }]);
  assert.equal(cx5['mazda-cx-5'].length, 0);
  assert.equal(cx5['mazda-cx-5-the-he-moi'].length, 2);
});

test('bảng thông số gộp phiên bản thành cột, thông số chính có động cơ và số chỗ', () => {
  const slug = Object.keys(specs.models).find((s) => specs.models[s].versions.length > 1);
  const t = ts.table(slug);
  assert.equal(t.versions.length, specs.models[slug].versions.length);
  for (const g of t.groups) for (const r of g.rows) assert.equal(r.values.length, t.versions.length);
  const s = view.specView(oto.bySlug(slug));
  assert.ok(s.facts.some((f) => f.label === 'Số chỗ'));
  assert.ok(s.groups.find((g) => g.name === 'Động cơ/hộp số')?.open);
});

// ---------- Ảnh ô tô ----------
import anhData from '../data/o-to-anh.json' with { type: 'json' };
import * as anh from '../app/models/oto-anh.model.js';
import { parseKia, parseMG, thin, colorName, slugify } from '../scripts/tai-anh-o-to.js';

test('data/o-to-anh.json hợp lệ, tệp ảnh có trong public/', () => {
  assert.deepEqual(anh.validate(anhData, { checkFiles: true }), []);
  for (const slug of Object.keys(anhData.models)) assert.ok(oto.bySlug(slug), slug);
});

test('đọc ảnh xoay Kia (tên màu bỏ mã sơn, mã màu) và MG (tên theo mã màu)', () => {
  const kia = `<section class="__product_detail_feature_360"><div class="swiper-slide"><div class="cloudimage-360" data-image-list="[&quot;https:\\/\\/k.vn\\/a-72.webp&quot;,&quot;https:\\/\\/k.vn\\/a-71.webp&quot;]"></div></div>
<div class="swiper-slide"><div class="text-center no-360"><img src="https://k.vn/b.png" alt=""></div></div>
<span data-name="[&quot;Xanh r\\u00eau - JUG&quot;,&quot;xanh M4B&quot;]"></span><div class="swiper-pagination" data-color=[&quot;#616e48&quot;,&quot;#fff&quot;]></div></section>`;
  const k = parseKia(kia);
  assert.deepEqual(k.colors.map((c) => [c.name, c.hex, c.frames.length]), [['Xanh rêu', '#616e48', 2], ['Xanh', '#ffffff', 1]]);
  const mg = `<span class="tt-product__car">MG5 1.5L STD</span><div class="box-color"><a style="background-color: #dd3333!important" href="#" class="box-car-red active" data-image-list-x='["https://m.vn/1.png","https://m.vn/2.png"]'><i></i></a></div>`;
  const m = parseMG(mg);
  assert.equal(m.version, 'MG5 1.5L STD');
  assert.deepEqual(m.colors.map((c) => [c.name, c.hex, c.frames.length]), [['Đỏ', '#dd3333', 2]]);
  assert.equal(colorName('#f3f3f3'), 'Trắng');
  assert.equal(thin(Array.from({ length: 72 }, (_, i) => i)).length, 24);
  assert.equal(slugify('Trắng Ngọc Quý Phái'), 'trang-ngoc-quy-phai');
});

// ---------- Kiểm giá hằng tuần + sửa giá ở /admin ----------
import { amounts, parseHonda, check, applyHonda, targets } from '../scripts/cap-nhat-gia-o-to.js';
import { mergeOto, removeOto, editBrand, editPairs } from '../worker/admin-oto.js';
import { otoStatus } from '../app/controllers/admin.controller.js';
import cap from '../data/o-to-so-sanh.json' with { type: 'json' };

test('gom số tiền trên trang nguồn ở nhiều cách viết', () => {
  const a = amounts('<b>1.250.000.000</b> VND · 999,000,000đ · Giá từ 569,9 triệu · 1,198 tỷ · {"price":458000000} · 2026 · 12.500.000');
  for (const n of [1250e6, 999e6, 569.9e6, 1198e6, 458e6]) assert.ok(a.has(n), String(n));
  assert.ok(!a.has(12.5e6));
});

test('kiểm giá: giá từng thấy mà mất thì báo, giá chưa từng thấy thì bỏ qua', () => {
  const items = [{ key: 'x|A', price: 500e6 }, { key: 'x|B', price: 600e6 }, { key: 'x|C', price: 700e6 }];
  const r = check(items, new Set([500e6]), ['x|A', 'x|B']);
  assert.deepEqual(r.seen, ['x|A']);
  assert.deepEqual(r.lost.map((x) => x.key), ['x|B']);
  assert.equal(r.checkable, 2);
  const t = targets(raw);
  assert.ok([...t.values()].every((s) => s.items.length > 0));
});

test('bảng giá Honda: giá màu rẻ nhất mỗi bản, đổi ≤ 30% thì ghi', () => {
  const html = `<div class="price-desktop"><table><tr><td rowspan="3"><div class="d-flex justify-content-center model-name"> CITY </div></td>
    <td rowspan="2" class="model-name"> RS </td><td>Đỏ</td><td class="price-tag"><span>579.000.000</span> VND</td></tr>
    <td>Trắng</td><td class="price-tag"><span>575.000.000</span> VND</td></tr><td rowspan="1" class="model-name"> L </td><td>Đen</td><td class="price-tag"><span>900.000.000</span> VND</td></tr></table>`;
  const tb = parseHonda(html);
  assert.deepEqual(tb, { CITY: { RS: 575e6, L: 900e6 } });
  const d = structuredClone(raw);
  const r = applyHonda(d, tb);
  assert.deepEqual(r.changes, ['Honda City RS: 569 → 575 triệu']);
  assert.equal(r.errors.length, 1); // L 539 → 900: quá 30%, giữ số cũ
  assert.equal(d.models.find((m) => m.slug === 'honda-city').versions.find((v) => v.name === 'L').price, 539e6);
});

test('/admin sửa giá ô tô: link mới thành nguồn mới, link cũ ghi lại ngày tra', () => {
  const r = mergeOto(raw, { slug: 'kia-k3', url: 'https://kiavietnam.com.vn/gia-xe', kind: 'chinh-hang', versions: [{ name: '1.6 Luxury', price: '599000000' }] }, '2027-01-05');
  assert.ok(!r.errors, r.errors?.join());
  assert.equal(r.data.models.find((m) => m.slug === 'kia-k3').versions[0].price, 599e6);
  assert.equal(r.data.brands.find((b) => b.name === 'Kia').sources[0].accessed, '2027-01-05');
  const r2 = mergeOto(raw, { slug: 'kia-k3', url: 'https://daily-kia.vn/gia', kind: 'dai-ly', versions: [{ name: 'Luxury', price: 580e6 }] }, '2027-01-05');
  const k = r2.data.models.find((m) => m.slug === 'kia-k3');
  assert.equal(r2.data.brands.find((b) => b.name === 'Kia').sources[k.src].url, 'https://daily-kia.vn/gia');
  assert.match(mergeOto(raw, { slug: 'kia-k3', url: 'http://x', kind: 'dai-ly', versions: [] }, '2027-01-05').errors[0], /https/);
  assert.match(mergeOto(raw, { slug: 'kia-k3', url: 'https://x.vn', kind: 'dai-ly', versions: [{ name: 'A', price: 'abc' }] }, '2027-01-05').errors[0], /giá/);
});

test('/admin sửa giá ô tô: đổi tên bản vẫn giữ link thông số của bản đó', () => {
  const car = raw.models.find((m) => m.versions?.some((v) => v.spec)), v = car.versions.find((x) => x.spec);
  const url = raw.brands.find((b) => b.name === car.brand).sources[car.src || 0].url;
  const r = mergeOto(raw, { slug: car.slug, url, kind: 'chinh-hang', versions: [{ name: 'Tên mới', old: v.name, price: v.price }] }, '2027-01-05');
  assert.ok(!r.errors, r.errors?.join());
  assert.equal(r.data.models.find((m) => m.slug === car.slug).versions[0].spec, v.spec);
});

test('/admin thêm mẫu mới, xoá mẫu: gỡ cặp so sánh và chuyển hướng link cũ', () => {
  const input = { isNew: true, slug: 'kia-thu', brand: 'Kia', name: 'Thử', mode: 'khoang', min: '500000000', max: '600000000', url: 'https://kiavietnam.com.vn/thu', kind: 'chinh-hang' };
  const r = mergeOto(raw, input, '2027-01-05');
  assert.ok(!r.errors, r.errors?.join());
  assert.deepEqual(r.data.models.find((m) => m.slug === 'kia-thu').range, { min: 5e8, max: 6e8 });
  assert.ok(mergeOto(raw, { ...input, slug: 'kia-k3' }, '2027-01-05').errors, 'trùng mã');
  const slug = cap[0][0], d = removeOto(raw, cap, slug, '', '2027-01-05');
  assert.ok(!d.data.models.some((m) => m.slug === slug) && !d.pairs.some((p) => p.includes(slug)));
  assert.match(d.redirects, new RegExp(`/o-to/${slug} /o-to/hang/`));
  assert.match(d.redirects, new RegExp(`/so-sanh-o-to/${cap[0].join('-vs-')} /so-sanh-o-to`));
});

test('/admin sửa hãng, cặp so sánh', () => {
  const b = raw.brands[0];
  assert.equal(editBrand(raw, { ...b, label: 'Giá từ' }, '2027-01-05').data.brands[0].label, 'Giá từ');
  const [x, y] = cap[0];
  assert.match(editPairs(raw, cap, { op: 'add', a: y, b: x }).errors[0], /đã có/);
  assert.equal(editPairs(raw, cap, { op: 'remove', a: y, b: x }).pairs.length, cap.length - 1);
});

test('/admin tình trạng dữ liệu ô tô: đủ mọi mẫu', () => {
  const s = otoStatus();
  assert.equal(Object.keys(s).length, raw.models.length);
  assert.ok(s['toyota-vios'].spec > 0 && s['toyota-vios'].seats.min === 5);
});

// ---------- Thông số từ trang hãng / chép tay (mẫu V-Car không có) ----------
import { parseKia as kiaSpecs, parseMG as mgSpecs, match as matchSpecs, label as specLabel, value as specValue, PAGES as SPEC_PAGES } from '../scripts/thong-so-hang.js';
import tay from '../data/o-to-thong-so-tay.json' with { type: 'json' };

test('thông số trang Kia: mỗi bản một bảng, nhãn đổi về tên V-Car, ● / - thành có / không', () => {
  const html = `<div class="product-spec-variant" data-spec-variant="92"><h3 class="product-spec-variant__title">Sportage 2.0G Premium</h3>
    <div class="panel panel-default"><h4 class="panel-title"> <a href="#x"> Động cơ - hộp số </a></h4>
    <table><tbody><tr><th>Loại động cơ / Engine type</th><td>Smartstream 2.0G</td></tr><tr><th>Mômen xoắn cực đại (Nm/ rpm) / Max. torque</th><td>192 / 4500</td></tr>
    <tr><th>Hộp số / Transmission</th><td>Tự động 6 cấp / 6AT</td></tr><tr><th>Cửa sổ trời</th><td>●</td></tr><tr><th>Sạc không dây</th><td>-</td></tr></tbody></table></div></div>`;
  const v = kiaSpecs(html, 'Sportage');
  assert.deepEqual(v, [{ name: '2.0G Premium', groups: [['Động cơ/hộp số', [['Kiểu động cơ', 'Smartstream 2.0G'], ['Mô-men xoắn (Nm/ rpm)', '192 / 4500'], ['Hộp số', 'Tự động 6 cấp'], ['Cửa sổ trời', true], ['Sạc không dây', false]]]] }]);
  assert.deepEqual(matchSpecs([...v, { name: 'Khác', groups: [] }], [{ name: '2.0G premium' }]).map((x) => x.name), ['2.0G Premium']);
  assert.deepEqual(matchSpecs(v, [{ name: 'Luxury' }, { name: 'GT' }]), []); // không gán bảng bản khác
  assert.equal(specValue('Normal / Eco / Sport'), 'Normal / Eco / Sport');
  assert.equal(specLabel('Công suất cực đại (hp/ rpm) / Max. power'), 'Công suất (hp/ rpm)');
});

test('thông số trang MG: thông số chung + bảng từng bản; "Công suất/Trọng lượng" không lẫn vào công suất', () => {
  const html = `<div class="block-car__info"><div><span>Động cơ:</span><strong>DOHC 1,5L</strong></div><div><span>Công suất cực đại:</span><strong>112Hp</strong></div></div></div></div>
    <span class="tt-product__car">MG ZS STD</span><table><tr><td><span>Hộp số</span></td><td class="text-center">:</td><td><span>CVT</span></td></tr>
    <tr><td><span>Công suất/Trọng lượng</span></td><td>:</td><td><span>0,086 Hp/Kg</span></td></tr><tr><td><span>Kích thước tổng thể</span></td><td>:</td><td><span>4.323mm x 1.809mm x 1.653mm</span></td></tr></table>`;
  const [v] = mgSpecs(html, 'ZS');
  assert.equal(v.name, 'STD');
  const rows = Object.fromEntries(v.groups.flatMap((g) => g[1]));
  assert.equal(rows['Công suất'], '112Hp');
  assert.equal(rows['Kiểu động cơ'], 'DOHC 1,5L');
  assert.equal(rows['Tỉ lệ công suất/trọng lượng'], '0,086 Hp/Kg');
  assert.equal(rows['Kích thước dài x rộng x cao (mm)'], '4.323 x 1.809 x 1.653');
});

test('thông số chép tay: hợp lệ, đúng mẫu đang bán, có nguồn https + ngày tra', () => {
  assert.deepEqual(ts.validate({ updated: '2026-12-25', source: { url: 'https://x.vn' }, models: tay.models }), []);
  for (const [slug, m] of Object.entries(tay.models)) {
    assert.ok(oto.bySlug(slug), slug);
    assert.ok(m.source?.name, slug);
  }
  for (const slug of Object.keys(SPEC_PAGES)) assert.ok(oto.bySlug(slug), slug);
});

test('thông số V-Car: bản Maybach chỉ gán cho mẫu Maybach; đời cũ chỉ lấy bản trùng tên bản đang bán', async () => {
  const { assign, sameVersion } = await import('../scripts/cap-nhat-thong-so-o-to.js');
  const page = { versions: ['S 450 4MATIC', 'S 580 e 4MATIC', 'Mercedes-Maybach S 480', 'Mercedes-Maybach S 580 e'].map((name) => ({ name, groups: [] })) };
  const s = { slug: 'mercedes-benz-s-class', name: 'S-Class', versions: [{ name: 'S 450 4MATIC' }, { name: 'S 580 e 4MATIC' }] };
  const mb = { slug: 'mercedes-benz-maybach-s-class', name: 'Maybach S-Class', versions: [{ name: 'Maybach S 480' }, { name: 'Maybach S 580 e 4MATIC' }] };
  const out = assign(page, [s, mb]);
  assert.deepEqual(out[s.slug].map((v) => v.name), ['S 450 4MATIC', 'S 580 e 4MATIC']);
  assert.deepEqual(out[mb.slug].map((v) => v.name), ['Mercedes-Maybach S 480', 'Mercedes-Maybach S 580 e']);
  const cx5 = { name: 'CX-5', versions: [{ name: '2.0L Deluxe' }, { name: '2.0L Deluxe (thêm tùy chọn)' }, { name: '2.0L Premium Sport' }] };
  assert.ok(sameVersion('2.0 Deluxe Tùy chọn', cx5));
  assert.ok(!sameVersion('2.5 Signature Sport', cx5));
  assert.ok(sameVersion('VF 8 Eco (pin CATL)', { name: 'VF 8', versions: [{ name: 'Eco' }, { name: 'Plus' }] }));
});

test('ô công suất tóm tắt: giữ kW khi nguồn ghi kW, bỏ dòng công suất sạc', () => {
  const kw = view.specView(oto.bySlug('suzuki-eeco')).facts.find((f) => f.label === 'Công suất');
  assert.equal(kw.value, '59,4 kW');
  assert.equal(view.specView(oto.bySlug('volvo-ec40')).facts.find((f) => f.label === 'Công suất').value, '408 mã lực');
});

// ---------- Thông số khớp với bản đang bán, công cụ trả góp, chi phí, so sánh ----------
import { carLoan, byYear } from '../app/models/tragop-oto.model.js';
import { carCost } from '../app/models/chiphi-oto.model.js';
import { summary } from '../app/models/oto-sosanh.model.js';
import * as loc from '../app/models/oto-loc.model.js';
import power from '../data/dien.json' with { type: 'json' };

test('cột thông số dùng tên bản đang bán, bản chưa có thông số ghi ở missing', () => {
  let n = 0;
  for (const m of oto.all().filter((x) => x.versions)) {
    const s = ts.sold(m);
    if (!s) continue;
    n++;
    const names = m.versions.map((v) => v.name);
    for (const { name: col } of s.versions) for (const x of col.split(' / ')) assert.ok(names.includes(x) || names.includes(col), `${m.slug}: ${col}`);
    for (const x of s.missing) assert.ok(names.includes(x), `${m.slug}: ${x}`);
  }
  assert.ok(n > 140, `chỉ khớp ${n} mẫu`);
});

test('mọi mẫu có kiểu dáng và nhiên liệu để lọc', () => {
  for (const m of oto.all()) {
    assert.ok(loc.KIEU[loc.bodyOf(m)], `${m.slug}: thiếu kiểu dáng`);
    assert.ok(loc.fuelsOf(m).length, `${m.slug}: thiếu nhiên liệu`);
  }
});

test('trả góp ô tô: gốc đều giảm dần, trả đều bằng nhau, hết nợ ở tháng cuối', () => {
  const o = { price: 1000e6, down: 0.2, months: 60, rate1: 0.08, months1: 12, rate2: 0.12 };
  const a = carLoan({ ...o, kind: 'goc-deu' });
  assert.equal(a.loan, 800e6);
  assert.equal(a.downPay, 200e6);
  // Tháng đầu: gốc 800/60 triệu + lãi 800 triệu × 8%/12
  assert.ok(Math.abs(a.first - (800e6 / 60 + (800e6 * 0.08) / 12)) < 2);
  // Tháng 13: còn 640 triệu, lãi 12%/năm
  assert.ok(Math.abs(a.afterPromo - (800e6 / 60 + (640e6 * 0.12) / 12)) < 100);
  const b = carLoan({ ...o, rate2: 0.08, kind: 'tra-deu' });
  const r = 0.08 / 12, annuity = (800e6 * r) / (1 - (1 + r) ** -60);
  assert.ok(Math.abs(b.first - annuity) < 2);
  for (const x of [a, b]) {
    assert.equal(x.rows.length, 60);
    assert.equal(x.rows.at(-1).balance, 0);
    assert.equal(x.rows.reduce((s, y) => s + y.principal, 0), 800e6);
    const years = byYear(x.rows);
    assert.equal(years.length, 5);
    assert.equal(years.reduce((s, y) => s + y.interest, 0), x.interest);
  }
});

test('chi phí nuôi ô tô: xăng theo km, ô chưa nhập không cộng, xe điện tính tiền sạc', () => {
  const v = { km: 1000, use: 6, fuel: 20000, home: 200, parking: 1.5e6, toll: null, wash: null, service: 12e6, hull: null };
  const r = carCost(v, { dien: false, cho: 'duoi6' }, fees, power);
  const cost = (k) => r.items.find((i) => i.key === k).cost;
  assert.equal(cost('fuel'), 1.2e6);
  assert.equal(cost('road'), 130000);
  assert.equal(cost('service'), 1e6);
  assert.equal(cost('toll'), null);
  assert.equal(r.month, 1.2e6 + 130000 + cost('tnds') + 1.5e6 + 1e6);
  assert.equal(r.year, r.month * 12);
  const e = carCost({ ...v, use: 15 }, { dien: true, cho: 'duoi6' }, fees, power);
  assert.ok(e.items[0].key === 'charge' && e.items[0].cost > 0);
});

test('câu so sánh: chỉ nói điều có số ở cả hai xe', () => {
  const x = { name: 'A', num: { min: 500e6, lb: null, l100: 5.5, hp: 100, seats: 5, coSo: null } };
  const y = { name: 'B', num: { min: 600e6, lb: 700e6, l100: 6, hp: 120, seats: 5, coSo: 2600 } };
  const s = summary(x, y);
  assert.equal(s.length, 3);
  assert.match(s[0], /^A rẻ hơn 100 triệu/);
  assert.match(s[2], /^B mạnh hơn: 120 so với 100/);
});

test('trang cặp so sánh: hai xe khác nhau, có trong danh sách, không lặp cặp', () => {
  const seen = new Set();
  for (const p of tools.pairList()) {
    assert.notEqual(p[0], p[1]);
    for (const s of p) assert.ok(oto.bySlug(s), s);
    const key = [...p].sort().join('|');
    assert.ok(!seen.has(key), key);
    seen.add(key);
  }
});

test('nhóm xe theo nhu cầu: nhóm nào cũng có xe; nhóm nhiên liệu chỉ tính giá các bản đúng loại', () => {
  for (const g of loc.NHOM) assert.ok(loc.inNhom(g, oto.all()).length >= 5, g.slug);
  const hybrid = loc.inNhom(loc.NHOM.find((g) => g.slug === 'hybrid'), oto.all());
  const yaris = hybrid.find((m) => m.slug === 'toyota-yaris-cross');
  assert.ok(yaris.min > oto.bySlug('toyota-yaris-cross').min, 'giá từ bản hybrid, không phải bản xăng');
  for (const m of hybrid) if (m.versions) assert.deepEqual(loc.fuelsOf(m), ['hybrid'], m.slug);
  const bands = loc.NHOM.filter((g) => /trieu|ty$/.test(g.slug));
  assert.equal(bands.reduce((n, g) => n + loc.inNhom(g, oto.all()).length, 0), oto.all().length);
});

test('trang xe dẫn tới trang so sánh có xe đó', () => {
  const [a, b] = tools.pairList()[0];
  assert.ok(ctrl.detail(a).data.pairs.some((p) => p.href === tools.pairPath([a, b]) && p.label.includes(oto.bySlug(b).fullName)));
});
