// Bản React (web/): đúng kiểu TypeScript. Dựng và nội dung từng trang kiểm ở tests/build.test.js (dist đã gộp React).
import { test } from 'node:test';
import { execSync } from 'node:child_process';

test('bản React: kiểm kiểu TypeScript', { timeout: 180000 }, () => {
  execSync('npm run -s web:typecheck', { stdio: 'pipe' });
});
