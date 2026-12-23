// Bảng theo dõi việc tự động (#/viec, worker/admin-actions.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tailLog, runInfo } from '../worker/admin-actions.js';

test('nhật ký: bỏ dấu giờ và mã màu, chỉ giữ phần cuối', () => {
  const t = '2026-12-23T09:00:00.1234567Z ##[group]Run x\n2026-12-23T09:00:01.1Z \x1b[36;1mnode a.js\x1b[0m\n2026-12-23T09:00:02.1Z Lỗi: hỏng\n\n';
  assert.deepEqual(tailLog(t), { lines: ['##[group]Run x', 'node a.js', 'Lỗi: hỏng'], cut: 0 });
  assert.deepEqual(tailLog('a\nb\nc', 2), { lines: ['b', 'c'], cut: 1 });
});

test('lần chạy: thời gian chạy chỉ tính khi xong', () => {
  const r = { id: 1, status: 'completed', conclusion: 'success', run_started_at: '2026-12-23T09:00:00Z', updated_at: '2026-12-23T09:01:30Z', path: '.github/workflows/ci.yml', head_sha: 'abcdef123' };
  assert.equal(runInfo(r).secs, 90);
  assert.equal(runInfo(r).workflow, 'ci.yml');
  assert.equal(runInfo({ ...r, status: 'in_progress' }).secs, null);
});
