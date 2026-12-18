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

test('nhắc giờ: quá giờ hẹn 5 phút là đến hạn, quá 6 tiếng thì thôi; việc thứ Hai chỉ xét thứ Hai', () => {
  const files = (iso) => dueJobs(new Date(iso)).map((j) => `${j.file} ${j.at}`);
  assert.deepEqual(files('2026-12-08T00:25:00Z'), []); // mới quá 2 phút
  assert.deepEqual(files('2026-12-08T00:30:00Z'), ['cap-nhat-xang.yml 00:23']);
  assert.equal(dueJobs(new Date('2026-12-08T00:30:00Z'))[0].since, '2026-12-08T00:23:00Z');
  assert.deepEqual(files('2026-12-07T01:50:00Z'), ['cap-nhat-xang.yml 00:23', 'cap-nhat-xe.yml 01:41']); // thứ Hai
  assert.deepEqual(files('2026-12-08T01:50:00Z'), ['cap-nhat-xang.yml 00:23']); // thứ Ba: không viết nháp, không giá xe
  assert.deepEqual(files('2026-12-08T06:30:00Z'), ['cap-nhat-moc.yml 02:13']); // xăng 00:23 đã quá 6 tiếng
  assert.deepEqual(files('2026-12-08T02:00:00Z').length, 1);
  assert.deepEqual(files('2026-12-08T23:00:00Z'), ['doi-ngay.yml 17:07']);
  assert.deepEqual(files('2026-12-08T23:10:00Z'), []); // quá 6 tiếng
  assert.deepEqual(files('2026-12-09T03:00:00Z'), ['cap-nhat-xang.yml 00:23', 'cap-nhat-moc.yml 02:13']);
});

test('nhắc giờ: đã chạy thì thôi, chưa chạy thì bấm chạy; không token thì bỏ qua', async () => {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    calls.push([init.method || 'GET', url]);
    if (url.includes('/runs?')) return new Response(JSON.stringify({ total_count: url.includes('cap-nhat-xang') ? 1 : 0 }), { status: 200 });
    return new Response(null, { status: 204 });
  };
  try {
    const out = await nhacGio(new Date('2026-12-07T02:00:00Z'), { GH_TOKEN: 'x' });
    assert.deepEqual(out.map((o) => `${o.file} ${o.result}`), ['cap-nhat-xang.yml đã chạy', 'cap-nhat-xe.yml đã bấm chạy']);
    assert.ok(calls.some(([m, u]) => m === 'POST' && u.endsWith('/actions/workflows/cap-nhat-xe.yml/dispatches')));
    assert.ok(calls.some(([, u]) => u.includes(encodeURIComponent('>=2026-12-07T01:31:00Z'))));
    calls.length = 0;
    assert.deepEqual(await nhacGio(new Date('2026-12-07T02:00:00Z'), {}), []);
    assert.equal(calls.length, 0);
  } finally { globalThis.fetch = real; }
});

test('nhắc giờ: ghi lần chạy gần nhất vào KV, /api/nhac-gio chỉ báo có/không token', async () => {
  const store = new Map();
  const CHAT_KV = { put: async (k, v) => store.set(k, v), get: async (k) => JSON.parse(store.get(k) ?? 'null') };
  await nhacGio(new Date('2026-12-07T06:00:00Z'), { CHAT_KV });
  const body = await (await trangThai({ CHAT_KV, GH_TOKEN: 'bi-mat' })).json();
  assert.equal(body.coToken, true);
  assert.equal(body.lanChayGanNhat.at, '2026-12-07T06:00:00.000Z');
  assert.equal(body.lanChayGanNhat.coToken, false);
  assert.ok(!JSON.stringify(body).includes('bi-mat'));
});

test('nhắc giờ: việc đã xong trong ngày thì lần sau không hỏi GitHub nữa', async () => {
  const store = new Map();
  const CHAT_KV = { put: async (k, v) => store.set(k, v), get: async (k) => store.get(k) ?? null };
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    calls.push(url);
    if (url.includes('/runs?')) return new Response(JSON.stringify({ total_count: 0 }), { status: 200 });
    return new Response(null, { status: 204 });
  };
  try {
    const env = { GH_TOKEN: 'x', CHAT_KV };
    assert.deepEqual((await nhacGio(new Date('2026-12-08T00:30:00Z'), env)).map((o) => o.result), ['đã bấm chạy']);
    calls.length = 0;
    assert.deepEqual(await nhacGio(new Date('2026-12-08T00:35:00Z'), env), []);
    assert.equal(calls.length, 0);
  } finally { globalThis.fetch = real; }
});
