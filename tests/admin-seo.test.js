// Trang Hiệu quả: Search Console giả lập (không gọi Google thật).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { admin, resetAccessCache } from '../worker/admin.js';
import { shape, ranges, resetSeoCache, NEAR } from '../worker/admin-seo.js';

const { subtle } = globalThis.crypto;
const TEAM = 'nhom.cloudflareaccess.com', AUD = 'aud-quan-tri';
const kp = await subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
const b64u = (x) => Buffer.from(x).toString('base64url');
const h = b64u(JSON.stringify({ alg: 'RS256', kid: 'k1' }));
const p = b64u(JSON.stringify({ iss: `https://${TEAM}`, aud: [AUD], email: 'chu@vi-du.vn', exp: Math.floor(Date.now() / 1000) + 3600 }));
const JWT = `${h}.${p}.${b64u(new Uint8Array(await subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(`${h}.${p}`))))}`;
// Khóa tài khoản dịch vụ giả (PEM, xuống dòng dạng chữ "\n" như khi dán vào Cloudflare)
const sa = await subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const PEM = `-----BEGIN PRIVATE KEY-----\\n${Buffer.from(await subtle.exportKey('pkcs8', sa.privateKey)).toString('base64').match(/.{1,64}/g).join('\\n')}\\n-----END PRIVATE KEY-----\\n`;

const row = (keys, clicks, impressions, position) => ({ keys, clicks, impressions, ctr: impressions ? clicks / impressions : 0, position });
const U = 'https://camnangxeviet.com';
const LATEST = '2026-12-12'; // ngày mới nhất Google có số (giả lập)
let calls, gscStatus;
beforeEach(() => {
  resetAccessCache(); resetSeoCache(); calls = []; gscStatus = 200;
  globalThis.fetch = async (url, init = {}) => {
    url = String(url);
    calls.push({ url, init });
    if (url.endsWith('/cdn-cgi/access/certs')) return Response.json({ keys: [jwk] });
    if (url === 'https://oauth2.googleapis.com/token') {
      const form = new URLSearchParams(String(init.body));
      if (form.get('grant_type') === 'refresh_token') {
        if (form.get('client_id') !== 'id-gia' || form.get('client_secret') !== 'bi-mat-gia') return Response.json({ error: 'invalid_client' }, { status: 401 });
        if (form.get('refresh_token') !== 'ma-lam-moi') return Response.json({ error: 'invalid_grant' }, { status: 400 });
        return Response.json({ access_token: 'tok', expires_in: 3599 });
      }
      const assertion = new URLSearchParams(String(init.body)).get('assertion');
      const [hh, pp, ss] = assertion.split('.');
      const ok = await subtle.verify('RSASSA-PKCS1-v1_5', sa.publicKey, Buffer.from(ss, 'base64url'), new TextEncoder().encode(`${hh}.${pp}`));
      const claims = JSON.parse(Buffer.from(pp, 'base64url').toString());
      if (!ok || claims.iss !== 'sa@du-an.iam.gserviceaccount.com' || !claims.scope.includes('webmasters.readonly')) return Response.json({ error: 'invalid_grant' }, { status: 400 });
      return Response.json({ access_token: 'tok', expires_in: 3600 });
    }
    if (url.startsWith('https://searchconsole.googleapis.com/')) {
      if (gscStatus !== 200) return Response.json({ error: { message: 'x' } }, { status: gscStatus });
      assert.equal(init.headers.authorization, 'Bearer tok');
      assert.ok(url.includes(encodeURIComponent('sc-domain:camnangxeviet.com')));
      const b = JSON.parse(init.body);
      assert.equal(b.dataState, 'all', 'lấy cả số chưa chốt như Search Console');
      const dims = (b.dimensions || []).join(',');
      if (dims === 'date') return Response.json({ rows: [row([LATEST], 3, 90, 9), row(['2026-12-10'], 4, 100, 9)] });
      const prev = b.startDate < ranges(28, LATEST).cur.startDate;
      if (!dims) return Response.json({ rows: [row([], prev ? 80 : 100, 4000, prev ? 14 : 12.5)] });
      if (dims === 'page') return Response.json({ rows: prev ? [row([`${U}/blog/a`], 10, 300, 15)] : [row([`${U}/blog/a`], 30, 900, 9.4), row([`${U}/gia-xang`], 50, 2000, 6)] });
      return Response.json({ rows: [row([`${U}/blog/a`, 'tiền xăng đi làm'], 5, 400, 11.2), row([`${U}/blog/a`, 'xăng'], 0, 3, 15), row([`${U}/gia-xang`, 'giá xăng hôm nay'], 50, 2000, 3)] });
    }
    return Response.json({ message: 'không giả lập' }, { status: 500 });
  };
});

const env = (extra = {}) => ({ ACCESS_TEAM: TEAM, ACCESS_AUD: AUD, GSC_CLIENT_EMAIL: 'sa@du-an.iam.gserviceaccount.com', GSC_PRIVATE_KEY: PEM, ...extra });
async function call(path, e = env()) {
  const r = await admin(new Request(`https://camnangxeviet.com/api/admin/${path}`, { headers: { 'cf-access-jwt-assertion': JWT } }), e);
  return { status: r.status, data: await r.json() };
}

