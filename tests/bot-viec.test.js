// Giao bot ở Kế hoạch bài: kiểm yêu cầu, cron chạy việc, duyệt/từ chối, lệnh Zalo, bot thêm đoạn cho bài cũ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeJob, botCron, decide, tinDuyet, branchOf, PER_DAY } from '../worker/bot-viec.js';
import { PLAN_KEY } from '../worker/admin-flow.js';
import { parseLenh } from '../worker/zalo-lenh.js';
import { checkAdd, insert } from '../scripts/sua-bai.js';

const kv = (init = {}) => { const m = new Map(Object.entries(init).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])); return { m, get: async (k, t) => (m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }; };
const item = (bot, extra = {}) => ({ id: 'a1', kind: 'seo', text: 'thay lốp xe máy bao nhiêu tiền', slug: '', note: '', status: 'dang-lam', at: '2026-12-20T00:00:00Z', updated: '', ...extra, bot });

test('giao bot: kiểm từ khoá, bài trùng, tiêu đề, bài cần sửa', () => {
  const posts = { 'thay-nhot': { title: 'Thay nhớt xe máy' } };
  assert.equal(makeJob(item(null), {}, posts).bot.slug, 'thay-lop-xe-may-bao-nhieu-tien');
  assert.match(makeJob(item(null), { key: 'thay nhot' }, posts).error, /Đã có bài/);
  assert.match(makeJob(item(null), { title: 'ngắn' }, posts).error, /30–60/);
  assert.match(makeJob(item(null), { loai: 'sua' }, posts).error, /Chọn bài/);
  assert.deepEqual(makeJob(item(null), { loai: 'sua', slug: 'thay-nhot' }, posts).bot, { loai: 'sua', key: 'thay lốp xe máy bao nhiêu tiền', slug: 'thay-nhot', title: 'Thay nhớt xe máy', yeu_cau: '' });
  assert.match(makeJob(item({ state: 'lam' }), {}, posts).error, /đang giao/);
  assert.equal(branchOf({ loai: 'sua', slug: 'x' }), 'nhap/sua-x');
  assert.match(tinDuyet({ so: 7, loai: 'viet', key: 'k', title: 'T' }), /duyệt 7.*từ chối 7/s);
});

test('cron: rảnh thì chạy việc chờ (tối đa mỗi ngày), xong thì chờ duyệt + nhắn Zalo', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    calls.push([String(url), init.method || 'GET', init.body]);
    if (String(url).includes('/dispatches')) return new Response(null, { status: 204 });
    if (String(url).includes('/runs')) return Response.json({ workflow_runs: [{ display_title: 'Giao bot #3: thay lốp', status: 'completed', conclusion: 'success', html_url: 'u' }] });
    if (String(url).includes('/contents/')) return Response.json({ content: btoa(unescape(encodeURIComponent('---\ntitle: "Thay lốp xe máy hết bao nhiêu tiền"\ndraft: true\n---\n'))) });
    if (String(url).includes('sendMessage')) return Response.json({ ok: true, result: {} });
    return new Response('{}', { status: 404 });
  });
  const env = { GH_TOKEN: 't', ZALO_BOT_TOKEN: 'z', ZALO_ADMIN_ID: '1', CHAT_KV: kv({ [PLAN_KEY]: [item({ so: 3, loai: 'viet', key: 'thay lốp', slug: 'thay-lop', state: 'cho', at: '2026-12-20T00:00:00Z', since: '2026-12-20T00:00:00Z' }, { note: 'biển báo' })] }) };
  const now = new Date('2026-12-23T02:00:00Z');
  assert.equal(await botCron(now, env), 'bat-dau');
  const body = JSON.parse(calls.find((c) => c[0].includes('/dispatches'))[2]);
  assert.deepEqual([body.inputs.ma, body.inputs.che_do, body.inputs.tu_khoa, body.inputs.yeu_cau], ['#3', 'nhap-bot', 'thay lốp', 'biển báo']);
  assert.equal((await env.CHAT_KV.get(PLAN_KEY, 'json'))[0].bot.state, 'lam');
  assert.equal(await botCron(now, env), 'duyet');
  const b = (await env.CHAT_KV.get(PLAN_KEY, 'json'))[0].bot;
  assert.equal(b.state, 'duyet');
  assert.equal(b.title, 'Thay lốp xe máy hết bao nhiêu tiền');
  const msg = JSON.parse(calls.find((c) => c[0].includes('sendMessage'))[2]).text;
  assert.match(msg, /admin\/#\/duyet\/3/);
  env.CHAT_KV.m.set('bot:ngay:2026-12-23', String(PER_DAY));
  env.CHAT_KV.m.set(PLAN_KEY, JSON.stringify([item({ so: 4, loai: 'viet', key: 'k', slug: 'k', state: 'cho', at: 'x', since: 'x' })]));
  assert.equal(await botCron(now, env), 'het-luot');
});

