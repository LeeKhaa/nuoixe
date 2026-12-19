import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLenh, parseHen, findPost, lenh, baoTin } from '../worker/zalo-lenh.js';

const kv = () => { const m = new Map(); return { m, get: async (k, t) => (m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }; };

test('tách lệnh bot Zalo', () => {
  assert.deepEqual(parseLenh('Giá xăng'), { cmd: 'xang', arg: '' });
  assert.equal(parseLenh('cập nhật giá xăng').cmd, 'cao-xang');
  assert.deepEqual(parseLenh('thêm việc: viết bài thay nhớt'), { cmd: 'them-viec', arg: 'viết bài thay nhớt' });
  assert.deepEqual(parseLenh('Đăng thay lốp xe máy'), { cmd: 'dang', arg: 'thay lốp xe máy' });
  assert.equal(parseLenh('ẩn bai-cu').cmd, 'an');
  assert.equal(parseLenh('có').cmd, 'co');
  assert.equal(parseLenh('đăng'), null);
  assert.equal(parseLenh('viết bài key: a'), null);
  assert.equal(parseLenh('anh ơi'), null);
});

test('hẹn giờ: giờ đã qua thì sang ngày mai (giờ VN)', () => {
  const now = new Date('2026-12-19T10:00:00Z'); // 17:00 VN
  assert.deepEqual(parseHen('thay lốp 20:00', now), { name: 'thay lốp', at: '2026-12-19T20:00' });
  assert.deepEqual(parseHen('thay lốp lúc 8h30', now), { name: 'thay lốp', at: '2026-12-20T08:30' });
  assert.equal(parseHen('thay lốp', now), null);
  assert.equal(parseHen('thay lốp 25:00', now), null);
});

test('tìm bài theo tên gõ tay', () => {
  const posts = [{ slug: 'thay-lop-xe-may', title: 'Thay lốp xe máy bao nhiêu tiền' }, { slug: 'thay-nhot-xe-may', title: 'Thay nhớt' }];
  assert.equal(findPost(posts, 'thay-lop-xe-may')[0].slug, 'thay-lop-xe-may');
  assert.equal(findPost(posts, 'lốp xe').length, 1);
  assert.equal(findPost(posts, 'xe máy').length, 2);
  assert.equal(findPost(posts, 'bảo hiểm').length, 0);
});

test('lệnh đổi web phải trả lời "có"; huỷ thì bỏ', async () => {
  const env = { CHAT_KV: kv(), GH_TOKEN: 'x' };
  const r = await lenh(env, 1, 'dựng lại web');
  assert.match(r, /Trả lời: có/);
  assert.ok(env.CHAT_KV.m.has('zalo:cho'));
  assert.equal(await lenh(env, 1, 'không'), 'Đã huỷ.');
  assert.match(await lenh(env, 1, 'có'), /Không có lệnh nào/);
  assert.match(await lenh({ CHAT_KV: kv() }, 1, 'đăng abc'), /GH_TOKEN/);
  assert.match(await lenh(env, 1, 'giá xăng'), /đ/);
  assert.equal(await lenh(env, 1, 'chào bot'), null);
});

test('tin tự báo: lần đầu chỉ ghi nhớ, bài hẹn giờ báo 1 lần', async () => {
  const env = { CHAT_KV: kv() };
  const now = new Date('2026-12-19T03:00:00Z');
  assert.deepEqual(await baoTin(now, env), []);
  env.CHAT_KV.m.set('zalo:xang', '10000|2026-01-01T15:00');
  const t = await baoTin(now, env, [{ slug: 'a', result: 'đã đăng' }, { slug: 'b', result: 'bài chưa đạt' }]);
  assert.equal(t.length, 3);
  assert.match(t[0], /Giá xăng đổi: 10\.000 đ/);
  assert.deepEqual(await baoTin(now, env, [{ slug: 'b', result: 'bài chưa đạt' }]), []);
});

test('báo bài mới lên web (đọc rss.xml), lần đầu chỉ ghi nhớ', async () => {
  let xml = '<rss><item><title>Bài A &amp; B</title><link>https://camnangxeviet.com/blog/a</link><pubDate>Sat, 19 Dec 2026 05:29:00 GMT</pubDate></item></rss>';
  const env = { CHAT_KV: kv(), ASSETS: { fetch: async () => new Response(xml) } };
  env.CHAT_KV.m.set('zalo:xang', 'x'); env.CHAT_KV.m.set('zalo:moc', '[]');
  const now = new Date('2026-12-19T03:00:00Z');
  await baoTin(now, env);
  xml = xml.replace('<rss>', '<rss><item><title>Bài C</title><link>https://camnangxeviet.com/blog/c</link><pubDate>Sat, 19 Dec 2026 01:00:00 GMT</pubDate></item>');
  const t = (await baoTin(now, env)).filter((x) => x.startsWith('Bài mới'));
  assert.deepEqual(t, ['Bài mới đã đăng: Bài C\nhttps://camnangxeviet.com/blog/c\nĐăng lúc: 2026-12-19 08:00']);
  assert.equal((await baoTin(now, env)).filter((x) => x.startsWith('Bài mới')).length, 0);
});

test('nhắc GH_TOKEN sắp hết hạn (dưới 3 ngày), mỗi ngày 1 lần; ít gọi GitHub', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => {
    calls.push(String(u));
    const h = { 'github-authentication-token-expiration': '2026-12-21 00:00:00 UTC' };
    if (String(u).includes('/git/ref/heads/main')) return Response.json({ object: { sha: 'abc' } }, { headers: h });
    if (String(u).includes('/commits?')) return Response.json([{ sha: 'abc', commit: { message: 'm' } }], { headers: h });
    return Response.json({ check_runs: [] }, { headers: h });
  };
  try {
    const env = { CHAT_KV: kv(), GH_TOKEN: 'x' };
    const now = new Date('2026-12-19T03:07:00Z'); // 10:07 VN: không phải giờ xem xăng, không phải phút xem canh web
    await baoTin(new Date('2026-11-01T03:07:00Z'), { CHAT_KV: env.CHAT_KV }); // ghi nhớ mốc trước
    const t = await baoTin(now, env);
    assert.equal(t.length, 1, t.join('|'));
    assert.match(t[0], /GH_TOKEN hết hạn lúc 2026-12-21 07:00/);
    calls.length = 0;
    assert.deepEqual(await baoTin(now, env), []);
    assert.deepEqual(calls.map((u) => u.replace(/^.*nuoixe/, "")), ["/git/ref/heads/main"]); // chỉ hỏi đầu main: bản dựng đã xem, chưa có commit mới
  } finally { globalThis.fetch = realFetch; }
});
