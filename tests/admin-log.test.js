// Nhật ký thay đổi, dò link, rà bài cũ (worker/admin-log.js, auditText trong blog.rules.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sourceOf } from '../worker/admin-log.js';
import { sign } from '../worker/admin-core.js';
import { auditText } from '../app/models/blog.rules.js';

const c = (name, message) => ({ commit: { author: { name }, message } });

test('nhật ký: đoán nguồn thay đổi theo tác giả và chữ trong commit', () => {
  assert.equal(sourceOf(c('Lê Kha', 'Sửa bài: X\n\nLưu từ trang quản trị.')), 'admin');
  assert.equal(sourceOf(c('Lê Kha', sign({ VIA_BOT: '1' }, 'Đăng bài: X\n\nLưu từ trang quản trị.'))), 'bot');
  assert.equal(sourceOf(c('Lê Kha', 'Dựng lại web (lệnh từ bot Zalo)')), 'bot');
  assert.equal(sourceOf(c('github-actions[bot]', 'blog: X\n\nAI viết theo lệnh từ bot Zalo, đạt kiểm tra, đăng luôn.')), 'ai');
  assert.equal(sourceOf(c('github-actions[bot]', 'Cập nhật giá xăng: 19.000')), 'auto');
  assert.equal(sourceOf(c('dependabot[bot]', 'Bump marked')), 'deps');
  assert.equal(sourceOf(c('Claude', 'Sửa giao diện\n\nClaude-Session: https://x')), 'claude');
  assert.equal(sourceOf(c('Lê Kha', 'Link nội bộ (#100)')), 'owner');
});

test('sign: chỉ ghi "Qua bot Zalo" khi lệnh đến từ bot', () => {
  assert.equal(sign({}, 'A'), 'A');
  assert.equal(sign({ VIA_BOT: '1' }, 'A'), 'A\n\nQua bot Zalo.');
});

test('auditText: link trong / ngoài web, số tiền gõ tay (bỏ qua ô {{khóa}} và ảnh)', () => {
  const r = auditText('Xem [công cụ](/chi-phi-nuoi-xe) và [Petrolimex](https://www.petrolimex.com.vn "giá").\n![ảnh](anh-2)\nĐổ 50.000 đồng, xe 32 triệu, giá {{xang.gia}} đ, năm 2026.');
  assert.deepEqual(r.links, { in: ['/chi-phi-nuoi-xe'], out: ['https://www.petrolimex.com.vn'] });
  assert.equal(r.fixed.n, 2);
  assert.deepEqual(r.fixed.sample, ['50.000 đồng', '32 triệu']);
});