test('từ chối: xoá nhánh nháp, việc về "Cần làm"; "duyệt" không số khi chỉ 1 bài chờ', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => { calls.push([String(url), init.method]); return new Response(null, { status: 204 }); });
  const env = { GH_TOKEN: 't', CHAT_KV: kv({ [PLAN_KEY]: [item({ so: 5, loai: 'sua', key: 'k', slug: 'bai-a', state: 'duyet' })] }) };
  const r = await decide(env, '', false);
  assert.match(r.text, /từ chối #5/);
  assert.ok(calls.some(([u, m]) => m === 'DELETE' && u.endsWith('/git/refs/heads/nhap/sua-bai-a')));
  const it = (await env.CHAT_KV.get(PLAN_KEY, 'json'))[0];
  assert.deepEqual([it.status, it.bot.state], ['can-lam', 'tu-choi']);
  assert.match((await decide(env, '9', true)).text, /Không thấy việc #9/);
});

test('lệnh Zalo duyệt / từ chối', () => {
  assert.deepEqual(parseLenh('Duyệt 12'), { cmd: 'duyet', arg: '12' });
  assert.deepEqual(parseLenh('duyệt'), { cmd: 'duyet', arg: '' });
  assert.deepEqual(parseLenh('từ chối 3'), { cmd: 'tu-choi', arg: '3' });
});

test('bot sửa bài cũ: kiểm phần thêm và chèn trước mục cuối', () => {
  const md = '---\ntitle: "A"\nfaq:\n  - q: "Hỏi cũ?"\n    a: "Đáp."\n---\n## Mục 1\n\nChữ.\n\n## Tóm lại\n\nHết.\n';
  const nums = { 'xang.gia': '19.000' };
  const body = Array(100).fill('chữ').join(' ');
  assert.match(checkAdd('không phải json', md, nums).errors[0], /JSON/);
  assert.ok(checkAdd(JSON.stringify({ heading: 'Thay lốp hết bao nhiêu', body: `${body} 50.000 đồng {{sai.khoa}}`, faq: [{ q: 'Hỏi cũ?', a: 'x' }] }), md, nums).errors.length >= 3);
  const r = checkAdd(JSON.stringify({ heading: 'Thay lốp hết bao nhiêu', body: `${body} giá {{xang.gia}}`, faq: [{ q: 'Hỏi mới?', a: 'Đáp mới.' }] }), md, nums);
  assert.ok(r.add);
  const out = insert(md, r.add);
  assert.ok(out.indexOf('## Thay lốp hết bao nhiêu') < out.indexOf('## Tóm lại'));
  assert.match(out, /q: Hỏi mới\?|q: "Hỏi mới\?"/);
  assert.match(out, /Hỏi cũ/);
});

test('thống kê bot: đọc nhật ký lần chạy, nhóm lỗi, đếm', async () => {
  const { docLog, thongKe, nhomLoi } = await import('../worker/bot-viec.js');
  const log = '2026-12-23T09:00:01.1Z   Lần 1 (gemini): 2 lỗi\n2026-12-23T09:00:01.1Z     - có số tự viết không qua ô {{khóa}}: 95.\n2026-12-23T09:00:01.1Z     - x\n2026-12-23T09:00:02.1Z   Lần 2 (groq): 1 lỗi\n2026-12-23T09:00:02.1Z     - bài dài 954 chữ, cần 1000–2000\n';
  assert.deepEqual(docLog(log), { tries: 2, provider: 'groq', errors: ['bài dài 954 chữ, cần 1000–2000'] });
  assert.equal(nhomLoi('có số tự viết không qua ô {{khóa}}: 95.'), 'Số tự viết (không qua ô)');
  assert.equal(nhomLoi('cần ít nhất 2 link nội bộ'), 'Link');
  const t = thongKe([{ kq: 'truot', errors: ['bài dài 9 chữ, cần 1000–2000'] }, { kq: 'dat', tries: 3, duyet: 'duyet' }, { kq: 'dat', tries: 1, duyet: 'tu-choi' }, { kq: 'loi' }]);
  assert.deepEqual(t.kq, { dat: 2, truot: 1, loi: 1, duyet: 1, 'tu-choi': 1 });
  assert.equal(t.tbLanThu, 2);
  assert.deepEqual(t.nhom, [['Độ dài bài', 1]]);
});

test('lượt viết theo lịch kế tiếp (giờ VN)', async () => {
  const { luotKe } = await import('../worker/bot-viec.js');
  assert.equal(luotKe(new Date('2026-12-23T00:00:00Z')), '08:13 hôm nay'); // 7:00 VN
  assert.equal(luotKe(new Date('2026-12-23T06:00:00Z')), '16:13 hôm nay'); // 13:00 VN
  assert.equal(luotKe(new Date('2026-12-23T10:00:00Z')), '08:13 sáng mai'); // 17:00 VN
});
