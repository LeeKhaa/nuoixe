// API trang quản trị (worker/admin.js): đăng nhập Cloudflare Access, chống CSRF, ghép và kiểm tra bài, lưu lên GitHub.
// GitHub và Cloudflare được giả lập: không gọi mạng thật.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parse as parseYaml } from 'yaml';
import { admin, verifyAccess, compose, editable, analyse, resetAccessCache, resetMetaCache, RUNNABLE } from '../worker/admin.js';
import { meta as buildMeta } from '../app/controllers/admin.controller.js';
import { routes } from '../app/routes.js';

const { subtle } = globalThis.crypto;
const TEAM = 'nhom.cloudflareaccess.com', AUD = 'aud-quan-tri';
const kp = await subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
const b64 = (x) => Buffer.from(typeof x === 'string' ? x : new Uint8Array(x)).toString('base64url');
async function token(claims = {}, { kid = 'k1', key = kp.privateKey } = {}) {
  const h = b64(JSON.stringify({ alg: 'RS256', kid }));
  const p = b64(JSON.stringify({ iss: `https://${TEAM}`, aud: [AUD], email: 'chu@vi-du.vn', exp: Math.floor(Date.now() / 1000) + 600, ...claims }));
  return `${h}.${p}.${b64(await subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${h}.${p}`)))}`;
}

const META = JSON.parse(JSON.stringify(buildMeta(new Set(routes.map((r) => r.path)))));
const M = { ...META, pathSet: new Set(META.paths), carSet: new Set(META.cars.map((c) => c.slug)) };

// GitHub giả: lưu file trong bộ nhớ, ghi lại các lệnh gửi đi
let files, calls;
const realFetch = globalThis.fetch;
beforeEach(() => {
  resetAccessCache(); resetMetaCache();
  files = new Map();
  calls = [];
  globalThis.fetch = async (url, init = {}) => {
    url = String(url);
    const method = init.method || 'GET';
    calls.push({ url, method, body: init.body ? JSON.parse(init.body) : null });
    if (url === `https://${TEAM}/cdn-cgi/access/certs`) return Response.json({ keys: [jwk] });
    const m = url.match(/^https:\/\/api\.github\.com\/repos\/LeeKhaa\/nuoixe\/contents\/(.+?)(\?.*)?$/);
    if (m && method === 'GET') {
      const f = files.get(m[1]);
      return f ? Response.json({ content: Buffer.from(f.raw).toString('base64'), sha: f.sha }) : Response.json({ message: 'Not Found' }, { status: 404 });
    }
    if (m && method === 'PUT') {
      const b = JSON.parse(init.body);
      const old = files.get(m[1]);
      if (old && b.sha !== old.sha) return Response.json({ message: 'conflict' }, { status: 409 });
      const sha = `sha${calls.length}`;
      files.set(m[1], { raw: Buffer.from(b.content, 'base64').toString('utf8'), sha });
      return Response.json({ content: { sha }, commit: { sha: 'c0ffee1234' } });
    }
    if (/\/dispatches$/.test(url)) return new Response(null, { status: 204 });
    return Response.json({ message: 'Not Found' }, { status: 404 });
  };
});
process.on('exit', () => { globalThis.fetch = realFetch; });

const env = (extra = {}) => ({
  ACCESS_TEAM: TEAM, ACCESS_AUD: AUD, GH_TOKEN: 'gia',
  ASSETS: { fetch: async () => Response.json(META) },
  ...extra,
});
async function call(path, { method = 'GET', body, headers = {}, jwt, e = env() } = {}) {
  const h = { 'cf-access-jwt-assertion': jwt ?? await token(), ...(body ? { 'content-type': 'application/json', 'x-admin': '1' } : {}), ...headers };
  const r = await admin(new Request(`https://camnangxeviet.com/api/admin/${path}`, { method, headers: h, body: body ? JSON.stringify(body) : undefined }), e);
  return { status: r.status, data: await r.json() };
}

test('đăng nhập: thẻ Access đúng chữ ký, đúng nhóm và AUD thì vào được', async () => {
  const r = await verifyAccess(new Request('https://x/api/admin/me', { headers: { 'cf-access-jwt-assertion': await token() } }), env());
  assert.deepEqual(r, { email: 'chu@vi-du.vn' });
  assert.equal((await call('me')).data.email, 'chu@vi-du.vn');
});

