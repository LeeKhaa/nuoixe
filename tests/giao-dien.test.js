// Giao diện "như người viết": dải giá xăng đầu trang, logo biển số, nguồn số liệu trong bài, ô nhắc viết bài
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { humanChecks } from '../app/models/blog.rules.js';
import { compose, editable } from '../worker/admin.js';

test('trải nghiệm của mình: lưu ở phần đầu bài, để trống thì bỏ khóa', () => {
  const raw = compose(null, { title: 'Thử', body: 'Nội dung', trai_nghiem: '  Mình đi Vision 2 năm.  ' }, 'draft', '2026-12-15T08:00');
  assert.match(raw, /trai_nghiem: Mình đi Vision 2 năm\./);
  assert.equal(editable(raw).trai_nghiem, 'Mình đi Vision 2 năm.');
  const raw2 = compose(raw, { ...editable(raw), trai_nghiem: '' }, 'draft', '2026-12-15T08:00');
  assert.doesNotMatch(raw2, /trai_nghiem/);
});

test('ô nhắc viết bài: nhận ra tiêu đề theo khuôn, số năm, kết bài lặp', () => {
  const bad = humanChecks({ title: 'Dung tích bình xăng: bảng các mẫu, tiền đổ đầy 2026', body: '## Nên làm gì tiếp?\nx', faq: [{ q: 'a', a: 'b' }], anh: [] });
  assert.deepEqual(bad.map((x) => x.ok), [false, false, false, false, false]);
  const good = humanChecks({ title: 'Bình xăng Vision chứa bao nhiêu lít?', body: 'Mình đổ xăng mỗi tuần.', trai_nghiem: '', faq: [], anh: [{ from: 'tai-len' }] });
  assert.deepEqual(good.map((x) => x.ok), [true, true, true, true, true]);
});
