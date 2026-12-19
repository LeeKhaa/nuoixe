// Bài admin tự viết ở trang quản trị (tu_viet: true): đăng thẳng, không qua bộ luật bài AI
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPost, validate } from '../app/models/blog.rules.js';
import { compose, editable } from '../worker/admin.js';

const ctx = { paths: new Set(['/']), carSlugs: new Set() };
const bad = { title: 'Ngắn', description: 'mô tả ngắn', html: '<p>Không có mục nào, link <a href="/khong-co">hỏng</a></p>', body: 'Đoạn trước mục.\n' };

test('tự viết: không chạy bộ luật bài AI; bài AI vẫn bị chặn', () => {
  assert.ok(checkPost(bad, ctx).length > 0);
  assert.deepEqual(checkPost({ ...bad, tu_viet: true }, ctx), []);
});

test('tự viết: mô tả ngắn vẫn dựng được, nhưng vẫn cần tiêu đề', () => {
  const front = { title: 'Bài thử', description: 'ngắn', date: '2026-12-19', category: 'chi-phi' };
  assert.ok(validate(front).length > 0);
  assert.deepEqual(validate({ ...front, tu_viet: true }), []);
  assert.ok(validate({ ...front, title: '', tu_viet: true }).length > 0);
});

test('tự viết: bài mới tạo ở trang quản trị có cờ tu_viet, sửa bài AI cũ thì không thêm', () => {
  const raw = compose(null, { title: 'Bài thử', body: 'Nội dung' }, 'publish', '2026-12-19T08:00');
  assert.match(raw, /^tu_viet: true$/m);
  assert.equal(editable(raw).tu_viet, true);
  const ai = '---\ntitle: Bài AI viết nháp để thử\ndate: 2026-12-10\ncategory: chi-phi\ndraft: true\n---\n## Mục\n\nChữ.\n';
  const out = compose(ai, { ...editable(ai), title: 'Bài AI đã sửa' }, 'publish', '2026-12-19T08:00');
  assert.doesNotMatch(out, /tu_viet/);
  assert.equal(editable(out).tu_viet, false);
});