test('đăng nhập: thiếu cấu hình thì đóng hết (503), thẻ sai/hết hạn/khác AUD/khác nhóm/giả chữ ký thì 401', async () => {
  assert.equal((await call('me', { e: env({ ACCESS_AUD: '' }) })).status, 503);
  assert.equal((await call('me', { jwt: '' })).status, 401);
  assert.equal((await call('me', { jwt: await token({ exp: Math.floor(Date.now() / 1000) - 10 }) })).status, 401);
  assert.equal((await call('me', { jwt: await token({ aud: ['khac'] }) })).status, 401);
  assert.equal((await call('me', { jwt: await token({ iss: 'https://khac.cloudflareaccess.com' }) })).status, 401);
  const other = await subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign']);
  assert.equal((await call('me', { jwt: await token({}, { key: other.privateKey }) })).status, 401);
  // Sửa phần email trong thẻ mà giữ chữ ký cũ
  const [h, , s] = (await token()).split('.');
  assert.equal((await call('me', { jwt: `${h}.${b64(JSON.stringify({ iss: `https://${TEAM}`, aud: [AUD], email: 'ke-gian@x.vn', exp: 9e9 }))}.${s}` })).status, 401);
});

test('đăng nhập: ADMIN_EMAILS giới hạn email được vào', async () => {
  assert.equal((await call('me', { e: env({ ADMIN_EMAILS: 'khac@x.vn' }) })).status, 403);
  assert.equal((await call('me', { e: env({ ADMIN_EMAILS: 'khac@x.vn, CHU@vi-du.vn' }) })).status, 200);
});

test('chống CSRF: lệnh ghi thiếu header X-Admin, không phải JSON hoặc từ trang khác bị chặn', async () => {
  const body = { slug: null, action: 'draft', post: { title: 'Bài thử nghiệm về xe máy' } };
  assert.equal((await call('post', { method: 'PUT', body, headers: { 'x-admin': '' } })).status, 403);
  assert.equal((await call('post', { method: 'PUT', body, headers: { 'content-type': 'text/plain' } })).status, 403);
  assert.equal((await call('post', { method: 'PUT', body, headers: { origin: 'https://trang-la.vn' } })).status, 403);
  assert.equal(calls.filter((c) => c.method === 'PUT').length, 0);
});

test('chỉ đọc/ghi được content/blog/<slug>.md: slug lạ bị từ chối', async () => {
  for (const s of ['../wrangler', 'a/b', 'A-B', '']) {
    const r = await call('post', { method: 'PUT', body: { slug: s || 'x y', action: 'draft', post: {} } });
    assert.equal(r.status, 400, s);
  }
  assert.equal((await call('post?slug=..%2Fpackage')).status, 400);
  assert.equal((await call('post?slug=abc&ref=..%2Fmain')).status, 400);
  assert.ok(calls.every((c) => !/contents\/(?!content\/blog\/)/.test(c.url)));
});

test('chạy lại việc: chỉ việc trong danh sách cho phép, chạy trên main', async () => {
  assert.equal((await call('run', { method: 'POST', body: { file: 'viet-nhap.yml' } })).status, 400);
  assert.equal((await call('run', { method: 'POST', body: { file: '../ci.yml' } })).status, 400);
  assert.ok('cap-nhat-xang.yml' in RUNNABLE);
  const r = await call('run', { method: 'POST', body: { file: 'cap-nhat-xang.yml', inputs: { do_thu: true } } });
  assert.equal(r.status, 200);
  const d = calls.find((c) => c.url.endsWith('/dispatches'));
  assert.match(d.url, /actions\/workflows\/cap-nhat-xang\.yml\/dispatches$/);
  assert.deepEqual(d.body, { ref: 'main', inputs: {} }, 'không gửi input ngoài danh sách');
});

const NEW = {
  title: 'Thay nhớt xe tay ga bao lâu một lần là hợp lý?', category: 'chi-phi', tool: '/chi-phi-nuoi-xe', cars: ['vision'],
  summary: 'Thường 1.500–2.000 km một lần, xem sổ bảo dưỡng của xe.', faq: [{ q: 'Thay nhớt hết bao nhiêu?', a: 'Tùy loại nhớt.' }],
  body: 'Thay nhớt đúng hạn giúp máy bền, đỡ hao xăng. Bài này nói cách tính hạn thay nhớt theo km và theo tháng, cùng giá xăng {{xang.gia}} hiện nay.\n\n## Bao lâu thay nhớt một lần\n\nXem [cách tính chi phí](/chi-phi-nuoi-xe).\n',
};

test('viết bài mới: lưu nháp tạo file draft, có ngày giờ VN; đăng lại thì bỏ draft, ghi ngày duyệt', async () => {
  const r = await call('post', { method: 'PUT', body: { slug: null, action: 'draft', post: NEW } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.slug, 'thay-nhot-xe-tay-ga-bao-lau-mot-lan-la-hop-ly');
  const f = files.get(`content/blog/${r.data.slug}.md`);
  const front = parseYaml(f.raw.split('\n---\n')[0].slice(4));
  assert.equal(front.draft, true);
  assert.match(String(front.date), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  assert.match(f.raw, /cars: \[ vision \]/);
  assert.match(f.raw, /\{\{xang\.gia\}\}/, 'giữ ô số, không ghi số cứng');
  const put = calls.find((c) => c.method === 'PUT');
  assert.equal(put.body.branch, 'main');
  assert.match(put.body.message, /^Viết nháp: Thay nhớt/);
  // Trùng đường dẫn
  assert.equal((await call('post', { method: 'PUT', body: { slug: null, action: 'draft', post: NEW } })).status, 409);
  // Đăng
  const p = await call('post', { method: 'PUT', body: { slug: r.data.slug, sha: r.data.sha, action: 'publish', post: r.data.post } });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  const f2 = parseYaml(files.get(`content/blog/${r.data.slug}.md`).raw.split('\n---\n')[0].slice(4));
  assert.equal(f2.draft, undefined);
  assert.match(String(f2.reviewed), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(calls.filter((c) => c.method === 'PUT').at(-1).body.message, /^Đăng bài: /);
  // sha cũ → báo bài đã bị sửa nơi khác, không ghi đè
  assert.equal((await call('post', { method: 'PUT', body: { slug: r.data.slug, sha: r.data.sha, action: 'publish', post: r.data.post } })).status, 409);
});

test('bài tự viết: chỉ chặn ô số sai (làm hỏng bản dựng); tiêu đề ngắn, link gãy vẫn đăng (chủ web 19/12)', async () => {
  const r = await call('post', { method: 'PUT', body: { slug: null, action: 'publish', post: { ...NEW, title: 'Ngắn quá', body: `${NEW.body}\nXem [trang](/khong-co) và {{khong.co}}.\n` } } });
  assert.equal(r.status, 422);
  assert.deepEqual(r.data.errors.filter((e) => !/\{\{khong\.co\}\}/.test(e)), [], 'chỉ báo ô số sai');
  assert.equal(calls.filter((c) => c.method === 'PUT').length, 0);
  const r2 = await call('post', { method: 'PUT', body: { slug: null, action: 'publish', post: { ...NEW, title: 'Ngắn quá', body: `${NEW.body}\nXem [trang](/khong-co).\n` } } });
  assert.equal(r2.status, 200);
});

test('ghép bài: giữ khóa không sửa được (ảnh, từ khóa), cập nhật bài đã đăng giữ ngày gốc (không ghi updated), ẩn bài = về nháp', () => {
  const raw = '---\ntitle: "Cũ"\ndate: 2026-12-06T09:04\nupdated: 2026-12-08T09:00\nkeyword: "từ khóa"\ncategory: chi-phi\nanh:\n  - commons: "File:A.jpg"\n    alt: "mô tả ảnh đủ dài để đạt"\n---\nThân bài cũ.\n';
  const out = compose(raw, { ...editable(raw), title: 'Tiêu đề mới', body: 'Thân bài mới.\n' }, 'publish', '2026-12-11T10:00');
  const front = parseYaml(out.split('\n---\n')[0].slice(4));
  assert.equal(front.title, 'Tiêu đề mới');
  assert.equal(front.keyword, 'từ khóa');
  assert.equal(front.anh[0].commons, 'File:A.jpg');
  assert.equal(front.date, '2026-12-06T09:04', 'giữ ngày đăng đầu');
  assert.equal(front.updated, undefined, 'updated làm hỏng CI và đổi ngày hiển thị');
  assert.equal(front.reviewed, '2026-12-11');
  assert.ok(out.endsWith('---\nThân bài mới.\n'));
  const hid = parseYaml(compose(out, editable(out), 'hide').split('\n---\n')[0].slice(4));
  assert.equal(hid.draft, true);
  assert.equal(hid.title, 'Tiêu đề mới');
  // Ô để trống thì bỏ khóa
  const cleared = parseYaml(compose(raw, { ...editable(raw), category: '', summary: '' }, 'draft').split('\n---\n')[0].slice(4));
  assert.equal(cleared.category, undefined);
});

test('mọi bài đang đăng: mở bằng trình soạn rồi bấm Cập nhật không đổi nội dung, vẫn đạt kiểm tra build', () => {
  for (const f of fs.readdirSync(new URL('../content/blog/', import.meta.url)).filter((x) => x.endsWith('.md'))) {
    const raw = fs.readFileSync(new URL(`../content/blog/${f}`, import.meta.url), 'utf8');
    const slug = f.replace(/\.md$/, '');
    const e = editable(raw);
    if (e.draft) continue;
    const out = compose(raw, e, 'publish', '2026-12-31T08:00');
    assert.equal(out.split('\n---\n').slice(1).join('\n---\n'), raw.split('\n---\n').slice(1).join('\n---\n'), `${f}: thân bài giữ nguyên`);
    const a = parseYaml(raw.split('\n---\n')[0].slice(4)), b = parseYaml(out.split('\n---\n')[0].slice(4));
    for (const k of Object.keys(a)) if (!['updated', 'reviewed'].includes(k)) assert.deepEqual(b[k], a[k], `${f}: ${k}`);
    assert.deepEqual(analyse(out, slug, M, { strict: true }).errors, [], f);
  }
});
