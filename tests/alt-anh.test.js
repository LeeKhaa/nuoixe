import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAlt, ALT_MAX } from '../app/models/blog.rules.js';

test('alt ảnh: mô tả ngắn thì đạt', () => {
  assert.equal(checkAlt('Dòng xe máy chờ qua giao lộ ở Hà Nội buổi tối'), null);
});

test('alt ảnh: không chứa nguồn, link, giấy phép', () => {
  for (const a of ['Xe máy ở Hà Nội (ảnh: Wikimedia Commons)', 'Xe Vision https://commons.wikimedia.org/x', 'Xe Lead, CC BY-SA 4.0', 'Nguồn: Honda Việt Nam']) {
    assert.match(checkAlt(a), /nguồn/);
  }
});

test(`alt ảnh: dài quá ${ALT_MAX} ký tự hoặc trống thì báo`, () => {
  assert.match(checkAlt('x'.repeat(ALT_MAX + 1)), /dài/);
  assert.match(checkAlt(''), /thiếu alt/);
});
