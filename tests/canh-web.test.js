import { test } from 'node:test';
import assert from 'node:assert/strict';
import { probe, report, CHECKS } from '../scripts/canh-web.mjs';
import { headerRules, pickPages } from '../scripts/kiem-trinh-duyet.mjs';

test('canh web: trang đúng thì ok, mã lỗi hoặc thiếu nội dung thì báo', async () => {
  const pages = { '/': '<title>x</title>', '/chi-phi-nuoi-xe': 'chi-phi', '/thi-bang-lai-xe-may/thi-thu': 'gx-start', '/api/nhac-gio': '{"coToken":true}' };
  const ok = await probe('https://vi-du.vn', async (u) => new Response(pages[new URL(u).pathname]));
  assert.ok(ok.every((r) => r.ok));
  const bad = await probe('https://vi-du.vn', async (u) => (new URL(u).pathname === '/' ? new Response('lỗi', { status: 502 }) : new Response('trang trắng')));
  assert.equal(bad.filter((r) => !r.ok).length, CHECKS.length);
  assert.match(report(bad), /❌ `\/` mã 502/);
  assert.match(report(bad), /thiếu "gx-start"/);
});

test('kiểm tra trình duyệt: đọc _headers, chọn trang mẫu từ sitemap', () => {
  const r = headerRules('/*\n  X-A: 1\n# chú thích\n/js/*\n  Cache-Control: immutable\n');
  assert.deepEqual(r, [{ pattern: '/*', headers: { 'x-a': '1' } }, { pattern: '/js/*', headers: { 'cache-control': 'immutable' } }]);
  const sm = ['/', '/chi-phi-nuoi-xe', ...Array.from({ length: 30 }, (_, i) => `/blog/b${i}`), ...Array.from({ length: 50 }, (_, i) => `/thi-bang-lai-xe-may/cau-${i}`), '/xe/vision'].map((p) => `<loc>https://camnangxeviet.com${p}</loc>`).join('');
  const p = pickPages(sm);
  assert.ok(p.includes('/') && p.includes('/chi-phi-nuoi-xe') && p.includes('/xe/vision') && p.includes('/khong-co-trang-nay'));
  assert.ok(p.filter((x) => x.startsWith('/blog/')).length <= 12);
  assert.ok(p.filter((x) => /cau-/.test(x)).length <= 4);
});