test('hiệu quả: chưa cấu hình thì báo các bước kết nối, không gọi Google', async () => {
  const r = await call('seo?days=28', env({ GSC_CLIENT_EMAIL: '' }));
  assert.equal(r.status, 503);
  assert.ok(r.data.setup.length >= 3);
  assert.ok(!calls.some((c) => c.url.includes('google')));
  assert.equal((await call('seo?days=5')).status, 400);
});

test('hiệu quả: ký JWT tài khoản dịch vụ, gộp số theo trang, từ khoá sắp lên trang 1, giữ trong bộ nhớ', async () => {
  const r = await call('seo?days=28');
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.range.cur, { startDate: '2026-11-15', endDate: LATEST }, 'kỳ xem kết thúc ở ngày mới nhất có số');
  assert.equal(r.data.totals.cur.clicks, 100);
  assert.equal(r.data.totals.prev.clicks, 80);
  const a = r.data.pages.find((x) => x.path === '/blog/a');
  assert.equal(a.clicks, 30);
  assert.equal(a.prev.clicks, 10);
  assert.deepEqual(a.queries.map((q) => q.query), ['tiền xăng đi làm', 'xăng']);
  assert.deepEqual(r.data.near.map((q) => q.query), ['tiền xăng đi làm'], 'vị trí 8–20 và đủ lượt hiển thị');
  const n = calls.length;
  const one = await call('seo?days=28&path=/blog/a');
  assert.equal(one.data.page.clicks, 30);
  assert.equal(calls.length, n, 'lần sau lấy từ bộ nhớ, không gọi Google');
  assert.equal((await call('seo?days=28&path=/blog/khong-co')).data.page, null);
  await call('seo?days=28&fresh=1');
  assert.ok(calls.length > n + 1, 'bấm Làm mới thì lấy lại từ Google');
});

test('hiệu quả: chưa thêm tài khoản vào Search Console thì hướng dẫn rõ', async () => {
  gscStatus = 403;
  const r = await call('seo?days=7');
  assert.equal(r.status, 503);
  assert.match(r.data.error, /sa@du-an\.iam\.gserviceaccount\.com/);
  assert.equal((await call('seo?days=7', env({ GSC_PRIVATE_KEY: 'rác' }))).status, 503);
});

test('hiệu quả: kỳ xem kết thúc ở ngày mới nhất có số, kỳ trước nối liền; chưa có số thì lùi 3 ngày', () => {
  assert.deepEqual(ranges(7, '2026-12-12'), { cur: { startDate: '2026-12-06', endDate: '2026-12-12' }, prev: { startDate: '2026-11-29', endDate: '2026-12-05' } });
  const r = ranges(28, '', Date.parse('2026-12-11T03:00:00Z'));
  assert.deepEqual(r.cur, { startDate: '2026-11-11', endDate: '2026-12-08' });
  assert.deepEqual(r.prev, { startDate: '2026-10-14', endDate: '2026-11-10' });
  const s = shape({ totCur: [], totPrev: [], pagesCur: [], pagesPrev: [], pq: [row([`${U}/x/`, 'q'], 0, 50, NEAR.to + 1)] }, 7, r);
  assert.deepEqual(s.near, []);
  assert.equal(s.totals.cur.clicks, 0);
});

test('hiệu quả: đăng nhập bằng tài khoản Google của chủ trang (mã làm mới), báo rõ khi mã hỏng', async () => {
  const oauth = { GSC_CLIENT_EMAIL: '', GSC_PRIVATE_KEY: '', GSC_OAUTH_CLIENT_ID: 'id-gia', GSC_OAUTH_CLIENT_SECRET: 'bi-mat-gia', GSC_REFRESH_TOKEN: 'ma-lam-moi' };
  const r = await call('seo?days=28', env(oauth));
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.totals.cur.clicks, 100);
  const tok = calls.filter((c) => c.url.includes('oauth2'));
  assert.equal(tok.length, 1);
  assert.equal(new URLSearchParams(String(tok[0].init.body)).get('grant_type'), 'refresh_token');
  resetSeoCache();
  const bad = await call('seo?days=28', env({ ...oauth, GSC_REFRESH_TOKEN: 'cu' }));
  assert.equal(bad.status, 503);
  assert.match(bad.data.error, /hết hạn hoặc đã bị thu hồi/);
  resetSeoCache();
  assert.match((await call('seo?days=28', env({ ...oauth, GSC_OAUTH_CLIENT_SECRET: 'sai' }))).data.error, /CLIENT_SECRET sai/);
  resetSeoCache(); gscStatus = 403;
  assert.match((await call('seo?days=7', env(oauth))).data.error, /chủ sở hữu trang/);
  assert.equal((await call('seo?days=7', env({ ...oauth, GSC_REFRESH_TOKEN: '' }))).data.setup.length, 5, 'thiếu một mã thì coi như chưa cấu hình');
});
