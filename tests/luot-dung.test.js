// Đếm lượt dùng (worker/so-lieu.js), gom số cho trang quản trị (worker/admin-luot.js), sao lưu KV (worker/sao-luu.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Store, SoLieu, parseHit, dem, vnDay, MAX_NAMES_PER_DAY } from '../worker/so-lieu.js';
import { summarize } from '../worker/admin-luot.js';
import { saoLuu, listBackups, backupKey } from '../worker/sao-luu.js';
import { suggest, pathOf } from '../public/js/admin/luot-util.js';

// Lớp giống state.storage.sql của Durable Object, chạy bằng node:sqlite
function fakeSql() {
  const db = new DatabaseSync(':memory:');
  return {
    exec(q, ...a) {
      if (!a.length && !/^\s*select/i.test(q)) { db.exec(q); return { toArray: () => [], rowsWritten: 0 }; }
      const st = db.prepare(q);
      if (/^\s*select/i.test(q)) { const rows = st.all(...a); return { toArray: () => rows, rowsWritten: 0 }; }
      const r = st.run(...a);
      return { toArray: () => [], rowsWritten: Number(r.changes) };
    },
  };
}
const fakeDO = () => { const o = new SoLieu({ storage: { sql: fakeSql() } }); return { get: () => ({ fetch: (u, init) => o.fetch(new Request(u, init)) }), idFromName: () => 'chinh', o }; };

test('parseHit: chỉ nhận tên hợp lệ, 404 bỏ tham số và chỉ giữ tên miền trang ngoài', () => {
  assert.deepEqual(parseHit('{"n":"xem:chi-phi-nuoi-xe"}'), { kind: 'ev', name: 'xem:chi-phi-nuoi-xe' });
  assert.deepEqual(parseHit({ n: 'ev:thi.xe-may.dat.a1' }), { kind: 'ev', name: 'ev:thi.xe-may.dat.a1' });
  for (const bad of ['{"n":"xem:"}', '{"n":"abc:x"}', '{"n":"xem:<script>"}', 'không phải json', '{"n":"xem:' + 'a'.repeat(70) + '"}']) assert.equal(parseHit(bad), null, bad);
  assert.deepEqual(parseHit({ n: '404', path: '/blog/cu?utm=x', ref: 'https://www.google.com/search?q=nha+rieng', same: false }), { kind: '404', path: '/blog/cu', ref: 'www.google.com' });
  assert.deepEqual(parseHit({ n: '404', path: '/xe/abc', ref: 'https://camnangxeviet.com/xe?loai=ga', same: true }), { kind: '404', path: '/xe/abc', ref: '/xe' });
  assert.equal(parseHit({ n: '404', path: '/api/chat' }), null);
  assert.equal(parseHit({ n: '404', path: 'khong-co-gach' }), null);
});

test('Store: cộng dồn theo ngày, giới hạn số tên mỗi ngày, xoá số cũ, quên link 404 đã sửa', () => {
  const s = new Store(fakeSql());
  s.add({ kind: 'ev', name: 'xem:a', day: '2026-12-10' });
  s.add({ kind: 'ev', name: 'xem:a', day: '2026-12-10' });
  s.add({ kind: 'ev', name: 'dung:a', day: '2026-12-11' });
  s.add({ kind: '404', path: '/x', ref: 'google.com', day: '2026-12-11' });
  s.add({ kind: '404', path: '/x', ref: 'google.com', day: '2026-12-12' });
  assert.equal(s.add({ kind: 'ev', name: 'xem:a', day: 'hom-nay' }), false);
  const r = s.read('2026-12-01');
  assert.deepEqual(r.ev, [{ day: '2026-12-10', name: 'xem:a', n: 2 }, { day: '2026-12-11', name: 'dung:a', n: 1 }]);
  assert.deepEqual(r.nf, [{ path: '/x', ref: 'google.com', n: 2, last: '2026-12-12' }]);
  for (let i = 0; i < MAX_NAMES_PER_DAY + 5; i++) s.add({ kind: 'ev', name: `xem:t${i}`, day: '2026-12-13' });
  assert.equal(s.read('2026-12-13').ev.length, MAX_NAMES_PER_DAY);
  s.prune('2027-05-01');
  assert.equal(s.read('2000-01-01').ev.filter((x) => x.day < '2026-12-13').length, 0);
  s.forget404('/x');
  assert.equal(s.read('2000-01-01').nf.length, 0);
});

