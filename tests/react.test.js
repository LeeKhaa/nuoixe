// Bản React (web/) đang chuyển dần: dựng được, đúng kiểu TypeScript, và mọi trang đã chuyển giống bản cũ (dist)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';

test('bản React: kiểm kiểu, dựng, so từng trang với bản cũ', { timeout: 180000 }, async () => {
  if (!fs.existsSync('dist/index.html')) execSync('node scripts/build.js', { stdio: 'ignore' });
  execSync('npm run -s web:typecheck', { stdio: 'pipe' });
  execSync('npm run -s web:build', { stdio: 'pipe' });
  const { prerenderPaths: list, REACT_ONLY } = await import('../web/prerender.ts');
  const prerenderPaths = list().filter((p) => !REACT_ONLY.includes(p));
  const { diff } = await import('../scripts/so-sanh-react.js');
  assert.deepEqual(prerenderPaths.flatMap(diff), []);
});
