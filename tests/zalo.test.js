// Bot Zalo: lệnh "viết bài" → GitHub Action viết + đăng luôn → cron báo link
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand, checkCommand, zaloWebhook, zaloCron, SITE } from '../worker/zalo.js';
import { compose, publish } from '../scripts/viet-nhap.js';
import { numbers } from '../app/models/blog.numbers.js';
import { draft } from './fixtures/nhap-mau.js';

const kv = () => { const m = new Map(); return { m, get: async (k, t) => (m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => m.set(k, v), delete: async (k) => m.delete(k) }; };
const env = (over = {}) => ({ ZALO_BOT_TOKEN: 'tk', ZALO_WEBHOOK_SECRET: 'bi-mat-123', ZALO_ADMIN_ID: 'chu', GH_TOKEN: 'gh', CHAT_KV: kv(),
  ASSETS: { fetch: async () => new Response('', { status: 404 }) }, ...over });
const msg = (text, from = 'chu') => ({ ok: true, result: { event_name: 'message.text.received', message: { message_id: '1', date: 1, text, from: { id: from }, chat: { id: 'c1', chat_type: 'PRIVATE' } } } });
const req = (body, secret = 'bi-mat-123') => new Request('https://x/api/zalo', { method: 'POST', headers: { 'x-bot-api-secret-token': secret, 'content-type': 'application/json' }, body: JSON.stringify(body) });

// Giả fetch: ghi lại lệnh gửi Zalo và GitHub
async function withFetch(handler, fn) {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => { calls.push({ url: String(url), body: init.body ? JSON.parse(init.body) : null }); return handler(String(url), init); };
  try { await fn(calls); } finally { globalThis.fetch = real; }
}
const zaloOk = () => Response.json({ ok: true, result: {} });
const sent = (calls) => calls.filter((c) => c.url.includes('/sendMessage')).map((c) => c.body.text);

const CMD = 'viết bài\nkey: thay lốp xe máy\ntitle: Thay lốp xe máy hết bao nhiêu tiền, loại nào bền';

test('zalo: đọc lệnh viết bài (xuống dòng, "là", tiêu đề có dấu phẩy) và báo sớm tiêu đề sai', () => {
  assert.deepEqual(parseCommand(CMD), { cmd: 'viet', key: 'thay lốp xe máy', title: 'Thay lốp xe máy hết bao nhiêu tiền, loại nào bền', xe: '' });
  assert.equal(parseCommand('Viết bài có key là "giá xăng hôm nay", title: "Giá xăng hôm nay bao nhiêu? Cập nhật mỗi kỳ"').key, 'giá xăng hôm nay');
  assert.equal(parseCommand('viết bài key: mua xe cũ, title: Mua xe cũ: xe là tài sản cần kiểm kỹ trước').xe, '');
  assert.equal(parseCommand('việc').cmd, 'viec');
  assert.equal(parseCommand('chào bot').cmd, 'help');
  assert.deepEqual(checkCommand(parseCommand(CMD)), []);
  assert.ok(checkCommand({ key: 'lead', title: 'Ngắn' }).some((e) => /30–60/.test(e)));
  assert.ok(checkCommand({ key: 'vision hay lead', title: 'Nên mua xe tay ga nào cho người đi làm trong phố?' }).some((e) => /từ khóa/.test(e)));
});

test('zalo: sai khóa bí mật → 403; chưa có chủ → trả mã Zalo; người lạ nhắn → im lặng', async () => {
  await withFetch(zaloOk, async (calls) => {
    assert.equal((await zaloWebhook(req(msg(CMD), 'sai'), env())).status, 403);
    assert.equal((await zaloWebhook(req(msg(CMD)), env({ ZALO_WEBHOOK_SECRET: '' }))).status, 403);
    await zaloWebhook(req(msg('chào', 'ai-do')), env({ ZALO_ADMIN_ID: '' }));
    assert.match(sent(calls)[0], /Mã Zalo của bạn: ai-do/);
    calls.length = 0;
    await zaloWebhook(req(msg(CMD, 'nguoi-la')), env());
    assert.equal(calls.length, 0);
  });
});

test('zalo: lệnh viết bài → chạy viet-nhap.yml (đăng luôn, đúng tiêu đề), ghi việc; đang có việc thì báo đợi', async () => {
  const e = env();
  await withFetch((u) => (u.includes('api.github.com') ? new Response(null, { status: 204 }) : zaloOk()), async (calls) => {
    await zaloWebhook(req(msg(CMD)), e, new Date('2026-12-19T03:00:00Z'));
    const d = calls.find((c) => c.url.endsWith('/actions/workflows/viet-nhap.yml/dispatches'));
    assert.equal(d.body.inputs.dang_luon, true);
    assert.equal(d.body.inputs.tieu_de, 'Thay lốp xe máy hết bao nhiêu tiền, loại nào bền');
    assert.equal(d.body.inputs.tu_khoa, 'thay lốp xe máy');
    assert.match(sent(calls)[0], /Đã nhận/);
    const job = JSON.parse(e.CHAT_KV.m.get('zalo:viec'));
    assert.equal(job.slug, 'thay-lop-xe-may');
    calls.length = 0;
    await zaloWebhook(req(msg(CMD)), e);
    assert.match(sent(calls)[0], /Đang viết bài/);
    assert.ok(!calls.some((c) => c.url.includes('dispatches')));
  });
});

test('zalo: tiêu đề sai thì không chạy AI; bài đã có thì báo link', async () => {
  await withFetch(zaloOk, async (calls) => {
    await zaloWebhook(req(msg('viết bài key: lead, title: Ngắn')), env());
    assert.match(sent(calls)[0], /Chưa viết được/);
    calls.length = 0;
    await zaloWebhook(req(msg(CMD)), env({ ASSETS: { fetch: async () => new Response('ok') } }));
    assert.match(sent(calls)[0], new RegExp(`Đã có bài ${SITE}/blog/thay-lop-xe-may`));
    assert.ok(!calls.some((c) => c.url.includes('github')));
  });
});

test('zalo cron: Action xong → đợi web → nhắn link; Action lỗi → nhắn link lỗi', async () => {
  const job = { chat: 'c1', key: 'thay lốp xe máy', title: 'Thay lốp', slug: 'thay-lop-xe-may', since: '2026-12-19T03:00:00.000Z', state: 'viet' };
  const runs = (conclusion) => Response.json({ workflow_runs: [{ display_title: 'Viết bài: thay lốp xe máy', status: 'completed', conclusion, html_url: 'https://github.com/run/1' }] });
  let up = false;
  const e = env({ ASSETS: { fetch: async () => new Response('', { status: up ? 200 : 404 }) } });
  await e.CHAT_KV.put('zalo:viec', JSON.stringify(job));
  await withFetch((u) => (u.includes('/runs?') ? runs('success') : zaloOk()), async (calls) => {
    assert.equal(await zaloCron(new Date('2026-12-19T03:10:00Z'), e), 'cho-web');
    assert.equal(await zaloCron(new Date('2026-12-19T03:15:00Z'), e), 'cho-web');
    up = true;
    assert.match(await zaloCron(new Date('2026-12-19T03:20:00Z'), e), /Đã đăng bài: Thay lốp\nhttps:\/\/camnangxeviet\.com\/blog\/thay-lop-xe-may/);
    assert.equal(sent(calls).length, 1);
    assert.equal(e.CHAT_KV.m.has('zalo:viec'), false);
  });
  await e.CHAT_KV.put('zalo:viec', JSON.stringify(job));
  await withFetch((u) => (u.includes('/runs?') ? runs('failure') : zaloOk()), async () => {
    assert.match(await zaloCron(new Date('2026-12-19T03:10:00Z'), e), /Chưa đăng được.*github\.com\/run\/1/s);
  });
});

test('viết bài theo lệnh Zalo: giữ đúng tiêu đề chủ web đặt, đăng luôn thì bỏ draft', async () => {
  const topic = { tu_khoa: 'vision hay lead', tieu_de: 'Vision hay Lead: nên mua xe nào cho người đi làm?', chu_de: '', chuyen_muc: 'chon-xe', xe: 'vision lead-125', cong_cu: '/chi-phi-nuoi-xe' };
  const nums = numbers();
  const writeFn = async () => ({ text: draft().replace(/^date:.*\ndraft:.*\nkeyword:.*\n/m, ''), provider: 'gia', errors: [] });
  const { md } = await compose(topic, { nums, existing: [], writeFn, log: () => {} });
  assert.match(md, /^title: "Vision hay Lead: nên mua xe nào cho người đi làm\?"$/m);
  const out = publish(md, new Date('2026-12-19T03:05:00Z'));
  assert.doesNotMatch(out, /^draft:/m);
  assert.match(out, /^date: 2026-12-19T10:05\nreviewed: 2026-12-19$/m);
});
