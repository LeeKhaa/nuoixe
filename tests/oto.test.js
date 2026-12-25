// Ô tô: kiểm dữ liệu data/o-to.json (nguồn, giá, slug) và trang /o-to dựng ra
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import raw from '../data/o-to.json' with { type: 'json' };
import * as oto from '../app/models/oto.model.js';
import * as ctrl from '../app/controllers/oto.controller.js';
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
  assert.match(ctrl.detail(m.slug).data.priceFrom, /thấp nhất trong các đại lý .* đã tra/);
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
  for (const page of [ctrl.list(), ...oto.all().map((m) => ctrl.detail(m.slug))]) {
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