test('POST /api/dem: 204, bỏ bot, chặn trang khác gửi, ghi vào Durable Object', async () => {
  const SO_LIEU = fakeDO();
  const env = { SO_LIEU };
  const req = (body, h = {}) => new Request('https://camnangxeviet.com/api/dem', { method: 'POST', body, headers: { 'user-agent': 'Mozilla/5.0 (iPhone)', ...h } });
  assert.equal((await dem(req('{"n":"xem:tra-gop-xe-may"}'), env)).status, 204);
  assert.equal((await dem(req('{"n":"xem:tra-gop-xe-may"}', { 'user-agent': 'Googlebot/2.1' }), env)).status, 204);
  assert.equal((await dem(req('{"n":"xem:tra-gop-xe-may"}', { origin: 'https://ke-xau.vn' }), env)).status, 403);
  assert.equal((await dem(req('{"n":"rac"}'), env)).status, 400);
  assert.equal((await dem(req('x'.repeat(700)), env)).status, 413);
  assert.equal((await dem(new Request('https://camnangxeviet.com/api/dem'), env)).status, 405);
  assert.equal((await dem(req('{"n":"xem:ab"}'), {})).status, 204, 'chưa gắn Durable Object vẫn trả 204');
  const r = SO_LIEU.o.store.read('2000-01-01');
  assert.deepEqual(r.ev.map((x) => [x.name, x.n]), [['xem:tra-gop-xe-may', 1]], 'bot không được đếm');
  assert.equal(r.ev[0].day, vnDay());
});

test('summarize: tách kỳ này và kỳ trước, gom xem/dùng/sự kiện', () => {
  const rows = [
    { day: '2026-12-12', name: 'xem:chi-phi-nuoi-xe', n: 5 },
    { day: '2026-12-06', name: 'xem:chi-phi-nuoi-xe', n: 3 },
    { day: '2026-12-12', name: 'dung:chi-phi-nuoi-xe', n: 2 },
    { day: '2026-12-05', name: 'dung:chi-phi-nuoi-xe', n: 4 }, // kỳ trước (7 ngày: 29/11–05/12)
    { day: '2026-11-20', name: 'dung:chi-phi-nuoi-xe', n: 9 }, // ngoài cả hai kỳ
    { day: '2026-12-10', name: 'ev:thi.xe-may.dat.a1', n: 1 },
  ];
  const s = summarize(rows, 7, '2026-12-12');
  assert.equal(s.start, '2026-12-06');
  assert.equal(s.prevStart, '2026-11-29');
  const c = s.items.find((x) => x.name === 'chi-phi-nuoi-xe');
  assert.deepEqual([c.xem, c.dung, c.prev.dung], [8, 2, 4]);
  assert.equal(s.items.find((x) => x.name === 'thi.xe-may.dat.a1').ev, 1);
});

test('trang Lượt dùng: gợi ý trang đích cho link lỗi, tên đếm ra đường dẫn', () => {
  const paths = ['/', '/blog', '/blog/xe-may-cho-nu', '/chi-phi-nuoi-xe', '/xe/vision'];
  assert.equal(suggest('/blog/xe-may-cho-nu-2025', paths), '/blog/xe-may-cho-nu');
  assert.equal(suggest('/chi-phi', paths), '/chi-phi-nuoi-xe');
  assert.equal(suggest('/zzz', paths), '/');
  assert.equal(pathOf('thi-bang-lai-xe-may.thi-thu'), '/thi-bang-lai-xe-may/thi-thu');
  assert.equal(pathOf('trang-chu'), '/');
});

test('sao lưu KV: mỗi ngày một bản lúc 3 giờ sáng (giờ VN), bỏ qua khi không đổi, giữ 60 ngày', async () => {
  const kvm = new Map([['ke-hoach', '[{"id":"a"}]']]);
  const puts = [];
  const CHAT_KV = {
    get: async (k) => kvm.get(k) ?? null,
    put: async (k, v, o) => { puts.push([k, o?.expirationTtl]); kvm.set(k, v); },
    list: async ({ prefix }) => ({ keys: [...kvm.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }),
  };
  const env = { CHAT_KV };
  assert.equal((await saoLuu(new Date('2026-12-12T05:00:00Z'), env)).skipped, 'gio', '12 giờ trưa VN: không chạy');
  const r = await saoLuu(new Date('2026-12-11T20:02:00Z'), env); // 03:02 ngày 12/12 giờ VN
  assert.deepEqual(r, { done: ['ke-hoach'], day: '2026-12-12' });
  assert.deepEqual(puts[0], ['sao-luu:ke-hoach:2026-12-12', 60 * 86400]);
  assert.deepEqual((await saoLuu(new Date('2026-12-12T20:01:00Z'), env)).done, [], 'không đổi thì không ghi');
  kvm.set('ke-hoach', '[{"id":"b"}]');
  await saoLuu(new Date('2026-12-12T20:01:00Z'), env);
  assert.deepEqual(await listBackups(env), [{ key: 'ke-hoach', day: '2026-12-13' }, { key: 'ke-hoach', day: '2026-12-12' }]);
  assert.equal(backupKey('ke-hoach', '2026-12-12'), 'sao-luu:ke-hoach:2026-12-12');
  assert.equal(backupKey('chat', '2026-12-12'), null, 'chỉ khoá được phép');
  assert.equal(backupKey('ke-hoach', '../x'), null);
});
