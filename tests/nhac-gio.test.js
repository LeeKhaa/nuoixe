import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dueJobs, nhacGio, trangThai, JOBS } from '../worker/nhac-gio.js';

test('nhắc giờ: giờ hẹn khớp cron trong .github/workflows', () => {
  for (const j of JOBS) {
    const yml = fs.readFileSync(new URL(`../.github/workflows/${j.file}`, import.meta.url), 'utf8');
    const [h, m] = j.at.split(':').map(Number);
    if (j.only) { assert.doesNotMatch(yml, /schedule:/, j.file); assert.match(yml, /workflow_dispatch:/); continue; }
    assert.match(yml, new RegExp(`cron: '${m} ${h} \\* \\* ${j.days ? j.days.join(',') : '\\*'}'`), j.file);
    assert.match(yml, /workflow_dispatch:/);
  }
});

test('nhắc giờ: lần 01:50 xét việc hẹn giờ 00; thứ Hai 02:50 có viết nháp và giá xe, thứ Ba không có', () => {
  assert.deepEqual(dueJobs(new Date('2026-12-07T01:50:00Z')).map((j) => j.since), ['2026-12-07T00:23:00Z']);
  assert.deepEqual(dueJobs(new Date('2026-12-07T02:50:00Z')).map((j) => j.file), ['viet-nhap.yml', 'cap-nhat-xe.yml']);
  assert.deepEqual(dueJobs(new Date('2026-12-08T02:50:00Z')), []);
  assert.deepEqual(dueJobs(new Date('2026-12-07T05:50:00Z')), []);
});

test('nhắc giờ: đã chạy thì thôi, chưa chạy thì bấm chạy; không token thì bỏ qua', async () => {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    calls.push([init.method || 'GET', url]);
    if (url.includes('/runs?')) return new Response(JSON.stringify({ total_count: url.includes('viet-nhap') ? 1 : 0 }), { status: 200 });
    return new Response(null, { status: 204 });
  };
  try {
    const out = await nhacGio(new Date('2026-12-07T02:50:00Z'), { GH_TOKEN: 'x' });
    assert.deepEqual(out.map((o) => o.result), ['đã chạy', 'đã bấm chạy']);
    assert.ok(calls.some(([m, u]) => m === 'POST' && u.endsWith('/actions/workflows/cap-nhat-xe.yml/dispatches')));
    assert.ok(calls[0][1].includes(encodeURIComponent('>=2026-12-07T01:07:00Z')));
    calls.length = 0;
    assert.deepEqual(await nhacGio(new Date('2026-12-07T02:50:00Z'), {}), []);
    assert.equal(calls.length, 0);
  } finally { globalThis.fetch = real; }
});

test('nhắc giờ: ghi lần chạy gần nhất vào KV, /api/nhac-gio chỉ báo có/không token', async () => {
  const store = new Map();
  const CHAT_KV = { put: async (k, v) => store.set(k, v), get: async (k) => JSON.parse(store.get(k) ?? 'null') };
  await nhacGio(new Date('2026-12-07T05:50:00Z'), { CHAT_KV });
  const body = await (await trangThai({ CHAT_KV, GH_TOKEN: 'bi-mat' })).json();
  assert.equal(body.coToken, true);
  assert.equal(body.lanChayGanNhat.at, '2026-12-07T05:50:00.000Z');
  assert.equal(body.lanChayGanNhat.coToken, false);
  assert.ok(!JSON.stringify(body).includes('bi-mat'));
});
