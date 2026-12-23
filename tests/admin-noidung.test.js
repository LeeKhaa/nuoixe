// Trang quản trị, màn Nội dung: thêm/sửa xe, trang trụ cột, mốc quy định, dòng mức phạt (worker/admin-noidung.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { hubNumbers } from '../app/controllers/cum.controller.js';
import { mergeXe, editHub, readHub, editMoc, editPhat, writeItems, HUBS, PHAT } from '../worker/admin-noidung.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const today = '2026-12-23';

test('mức phạt: viết lại khối items giữ nguyên tệp, thêm cuối nhóm, xoá, bắt lỗi', () => {
  const raw = read(PHAT['xe-may']);
  assert.equal(writeItems(raw, JSON.parse(raw).items), raw);
  const d = JSON.parse(raw);
  const r = editPhat(raw, { op: 'add', url: 'https://vbpl.vn/x', item: { group: 'toc-do', name: 'Lỗi thử nghiệm tốc độ mới', min: '100000', max: '200000', ref: 'khoản 1 Điều 7' } }, today);
  const items = JSON.parse(r.raw).items;
  const i = items.findIndex((x) => x.name === 'Lỗi thử nghiệm tốc độ mới');
  assert.equal(items[i - 1].group, 'toc-do');
  assert.notEqual(items[i + 1]?.group, 'toc-do');
  assert.equal(items.length, d.items.length + 1);
  assert.equal(JSON.parse(editPhat(raw, { op: 'remove', i: 0, url: 'https://a.vn' }, today).raw).items.length, d.items.length - 1);
  assert.ok(editPhat(raw, { op: 'add', url: 'http://a.vn', item: {} }, today).errors);
  assert.ok(editPhat(raw, { op: 'add', url: 'https://a.vn', item: { group: 'toc-do', name: 'Lỗi gì đó dài', min: 5, max: 1, ref: 'x' } }, today).errors);
  const up = JSON.parse(editPhat(raw, { op: 'update', i: 2, url: 'https://a.vn', item: { ...d.items[2], name: 'Tên mới của lỗi số ba' } }, today).raw).items[2];
  assert.equal(up.name, 'Tên mới của lỗi số ba');
  assert.equal(up.points, d.items[2].points);
});

test('xe: sửa giữ thông số cũ, thêm xe mới cần đủ số, bắt trùng mã', () => {
  const data = JSON.parse(read('data/xe.json'));
  const m = data.models[0];
  const input = { slug: m.slug, brand: m.brand, name: m.name, type: m.type, status: m.status, cc: m.cc, l100: m.fuel.l100, method: m.fuel.method, tank: m.tank, versions: m.versions, url: m.sources[0].url };
  const r = mergeXe(data, { ...input, tank: 4 }, today);
  const x = r.data.models[0];
  assert.equal(x.tank, 4);
  assert.deepEqual(x.specs, m.specs);
  assert.match(mergeXe(data, { ...input, isNew: true }, today).errors[0], /Đã có/);
  const n = mergeXe(data, { isNew: true, slug: 'xe-thu', brand: 'Honda', name: 'Xe Thử', type: 'tay-ga', status: 'dang-ban', l100: 2, method: 'cu', tank: 5, min: 30000000, url: 'https://honda.com.vn/a' }, today);
  assert.equal(n.data.models.at(-1).price.max, 30000000);
  assert.ok(mergeXe(data, { isNew: true, slug: 'xe-thu', brand: 'Honda', name: 'Xe Thử', type: 'tay-ga', status: 'dang-ban', url: 'https://honda.com.vn/a' }, today).errors.length);
});

test('trang trụ cột: đọc rồi ghi lại không đổi nội dung, bắt ô số sai và mô tả', () => {
  const meta = { hubNumbers: hubNumbers() };
  for (const id of HUBS) {
    const raw = read(`content/cum/${id}.md`);
    const h = readHub(raw);
    const r = editHub(raw, h, meta.hubNumbers);
    assert.ok(r.raw, `${id}: ${r.errors}`);
    assert.deepEqual(readHub(r.raw), h);
  }
  const raw = read('content/cum/nuoi-xe-may.md');
  const h = readHub(raw);
  assert.match(editHub(raw, { ...h, body: `${h.body} {{khong.co}}` }, meta.hubNumbers).errors[0], /khong\.co/);
  assert.match(editHub(raw, { ...h, description: 'ngắn' }, meta.hubNumbers).errors[0], /Mô tả/);
});

test('mốc quy định: thêm (người duyệt), sửa bỏ dấu tự đăng, xoá', () => {
  const data = JSON.parse(read('data/moc-quy-dinh.json'));
  const item = { date: '2027-01-01', title: 'Mốc thử', desc: 'Mô tả mốc thử.', sources: [{ name: 'Chính phủ', url: 'https://chinhphu.vn/a' }] };
  const a = editMoc(data, { op: 'add', item }, today);
  assert.equal(a.data.items.find((x) => x.title === 'Mốc thử').reviewed, today);
  assert.ok(editMoc(data, { op: 'add', item: { ...item, sources: [] } }, today).errors);
  assert.equal(editMoc(data, { op: 'remove', i: 0 }, today).data.items.length, data.items.length - 1);
});
