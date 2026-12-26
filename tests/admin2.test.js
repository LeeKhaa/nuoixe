// Trang quản trị giai đoạn 2: xoá / khôi phục bài, ảnh tải lên, sửa số liệu, trợ lý.
// GitHub giả lập trong bộ nhớ (Git Data API + contents), không gọi mạng thật.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { parse as parseYaml } from 'yaml';
import { admin, resetAccessCache, resetMetaCache, jpegSize, linkingFiles, analyse, gitSha, summarize, publishScheduled } from '../worker/admin.js';
import { parseTokenExpiry } from '../worker/admin-core.js';
import { TABLE_PATHS, scan, editableFields, editTable, checkTable } from '../worker/data-tables.js';
import { editXang, editXe, warnings, STALE } from '../worker/admin-data.js';
import { meta as buildMeta } from '../app/controllers/admin.controller.js';
import { routes } from '../app/routes.js';
import { dropImageRef, splitPost } from '../app/models/blog.rules.js';
import { checkImages } from '../app/models/blog.check.js';

const { subtle } = globalThis.crypto;
const TEAM = 'nhom.cloudflareaccess.com', AUD = 'aud-quan-tri';
const kp = await subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
const b64u = (x) => Buffer.from(x).toString('base64url');
const h = b64u(JSON.stringify({ alg: 'RS256', kid: 'k1' }));
const p = b64u(JSON.stringify({ iss: `https://${TEAM}`, aud: [AUD], email: 'chu@vi-du.vn', exp: Math.floor(Date.now() / 1000) + 3600 }));
const JWT = `${h}.${p}.${b64u(new Uint8Array(await subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(`${h}.${p}`))))}`;
const META = JSON.parse(JSON.stringify(buildMeta(new Set(routes.map((r) => r.path)))));
const M = { ...META, pathSet: new Set(META.paths), carSet: new Set(META.cars.map((c) => c.slug)) };
const ROOT = new URL('../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, ROOT));

// ---------- GitHub giả ----------
let repo, calls, failPatch, tokenHeader;
const realFetch = globalThis.fetch;
// Bài nháp giả chỉ có trong GitHub giả (test không phụ thuộc bài thật còn hay đã xoá)
const FIXTURE = 'bai-nhap-thu';
const FIXTURE_MD = '---\ntitle: Bài nháp thử để kiểm tra trang quản trị\ndescription: Bài nháp chỉ dùng trong test, không có trên web.\ndate: 2026-12-11T17:23\ndraft: true\n---\nNội dung nháp ngắn để thử.\n';
function seed(paths) {
  const tree = new Map();
  const add = (f, buf) => { const c = buf.toString('base64'); const sha = blobSha(c); repo.blobs.set(sha, c); tree.set(f, sha); };
  for (const f of paths) add(f, read(f));
  add(`content/blog/${FIXTURE}.md`, Buffer.from(FIXTURE_MD));
  repo.trees.set('t0', tree); repo.commits.set('c0', { tree: 't0', parents: [], message: 'gốc' }); repo.head = 'c0';
}
// sha của blob như git thật (sha1 của "blob <độ dài>\0<nội dung>")
const blobSha = (b64) => { const b = Buffer.from(b64, 'base64'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${b.length}\0`), b])).digest('hex'); };
const treeOf = (ref) => repo.trees.get(repo.commits.get(ref === 'main' ? repo.head : ref).tree);
beforeEach(() => {
  resetAccessCache(); resetMetaCache();
  repo = { n: 1, blobs: new Map(), trees: new Map(), commits: new Map(), head: '' };
  calls = []; failPatch = false; tokenHeader = '2027-01-31 07:00:00 +0700';
  const blog = fs.readdirSync(new URL('content/blog/', ROOT)).map((f) => `content/blog/${f}`);
  const cum = fs.readdirSync(new URL('content/cum/', ROOT)).map((f) => `content/cum/${f}`);
  const imgs = fs.readdirSync(new URL('public/img/blog/xe-may-cho-nu/', ROOT)).map((f) => `public/img/blog/xe-may-cho-nu/${f}`);
  seed(['public/_redirects', ...blog, ...cum, ...imgs, 'data/xe.json', 'data/xang.json', 'data/lich-su-xang.json', ...TABLE_PATHS]);
  globalThis.fetch = async (url, init = {}) => {
    url = String(url);
    const method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method, body });
    if (url.endsWith('/cdn-cgi/access/certs')) return Response.json({ keys: [jwk] });
    if (url === 'https://api.github.com/graphql') {
      const t = treeOf('main');
      const txt = (s) => Buffer.from(repo.blobs.get(s), 'base64').toString();
      const ent = (dir) => ({ entries: [...t].filter(([f]) => f.startsWith(dir) && !f.slice(dir.length).includes('/')).map(([f, s]) => ({ name: f.slice(dir.length), oid: s, object: { text: txt(s) } })) });
      const alias = [...body.query.matchAll(/(f\d+): object\(expression: "main:([^"]+)"\)/g)];
      if (alias.length) return Response.json({ data: { repository: Object.fromEntries(alias.map(([, a, f]) => [a, t.has(f) ? { text: txt(t.get(f)) } : null])) } });
      return Response.json({ data: { repository: { posts: ent('content/blog/'), cum: ent('content/cum/'), imgs: { entries: [] } } } });
    }
    const u = new URL(url);
    const path = u.pathname.replace('/repos/LeeKhaa/nuoixe', '');
    const ok = (d) => Response.json(d);
    if (path === '') return Response.json({ full_name: 'LeeKhaa/nuoixe' }, { headers: tokenHeader ? { 'github-authentication-token-expiration': tokenHeader } : {} });
    if (path === '/git/ref/heads/main') return ok({ object: { sha: repo.head } });
    if (path.startsWith('/git/commits/') && method === 'GET') return ok({ tree: { sha: repo.commits.get(path.split('/').pop()).tree } });
    if (path === '/git/blobs' && method === 'POST') { const s = blobSha(body.content); repo.blobs.set(s, body.content); return ok({ sha: s }); }
    if (path === '/git/trees') {
      const t = new Map(repo.trees.get(body.base_tree));
      for (const e of body.tree) {
        if (e.sha === null) { assert.ok(t.has(e.path), `xoá tệp không có: ${e.path}`); t.delete(e.path); }
        else { assert.ok(repo.blobs.has(e.sha), `blob lạ ${e.sha}`); t.set(e.path, e.sha); }
      }
      const id = `t${repo.n++}`; repo.trees.set(id, t); return ok({ sha: id });
    }
    if (path === '/git/commits' && method === 'POST') { const id = `c${repo.n++}`.padEnd(40, '0'); repo.commits.set(id, { tree: body.tree, parents: body.parents, message: body.message }); return ok({ sha: id }); }
    if (path === '/git/refs/heads/main' && method === 'PATCH') {
      if (failPatch || repo.commits.get(body.sha).parents[0] !== repo.head) return Response.json({ message: 'not fast forward' }, { status: 422 });
      repo.head = body.sha; return ok({});
    }
    const cr = path.match(/^\/commits\/([0-9a-z]+)\/check-runs$/);
    if (cr) return ok({ check_runs: repo.checks || [] });
    if (path.startsWith('/compare/')) return ok({ ahead_by: 2, base_commit: { commit: { message: 'Bản đang chạy\n\nchi tiết', author: { date: '2026-12-10T00:00:00Z' } } } });
    const cm = path.match(/^\/commits\/([0-9a-z]+)$/);
    if (cm) {
      const c = repo.commits.get(cm[1]);
      const a = c.parents[0] ? repo.trees.get(repo.commits.get(c.parents[0]).tree) : new Map(), b = repo.trees.get(c.tree);
      const files = [...new Set([...a.keys(), ...b.keys()])].filter((f) => a.get(f) !== b.get(f)).map((filename) => ({ filename }));
      return ok({ sha: cm[1], commit: { message: c.message, author: { name: 'x', date: '2026-12-11T00:00:00Z' } }, parents: c.parents.map((s) => ({ sha: s })), files, html_url: '' });
    }
    if (path === '/commits') {
      const list = []; for (let c = repo.head; c && repo.commits.get(c).parents.length; c = repo.commits.get(c).parents[0]) list.push(c);
      return ok(list.map((s) => ({ sha: s, commit: { message: repo.commits.get(s).message, author: { name: 'x', date: '2026-12-11T00:00:00Z' } }, html_url: '' })));
    }
    if (path.startsWith('/actions/workflows/')) return ok({ workflow_runs: [] });
    const ct = path.match(/^\/contents\/(.+)$/);
    if (ct && method === 'PUT') {
      const f = decodeURIComponent(ct[1]);
      const t = new Map(treeOf('main'));
      if ((t.get(f) || undefined) !== (body.sha || undefined)) return Response.json({ message: 'sha' }, { status: 409 });
      const b = blobSha(body.content); repo.blobs.set(b, body.content); t.set(f, b);
      const tid = `t${repo.n++}`; repo.trees.set(tid, t);
      const id = `c${repo.n++}`.padEnd(40, '0'); repo.commits.set(id, { tree: tid, parents: [repo.head], message: body.message }); repo.head = id;
      return ok({ content: { sha: b }, commit: { sha: id } });
    }
    if (ct) {
      const t = treeOf(u.searchParams.get('ref') || 'main');
      const f = decodeURIComponent(ct[1]);
      if (t.has(f)) return ok({ type: 'file', path: f, sha: t.get(f), content: repo.blobs.get(t.get(f)) });
      const inDir = [...t].filter(([x]) => x.startsWith(`${f}/`) && !x.slice(f.length + 1).includes('/'));
      if (inDir.length) return ok(inDir.map(([x, s]) => ({ type: 'file', path: x, name: x.split('/').pop(), sha: s })));
      return Response.json({ message: 'Not Found' }, { status: 404 });
    }
    return Response.json({ message: `Không giả lập ${method} ${path}` }, { status: 500 });
  };
});
process.on('exit', () => { globalThis.fetch = realFetch; });

const env = (extra = {}) => ({ ACCESS_TEAM: TEAM, ACCESS_AUD: AUD, GH_TOKEN: 'gia', ASSETS: { fetch: async () => Response.json(META) }, ...extra });
async function call(path, { method = 'GET', body, e = env() } = {}) {
  const r = await admin(new Request(`https://camnangxeviet.com/api/admin/${path}`, {
    method, headers: { 'cf-access-jwt-assertion': JWT, ...(body ? { 'content-type': 'application/json', 'x-admin': '1' } : {}) }, body: body ? JSON.stringify(body) : undefined,
  }), e);
  return { status: r.status, data: await r.json() };
}
const fileText = (f) => { const s = treeOf('main').get(f); return s ? Buffer.from(repo.blobs.get(s), 'base64').toString() : null; };
const lastCommit = () => repo.commits.get(repo.head);

// ---------- Xoá / khôi phục ----------
test('xoá bài: còn trang dẫn link (bài khác, trang cụm, mã nguồn) thì chặn, không commit', async () => {
  const r = await call('delete', { method: 'POST', body: { slug: 'cach-tinh-tien-xang-di-lam' } });
  assert.equal(r.status, 409);
  assert.ok(r.data.refs.includes('content/cum/nuoi-xe-may.md'));
  assert.ok(r.data.refs.includes('app/controllers/blog.controller.js'), 'link cứng trong mã nguồn');
  assert.ok(r.data.refs.some((x) => x.startsWith('content/blog/')));
  assert.equal(repo.head, 'c0');
  assert.deepEqual(linkingFiles('lai-phang', [{ path: 'a', text: '/blog/lai-phang-va-lai-giam-dan' }, { path: 'b', text: '[x](/blog/lai-phang#y)' }]), ['b']);
});

test('xoá bài: một commit xoá bài + toàn bộ ảnh; khôi phục lại đúng các tệp cũ', async () => {
  const slug = 'xe-may-cho-nu';
  const before = [...treeOf('main')].filter(([f]) => f.includes(slug));
  assert.ok(before.length > 3);
  // Bỏ link tới bài này ở các trang khác trước (giả như đã sửa)
  const t0 = treeOf('main');
  for (const [f, s] of t0) {
    if (f === `content/blog/${slug}.md` || !f.endsWith('.md')) continue;
    const c = Buffer.from(Buffer.from(repo.blobs.get(s), 'base64').toString().replaceAll(`/blog/${slug}`, '/blog')).toString('base64');
    repo.blobs.set(blobSha(c), c); t0.set(f, blobSha(c));
  }
  const sha = treeOf('main').get(`content/blog/${slug}.md`);
  assert.equal((await call('delete', { method: 'POST', body: { slug, sha: 'cu' } })).status, 409, 'sha cũ');
  const r = await call('delete', { method: 'POST', body: { slug, sha } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.files, before.length);
  assert.ok([...treeOf('main').keys()].every((f) => !f.includes(slug)));
  assert.match(lastCommit().message, /^Xoá bài: Xe máy cho nữ/);
  assert.match(lastCommit().message, new RegExp(`^slug: ${slug}$`, 'm'));
  // Link cũ chuyển 301 về trang trụ cột của cụm (chuyên mục chon-xe → /chon-xe-may), cùng commit xoá
  assert.equal(r.data.redirect, '/chon-xe-may');
  assert.match(fileText('public/_redirects'), new RegExp(`^/blog/${slug} /chon-xe-may 301$`, 'm'));
  assert.match(fileText('public/_redirects'), /^\/blog\/chuyen-muc \/blog 301$/m, 'giữ các dòng cũ');
  const list = await call('posts');
  assert.equal(list.data.deleted[0].slug, slug);
  const back = await call('restore', { method: 'POST', body: { commit: list.data.deleted[0].sha } });
  assert.equal(back.status, 200, JSON.stringify(back.data));
  assert.deepEqual([...treeOf('main')].filter(([f]) => f.includes(slug)).sort(), before.sort());
  assert.match(lastCommit().message, /^Khôi phục bài:/);
  assert.equal(fileText('public/_redirects'), read('public/_redirects').toString(), 'khôi phục thì gỡ dòng 301, tệp như cũ');
  assert.equal((await call('restore', { method: 'POST', body: { commit: list.data.deleted[0].sha } })).status, 409, 'đã có bài');
  assert.equal((await call('posts')).data.deleted.length, 0);
});

test('commit nhiều tệp: main vừa đổi thì báo 409, không ghi đè', async () => {
  failPatch = true;
  const r = await call('delete', { method: 'POST', body: { slug: FIXTURE } });
  assert.equal(r.status, 409);
  assert.equal(repo.head, 'c0');
});

// ---------- Ảnh ----------
const JPG = read('public/img/blog/xe-may-cho-nu/1.jpg').toString('base64');
const WEBP = read('public/img/blog/xe-may-cho-nu/1-480.webp').toString('base64');
test('ảnh: đọc kích thước JPEG; chặn ảnh không phải JPEG, nhỏ, thiếu alt hay nguồn', async () => {
  assert.deepEqual(jpegSize(JPG), { width: 1200, height: 800 });
  assert.equal(jpegSize(WEBP), null);
  const base = { slug: FIXTURE, alt: 'Người lái xe tay ga đi đều ga trên phố', credit: 'Ảnh: Cẩm Nang Xe Việt', image: { jpg: JPG } };
  for (const bad of [{ alt: 'ngắn' }, { credit: '' }, { source: 'http://x.vn' }, { image: { jpg: WEBP } }]) {
    assert.equal((await call('image', { method: 'POST', body: { ...base, ...bad } })).status, 422, JSON.stringify(Object.keys(bad)));
  }
  assert.equal(repo.head, 'c0');
});

test('ảnh: tải lên ghi bài + anh.json + JPEG + WebP trong 1 commit; xoá ảnh bỏ tệp và dòng ảnh trong bài', async () => {
  const slug = 'xe-may-cho-nu';
  const old = fileText(`content/blog/${slug}.md`);
  const n0 = parseYaml(splitPost(old).front).anh.length;

  // Bài đã đủ 4 ảnh (tối đa): xoá ảnh 2 trước, dòng ![…](anh-2) mất, ảnh sau lùi số
  const r0 = await call('image/remove', { method: 'POST', body: { slug, n: 2, sha: await gitSha(old) } });
  assert.equal(r0.status, 200, JSON.stringify(r0.data));
  const md0 = fileText(`content/blog/${slug}.md`);
  assert.equal(parseYaml(splitPost(md0).front).anh.length, n0 - 1);
  assert.equal(splitPost(md0).body, dropImageRef(splitPost(old).body, 2));
  assert.equal(JSON.parse(fileText(`public/img/blog/${slug}/anh.json`)).items.length, n0 - 1);
  assert.equal((await call('image/remove', { method: 'POST', body: { slug, n: 1, sha: 'cu' } })).status, 409);

  // Tải ảnh mới vào chỗ trống
  const r = await call('image', { method: 'POST', body: { slug, alt: 'Xe tay ga dựng trước cửa nhà phố', chu_thich: 'Xe tay ga trước nhà', credit: 'Ảnh: Cẩm Nang Xe Việt', image: { jpg: JPG, webp: { 480: WEBP, 800: 'khong-phai-webp' } } } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const md = fileText(`content/blog/${slug}.md`);
  assert.equal(r.data.sha, await gitSha(md), 'sha trả về đúng sha git của bài');
  const front = parseYaml(splitPost(md).front);
  const entry = front.anh[n0 - 1];
  assert.match(entry.tai_len, /^tai-[0-9a-f]{8}\.jpg$/);
  assert.equal(splitPost(md).body, splitPost(md0).body, 'nội dung bài giữ nguyên');
  const man = JSON.parse(fileText(`public/img/blog/${slug}/anh.json`));
  const item = man.items[n0 - 1];
  assert.deepEqual({ file: item.file, w: item.width, webp: item.webp, tai: item.tai_len }, { file: entry.tai_len, w: 1200, webp: [480], tai: true });
  assert.ok(fileText(`public/img/blog/${slug}/${item.file}`) !== null);
  assert.ok(treeOf('main').has(`public/img/blog/${slug}/${item.file.replace('.jpg', '-480.webp')}`));
  assert.ok(!treeOf('main').has(`public/img/blog/${slug}/${item.file.replace('.jpg', '-800.webp')}`));
  assert.deepEqual(checkImages(front, splitPost(md).body).filter((e) => /tai_len|commons/.test(e)), []);
  assert.deepEqual(analyse(md, slug, { ...M, images: { ...M.images, [slug]: man } }, { strict: true }).errors, []);
  // Đủ 4 ảnh thì không cho tải thêm
  assert.equal((await call('image', { method: 'POST', body: { slug, alt: 'Xe tay ga dựng trước cửa nhà phố', credit: 'Ảnh: Cẩm Nang Xe Việt', image: { jpg: JPG } } })).status, 422);
});

test('ảnh: bài ghi ảnh mà chưa có tệp (Wikimedia chưa tải) thì không cho thêm', async () => {
  const slug = FIXTURE;
  const f = `content/blog/${slug}.md`;
  const c = Buffer.from(fileText(f).replace('draft: true', 'draft: true\nanh:\n  - tim: "xe tay ga"\n    alt: "Xe tay ga đi trên phố đông người"')).toString('base64');
  const s = blobSha(c);
  repo.blobs.set(s, c);
  treeOf('main').set(f, s);
  const r = await call('image', { method: 'POST', body: { slug, alt: 'Người lái xe tay ga đi đều ga', credit: 'Ảnh: Cẩm Nang Xe Việt', image: { jpg: JPG } } });
  assert.equal(r.status, 409);
});

test('dropImageRef: bỏ dòng ảnh n, ảnh sau lùi số; checkImages nhận ảnh tải lên', () => {
  assert.equal(dropImageRef('a\n![x](anh-2)\nb\n![y](anh-3)\n![z](anh-1)\n', 2), 'a\nb\n![y](anh-2)\n![z](anh-1)\n');
  assert.deepEqual(checkImages({ anh: [{ tai_len: 'tai-ab12cd34.jpg', alt: 'Xe tay ga trước cửa nhà' }] }, ''), []);
  assert.equal(checkImages({ anh: [{ tai_len: '../x.jpg', alt: 'Xe tay ga trước cửa nhà' }] }, '').length, 1);
});

// ---------- Số liệu ----------
const XANG = JSON.parse(read('data/xang.json')), LICH = JSON.parse(read('data/lich-su-xang.json')), XE = JSON.parse(read('data/xe.json'));
test('sửa giá xăng: kỳ mới đẩy kỳ cũ thành kỳ trước, ghi lịch sử; cùng kỳ thì sửa tại chỗ; chặn số và nguồn sai', () => {
  const url = 'https://www.petrolimex.com.vn/ndi/thong-cao-bao-chi/vi-du.html';
  // Ngày lấy theo dữ liệu thật (kỳ mới = 1 ngày sau kỳ đang có), để việc tự cập nhật giá xăng không làm hỏng test
  const day = (n) => new Date(Date.parse(XANG.ron95.effective.slice(0, 10)) + n * 864e5).toISOString().slice(0, 10);
  const NOW = day(1), NEW = `${NOW}T15:00`, LATER = `${day(10)}T15:00`;
  const r = editXang(XANG, LICH, { price: 19000, effective: NEW, url }, NOW);
  assert.equal(r.xang.ron95.price, 19000);
  assert.equal(r.xang.ron95.previous.price, XANG.ron95.price);
  assert.deepEqual(r.xang.ron95.source, { name: 'Petrolimex', url, accessed: NOW });
  assert.equal(r.lich.items[0].effective, NEW);
  assert.equal(r.lich.items.length, LICH.items.length + 1);
  const same = editXang(XANG, LICH, { price: 18700, effective: XANG.ron95.effective, url }, NOW);
  assert.deepEqual(same.xang.ron95.previous, XANG.ron95.previous);
  assert.equal(same.lich.items.length, LICH.items.length);
  assert.equal(same.lich.items[0].price, 18700);
  assert.equal(same.lich.items[0].priceRegion2, undefined, 'sửa tay chỉ có vùng 1');
  assert.equal(same.lich.items[0].dau, LICH.items[0].dau, 'sửa giá xăng không đụng giá dầu');
  assert.ok(editXang(XANG, LICH, { price: 1873, effective: NEW, url }, NOW).errors);
  assert.ok(editXang(XANG, LICH, { price: 19000, effective: NEW, url: 'http://x' }, NOW).errors);
  assert.ok(editXang(XANG, LICH, { price: 19000, effective: LATER, url }, NOW).errors, 'ngày tương lai');
  // Giá dầu: nhập thì sửa kèm, bỏ trống thì giữ nguyên
  const co = { ...XANG, dau: { price: 22000, priceRegion2: 22440, effective: XANG.ron95.effective, source: XANG.ron95.source } };
  const d = editXang(co, LICH, { price: 19000, dau: 22500, effective: NEW, url }, NOW).xang.dau;
  assert.deepEqual([d.price, d.priceRegion2, d.previous.price, d.effective], [22500, undefined, 22000, NEW]);
  assert.deepEqual(editXang(co, LICH, { price: 19000, effective: NEW, url }, NOW).xang.dau, co.dau);
  assert.ok(editXang(co, LICH, { price: 19000, dau: 225, effective: NEW, url }, NOW).errors);
});

test('sửa giá xe: tính lại khoảng giá từ phiên bản, ghi nguồn + ngày tra, dữ liệu vẫn hợp lệ', () => {
  const v = XE.models.find((m) => m.slug === 'vision');
  const vals = v.versions.map((x) => x.price + 100000);
  const r = editXe(XE, { slug: 'vision', versions: vals, url: v.sources[0].url }, '2026-12-20');
  const nv = r.xe.models.find((m) => m.slug === 'vision');
  assert.deepEqual(nv.price.min, Math.min(...vals));
  assert.equal(nv.sources[0].accessed, '2026-12-20');
  assert.equal(r.xe.updated, '2026-12-20');
  assert.equal(r.xe.models.length, XE.models.length);
  const add = editXe(XE, { slug: 'vision', versions: vals, url: 'https://dai-ly.vn/gia-vision', sourceName: 'Đại lý A' }, '2026-12-20');
  assert.deepEqual(add.xe.models.find((m) => m.slug === 'vision').sources.at(-1), { name: 'Đại lý A', url: 'https://dai-ly.vn/gia-vision', accessed: '2026-12-20' });
  assert.ok(editXe(XE, { slug: 'vision', versions: [1], url: v.sources[0].url }, '2026-12-20').errors);
  assert.ok(editXe(XE, { slug: 'khong-co', versions: [], url: v.sources[0].url }, '2026-12-20').errors);
});

test('số liệu qua API: lưu là 1 commit đúng tệp, định dạng JSON như cũ; sha cũ thì 409; hoàn tác lần sửa gần nhất', async () => {
  const d = await call('data');
  assert.equal(d.status, 200, JSON.stringify(d.data));
  assert.equal(d.data.xe.models.length, XE.models.length);
  assert.equal((await call('data', { method: 'POST', body: { kind: 'xe', sha: 'cu', slug: 'vision' } })).status, 409);
  assert.equal((await call('data', { method: 'POST', body: { kind: 'khac' } })).status, 400);
  const v = XE.models.find((m) => m.slug === 'vision');
  const r = await call('data', { method: 'POST', body: { kind: 'xe', sha: d.data.xe.sha, slug: 'vision', versions: v.versions.map((x) => x.price), url: v.sources[0].url } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.match(lastCommit().message, /^Sửa giá xe: Honda Vision/);
  const out = fileText('data/xe.json');
  assert.equal(out, `${JSON.stringify(JSON.parse(out), null, 2)}\n`);
  const undo = await call('data/undo', { method: 'POST', body: { commit: repo.head } });
  assert.equal(undo.status, 200, JSON.stringify(undo.data));
  assert.equal(fileText('data/xe.json'), read('data/xe.json').toString());
  assert.match(lastCommit().message, /^Hoàn tác: Sửa giá xe/);
});

test('cảnh báo: giá xăng lâu chưa đổi, việc cập nhật lỗi 2 lần liền, nguồn xe cũ', () => {
  const base = { xang: XANG, xe: XE, runs: { xang: [], xe: [] } };
  assert.deepEqual(warnings(base, XANG.ron95.effective.slice(0, 10)).filter((w) => w.area === 'xang'), []);
  const later = (n) => new Date(Date.parse(XANG.ron95.effective.slice(0, 10)) + n * 864e5).toISOString().slice(0, 10);
  assert.equal(warnings(base, later(STALE.xangWarn + 1)).find((w) => w.area === 'xang').level, 'warning');
  assert.equal(warnings(base, later(STALE.xangDanger + 1)).find((w) => w.area === 'xang').level, 'danger');
  const fail = { status: 'completed', conclusion: 'failure', html_url: 'u' };
  assert.ok(warnings({ ...base, runs: { xang: [fail, fail], xe: [] } }, XANG.ron95.effective.slice(0, 10)).some((w) => /lỗi 2 lần liền/.test(w.text)));
  assert.ok(!warnings({ ...base, runs: { xang: [fail, { ...fail, conclusion: 'success' }], xe: [] } }, XANG.ron95.effective.slice(0, 10)).some((w) => /lỗi 2 lần/.test(w.text)));
});

// ---------- Trợ lý ----------
test('trợ lý: đọc lượt hỏi hôm nay, 👍/👎 14 ngày, chi tiết 👎; “Đã xử lý” xoá khóa', async () => {
  const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const id = '11111111-2222-4333-8444-555555555555';
  const kvm = new Map([[`rl:${day}:tong`, '12'], [`fb:${day}:up`, '3'], [`fb:${day}:down`, '1'], [`fb:chi-tiet:${id}`, JSON.stringify({ q: 'Hỏi', a: 'Đáp' })]]);
  const KV = {
    get: async (k, t) => (kvm.has(k) ? (t === 'json' ? JSON.parse(kvm.get(k)) : kvm.get(k)) : null),
    list: async ({ prefix }) => ({ keys: [...kvm.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name, expiration: Math.floor(Date.now() / 1000) + 80 * 86400 })) }),
    delete: async (k) => { kvm.delete(k); },
  };
  const r = await call('tro-ly', { e: env({ CHAT_KV: KV, GEMINI_API_KEY: 'x' }) });
  assert.equal(r.status, 200);
  assert.equal(r.data.used, 12);
  assert.deepEqual(r.data.feedback[0], { day, up: 3, down: 1 });
  assert.equal(r.data.feedback.length, 14);
  assert.deepEqual(r.data.details.map((x) => [x.id, x.q, x.a]), [[id, 'Hỏi', 'Đáp']]);
  assert.equal(r.data.providers[0].name, 'Gemini');
  assert.equal(JSON.stringify(r.data).includes('"x"'), false, 'không lộ khóa');
  assert.equal((await call('tro-ly/xong', { method: 'POST', body: { id: '../rl' }, e: env({ CHAT_KV: KV }) })).status, 400);
  assert.equal((await call('tro-ly/xong', { method: 'POST', body: { id }, e: env({ CHAT_KV: KV }) })).status, 200);
  assert.equal(kvm.has(`fb:chi-tiet:${id}`), false);
  assert.equal((await call('tro-ly', { e: env({ CHAT_KV: null }) })).data.kv, false);
});

// ---------- Danh sách bài tính sẵn lúc build ----------
test('danh sách bài: dùng bản tóm tắt lúc build, chỉ đọc lại bài đã đổi sau bản build', async () => {
  const t = treeOf('main');
  const blog = [...t].filter(([f]) => f.startsWith('content/blog/') && f.endsWith('.md'));
  const built = Object.fromEntries(blog.map(([f, s]) => { const slug = f.slice(13, -3); return [slug, { sha: s, ...summarize(fileText(f), slug, M), title: `TÓM TẮT ${slug}` }]; }));
  const e = env({ ASSETS: { fetch: async () => Response.json({ ...META, posts: built }) } });
  const r1 = await call('posts', { e });
  assert.equal(r1.status, 200);
  assert.equal(r1.data.posts.length, blog.length);
  assert.ok(r1.data.posts.every((p) => p.title.startsWith('TÓM TẮT') && !p.fresh), 'không bài nào phải đọc lại');
  assert.equal(calls.filter((c) => c.url.endsWith('/graphql')).length, 1, 'chỉ một lần gọi danh sách, không tải nội dung');
  // Sửa một bài sau bản build → chỉ bài đó được đọc lại và kiểm tra
  const [f0, s0] = blog[0];
  const c = Buffer.from(Buffer.from(repo.blobs.get(s0), 'base64').toString().replace(/^title: .*$/m, 'title: Tiêu đề mới sau build')).toString('base64');
  repo.blobs.set(blobSha(c), c); t.set(f0, blobSha(c));
  resetMetaCache(); calls = [];
  const r2 = await call('posts', { e });
  const fresh = r2.data.posts.filter((p) => p.fresh);
  assert.deepEqual(fresh.map((p) => p.title), ['Tiêu đề mới sau build']);
  const q = calls.filter((x) => x.url.endsWith('/graphql'));
  assert.equal(q.length, 2);
  assert.equal((q[1].body.query.match(/: object\(/g) || []).length, 1, 'chỉ tải nội dung một bài');
  // Cờ nhắc việc tính từ bản tóm tắt
  const sample = r2.data.posts.find((p) => !p.fresh);
  assert.ok(Array.isArray(sample.flags) && Array.isArray(sample.errors));
});

// ---------- Hạn token GitHub ----------
test('token GitHub: đọc ngày hết hạn từ header GitHub, báo khi token hỏng', async () => {
  assert.equal(parseTokenExpiry('2027-01-31 00:00:00 UTC'), '2027-01-31T00:00:00.000Z');
  assert.equal(parseTokenExpiry('2027-01-31 07:00:00 +0700'), '2027-01-31T00:00:00.000Z');
  assert.equal(parseTokenExpiry('2027-01-31 07:00:00 -07:00'), '2027-01-31T14:00:00.000Z');
  assert.equal(parseTokenExpiry(''), null);
  assert.equal(parseTokenExpiry('rác'), null);
  let r = await call('me');
  assert.deepEqual(r.data.token, { ok: true, expires: '2027-01-31T00:00:00.000Z' });
  tokenHeader = '';
  r = await call('me');
  assert.deepEqual(r.data.token, { ok: true, expires: null }, 'token không đặt hạn');
  const f = globalThis.fetch;
  globalThis.fetch = async (url, init) => (String(url) === 'https://api.github.com/repos/LeeKhaa/nuoixe' ? Response.json({ message: 'Bad credentials' }, { status: 401 }) : f(url, init));
  r = await call('me');
  globalThis.fetch = f;
  assert.equal(r.data.token.ok, false);
  assert.equal(r.data.token.status, 401);
  assert.equal((await call('me', { e: env({ GH_TOKEN: '' }) })).data.token, null);
});

// ---------- Bảng phí, mức phạt, giá điện ----------
const T = (f) => read(f).toString();
test('bảng số liệu: đọc được mọi số kèm vị trí, ghi lại không đổi gì ngoài số được sửa', () => {
  for (const p of TABLE_PATHS) {
    const text = T(p);
    const { data, nodes } = scan(text);
    assert.deepEqual(data, JSON.parse(text), p);
    const recs = editableFields(data);
    assert.ok(recs.length > 0, p);
    for (const f of recs.flatMap((r) => r.fields)) assert.equal(Number(text.slice(nodes[JSON.stringify(f.path)].start, nodes[JSON.stringify(f.path)].end)), f.value);
    assert.deepEqual(checkTable(data), [], `bảng đang dùng phải hợp lệ: ${p}`);
  }
  assert.ok(!editableFields(JSON.parse(T('data/dien.json'))).some((r) => r.fields.some((f) => f.key === 'defaultKwh')), 'số ví dụ không sửa');
});

test('bảng số liệu: sửa giữ nguyên cách viết tệp, đổi nguồn và ngày cập nhật', () => {
  const text = T('data/phat-xe-may.json');
  const recs = editableFields(JSON.parse(text));
  const r0 = recs[0];
  const [fMin] = r0.fields;
  const r = editTable(text, [{ path: fMin.path, value: fMin.value + 100000 }], { url: 'https://vi-du.vn/nghi-dinh-moi', today: '2026-12-11', title: 'Mức phạt' });
  assert.ok(!r.errors, JSON.stringify(r.errors));
  const a = text.split('\n'), b = r.text.split('\n');
  const changed = a.map((x, i) => (x !== b[i] ? i : -1)).filter((i) => i >= 0);
  assert.equal(a.length, b.length);
  assert.equal(changed.length, 2, 'chỉ đổi dòng ngày cập nhật và dòng có số');
  assert.match(b[changed[0]], /"updated": "2026-12-11"/);
  assert.equal(JSON.parse(r.text).items[0].min, fMin.value + 100000);
  assert.match(r.message, /^Sửa số liệu: Mức phạt \(1 số\)/);
  assert.equal(r.notes.length, 1, 'bảng phạt không có mục nguồn: báo link chỉ ghi trong commit');
  // Mức phạt từ > mức phạt đến: chặn
  assert.match(editTable(text, [{ path: fMin.path, value: 99e6 }], { url: 'https://vi-du.vn', today: '2026-12-11', title: 'x' }).errors[0], /mức phạt từ lớn hơn/);
  // Số lẻ ở ô số nguyên, số âm, tỷ lệ > 1, thiếu link, không đổi gì
  assert.match(editTable(text, [{ path: fMin.path, value: 1.5 }], { url: 'https://vi-du.vn', today: 'x', title: 'x' }).errors[0], /số nguyên/);
  assert.match(editTable(text, [{ path: fMin.path, value: -1 }], { url: 'https://vi-du.vn', today: 'x', title: 'x' }).errors[0], /không âm/);
  assert.match(editTable(text, [{ path: fMin.path, value: 1 }], { url: 'http://vi-du.vn', today: 'x', title: 'x' }).errors[0], /https/);
  assert.match(editTable(text, [{ path: fMin.path, value: fMin.value }], { url: 'https://vi-du.vn', today: 'x', title: 'x' }).errors[0], /Chưa đổi/);
  assert.match(editTable(text, [{ path: ['decree', 'name'], value: 1 }], { url: 'https://vi-du.vn', today: 'x', title: 'x' }).errors[0], /không sửa được/);
  const lp = T('data/phi-lan-banh.json');
  assert.match(editTable(lp, [{ path: ['truocBa', 'rate'], value: 2 }], { url: 'https://vi-du.vn', today: 'x', title: 'x' }).errors[0], /tỷ lệ/);
  // Bậc phải tăng dần
  assert.match(editTable(lp, [{ path: ['bienSo', 'areas', 'kv1', 'tiers', 0, 'upTo'], value: 5e7 }], { url: 'https://vi-du.vn', today: 'x', title: 'x' }).errors[0], /tăng dần/);
  // Nguồn là bài báo: link mới thay link cũ; link trùng: chỉ cập nhật ngày tra
  const r2 = editTable(lp, [{ path: ['truocBa', 'rate'], value: 0.025 }], { url: 'https://vi-du.vn/a', sourceName: 'Báo Ví Dụ', today: '2026-12-11', title: 'x' });
  assert.deepEqual(JSON.parse(r2.text).truocBa.source, { name: 'Báo Ví Dụ', url: 'https://vi-du.vn/a', accessed: '2026-12-11' });
  const old = JSON.parse(lp).bienSo.source;
  const r3 = editTable(lp, [{ path: ['baoHiem', 'fee'], value: 70000 }, { path: ['bienSo', 'areas', 'kv2', 'tiers', 0, 'fee'], value: 150000 }], { url: old.url, today: '2026-12-11', title: 'x' });
  const d3 = JSON.parse(r3.text);
  assert.deepEqual(d3.bienSo.source, { ...old, accessed: '2026-12-11' });
  assert.equal(d3.baoHiem.fee, 70000);
  // Danh sách nguồn (giá điện): link mới được thêm vào cuối, đúng thụt lề
  const dn = T('data/dien.json');
  const r4 = editTable(dn, [{ path: ['tiers', 0, 'price'], value: 1950 }], { url: 'https://evn.com.vn/bieu-gia', sourceName: 'EVN', today: '2026-12-11', title: 'x' });
  const d4 = JSON.parse(r4.text);
  assert.deepEqual(d4.sources.at(-1), { name: 'EVN', url: 'https://evn.com.vn/bieu-gia', accessed: '2026-12-11' });
  assert.match(r4.text, /\n    \{ "name": "EVN", "url": "https:\/\/evn\.com\.vn\/bieu-gia", "accessed": "2026-12-11" \}\n  \]/);
  // Nguồn là văn bản pháp luật: giữ nguyên
  const lt = T('data/le-phi-thi-bang-lai.json');
  const r5 = editTable(lt, [{ path: ['moto', 'items', 0, 'vnd'], value: 65000 }], { url: 'https://vi-du.vn', today: '2026-12-11', title: 'x' });
  assert.deepEqual(JSON.parse(r5.text).source, JSON.parse(lt).source);
  assert.match(r5.notes[0], /văn bản gốc/);
});

test('bảng số liệu qua API: đọc, lưu một commit chỉ một tệp, hoàn tác', async () => {
  const g = await call('data/bang?id=dien');
  assert.equal(g.status, 200, JSON.stringify(g.data));
  assert.equal(g.data.path, 'data/dien.json');
  const f = g.data.records[0].fields.find((x) => x.key === 'price');
  assert.equal((await call('data/bang', { method: 'POST', body: { id: 'dien', sha: 'cu', url: 'https://evn.com.vn', changes: [{ path: f.path, value: 2000 }] } })).status, 409);
  assert.equal((await call('data/bang', { method: 'POST', body: { id: 'khong-co', changes: [] } })).status, 404);
  const bad = await call('data/bang', { method: 'POST', body: { id: 'dien', sha: g.data.sha, url: 'https://evn.com.vn', changes: [{ path: f.path, value: -5 }] } });
  assert.equal(bad.status, 422);
  assert.equal(repo.head, 'c0');
  const before = fileText('data/dien.json');
  const r = await call('data/bang', { method: 'POST', body: { id: 'dien', sha: g.data.sha, url: 'https://evn.com.vn/gia', sourceName: 'EVN', changes: [{ path: f.path, value: 2000 }] } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(JSON.parse(fileText('data/dien.json')).tiers[0].price, 2000);
  assert.match(lastCommit().message, /^Sửa số liệu: Giá điện sinh hoạt[^\n]*\(1 số\)\n\n- Bậc 1 · Giá \(đ\): 1\.901 → 2\.000/);
  assert.match(lastCommit().message, /Nguồn: https:\/\/evn\.com\.vn\/gia$/);
  const u = await call('data/undo', { method: 'POST', body: { commit: repo.head } });
  assert.equal(u.status, 200, JSON.stringify(u.data));
  assert.equal(fileText('data/dien.json'), before);
  assert.match(lastCommit().message, /^Hoàn tác: Sửa số liệu: Giá điện/);
});

// ---------- Giai đoạn 2: bản dựng, 301, hẹn giờ, kế hoạch ----------
const flow = await import('../worker/admin-flow.js');
const { checkRedirects } = await import('../scripts/build.js');
const memKV = (init = {}) => {
  const kvm = new Map(Object.entries(init).map(([k, v]) => [k, JSON.stringify(v)]));
  return { kvm, get: async (k, t) => (kvm.has(k) ? (t === 'json' ? JSON.parse(kvm.get(k)) : kvm.get(k)) : null), put: async (k, v) => { kvm.set(k, v); }, delete: async (k) => { kvm.delete(k); } };
};

test('301: thêm, gỡ, không chuyển 2 lần; build chặn chuyển hướng che trang hoặc trỏ trang không có', () => {
  const base = '# Chuyển hướng\n/blog/chuyen-muc /blog 301\n';
  const a = flow.addRedirect(base, '/blog/a', '/blog/b');
  assert.match(a, /^\/blog\/a \/blog\/b 301$/m);
  const b = flow.addRedirect(a, '/blog/b', '/nuoi-xe-may');
  assert.match(b, /^\/blog\/a \/nuoi-xe-may 301$/m, 'link cũ trỏ thẳng đích mới');
  assert.match(b, /^\/blog\/b \/nuoi-xe-may 301$/m);
  assert.equal(flow.addRedirect(b, '/blog/b', '/nuoi-xe-may'), b, 'thêm lại không nhân đôi');
  assert.ok(flow.hasRedirect(b, '/blog/a'));
  assert.equal(flow.removeRedirect(flow.removeRedirect(b, '/blog/a'), '/blog/b'), base, 'gỡ hết thì tệp như cũ');
  assert.equal(flow.hubPathOf({ category: 'tra-gop' }, M), '/mua-xe-tra-gop');
  assert.equal(flow.hubPathOf({ category: 'chon-xe', cum: 'luat-xe-may' }, M), '/luat-xe-may');
  assert.equal(flow.hubPathOf({}, M), '/blog');
  const paths = new Set(['/blog', '/blog/co', '/nuoi-xe-may']);
  assert.deepEqual(checkRedirects('/blog/cu /nuoi-xe-may 301\n# x\n', paths), []);
  assert.equal(checkRedirects('/blog/co /blog 301\n', paths).length, 1, 'che trang đang có');
  assert.equal(checkRedirects('/blog/cu /khong-co 301\n', paths).length, 1, 'đích không có');
  // Tệp thật đang đúng
  assert.deepEqual(checkRedirects(read('public/_redirects').toString(), new Set(routes.map((r) => r.path))), []);
});

test('bài mới trùng đường dẫn bài đã xoá: gỡ dòng 301 cùng commit', async () => {
  const t = treeOf('main');
  const c = Buffer.from(`${read('public/_redirects')}\n/blog/bai-moi-tinh /blog 301\n`).toString('base64');
  repo.blobs.set(blobSha(c), c); t.set('public/_redirects', blobSha(c));
  const r = await call('post', { method: 'PUT', body: { action: 'draft', newSlug: 'bai-moi-tinh', post: { title: 'Bài mới tinh để thử đường dẫn đã xoá', body: 'Nội dung bài thử đủ dài để qua kiểm tra đoạn mở đầu: người đọc cần biết chi phí, cách tính và nguồn số liệu rõ ràng.' } } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(fileText('content/blog/bai-moi-tinh.md'));
  assert.doesNotMatch(fileText('public/_redirects'), /bai-moi-tinh/);
  assert.equal(r.data.sha, treeOf('main').get('content/blog/bai-moi-tinh.md'));
});

test('bản dựng: tình trạng ok / đang dựng / lỗi, web đang chạy bản nào, chậm mấy thay đổi', async () => {
  const head = { sha: 'abc1234def', commit: { message: 'Sửa bài: A\n\nchi tiết', author: { date: '2026-12-12T00:00:00Z' } }, html_url: 'u' };
  const ok = flow.buildState(head, [{ name: 'test', status: 'completed', conclusion: 'success' }], 'abc1234def', null);
  assert.equal(ok.state, 'ok'); assert.equal(ok.onWeb, true); assert.equal(ok.behind, 0);
  assert.equal(flow.buildState(head, [{ name: 'Workers Builds: nuoixe', status: 'in_progress' }], 'zzz9999', null).state, 'building');
  const bad = flow.buildState(head, [{ name: 'Workers Builds: nuoixe', status: 'completed', conclusion: 'failure', details_url: 'd', output: { title: 'Build failed', summary: 'x'.repeat(900) } }], 'fff0000', { ahead_by: 3, base_commit: { commit: { message: 'Bản cũ', author: { date: 'd0' } } } });
  assert.equal(bad.state, 'failed'); assert.equal(bad.onWeb, false); assert.equal(bad.behind, 3);
  assert.equal(bad.failed[0].title, 'Build failed'); assert.ok(bad.failed[0].summary.length <= 400);
  assert.deepEqual(bad.live, { sha: 'fff0000', message: 'Bản cũ', at: 'd0' });
  assert.equal(bad.head.message, 'Sửa bài: A');
  // Qua API: tạo một commit, check của nó lỗi, web vẫn chạy bản gốc
  await call('post', { method: 'PUT', body: { action: 'draft', newSlug: 'bai-thu-ban-dung', post: { title: 'Bài thử bản dựng lỗi trong trang quản trị', body: 'Nội dung bài thử đủ dài để qua kiểm tra đoạn mở đầu: người đọc cần biết chi phí, cách tính và nguồn số liệu rõ ràng.' } } });
  repo.checks = [{ name: 'Workers Builds: nuoixe', status: 'completed', conclusion: 'failure', details_url: 'https://dash', output: { title: 'Build failed' } }];
  const assets = { fetch: async (rq) => (String(rq.url).endsWith('/ban-dung.txt') ? new Response('c0'.padEnd(40, '0')) : Response.json(META)) };
  const r = await call('build', { e: env({ ASSETS: assets }) });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.state, 'failed');
  assert.equal(r.data.failed[0].url, 'https://dash');
  assert.equal(r.data.behind, 2);
  assert.equal(r.data.live.message, 'Bản đang chạy');
});

test('hẹn giờ đăng: kiểm tra giờ, chặn bài chưa đạt, tới giờ thì cron đăng và bỏ lịch', async () => {
  const now = Date.parse('2026-12-12T03:00:00Z'); // 10:00 giờ VN
  assert.match(flow.checkAt('2026-12-12T10:02', now), /5 phút/);
  assert.match(flow.checkAt('2027-06-01T08:00', now), /90 ngày/);
  assert.match(flow.checkAt('12/12/2026 8:00', now), /không hợp lệ/);
  assert.equal(flow.checkAt('2026-12-13T08:00', now), null);
  assert.deepEqual(flow.dueSlugs({ a: { at: '2026-12-12T09:59' }, b: { at: '2026-12-12T10:01' }, c: { at: '2026-12-12T09:00', error: 'x' } }, now), ['a']);

  // Bài nháp đạt chuẩn: lấy một bài thật, đổi đường dẫn, để nháp
  const { Document, parseDocument } = await import('yaml');
  const parts = splitPost(read('content/blog/xe-may-cho-nu.md').toString());
  const fm = parseDocument(parts.front); fm.delete('anh'); fm.set('draft', true);
  const src = `---\n${fm.toString()}---\n${parts.body.replace(/^\n/, '')}`;
  const c = Buffer.from(src).toString('base64'); repo.blobs.set(blobSha(c), c); treeOf('main').set('content/blog/bai-hen-gio.md', blobSha(c));
  const KV = memKV();
  const e = env({ CHAT_KV: KV });
  const later = new Date(Date.now() + 2 * 86400e3 + 7 * 3600e3).toISOString().slice(0, 16);
  assert.equal((await call('schedule', { method: 'POST', body: { slug: FIXTURE, at: later }, e })).status, 422, 'bài nháp chưa đạt');
  assert.equal((await call('schedule', { method: 'POST', body: { slug: 'xe-may-cho-nu', at: later }, e })).status, 409, 'bài đã đăng');
  const r = await call('schedule', { method: 'POST', body: { slug: 'bai-hen-gio', at: later }, e });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.items['bai-hen-gio'].at, later);
  assert.equal(r.data.items['bai-hen-gio'].by, 'chu@vi-du.vn');
  assert.equal((await call('schedule', { e })).data.items['bai-hen-gio'].at, later);
  // Chưa tới giờ: cron không làm gì
  const head0 = repo.head;
  assert.deepEqual(await publishScheduled(new Date(), e), []);
  assert.equal(repo.head, head0);
  // Tới giờ: một commit đăng bài, bỏ khỏi lịch
  const out = await publishScheduled(new Date(Date.parse(`${later}:00+07:00`) + 60e3), e);
  assert.deepEqual(out, [{ slug: 'bai-hen-gio', result: 'đã đăng' }]);
  assert.match(lastCommit().message, /^Đăng bài theo lịch: /);
  assert.doesNotMatch(fileText('content/blog/bai-hen-gio.md'), /^draft:/m);
  assert.deepEqual(JSON.parse(KV.kvm.get('hen-dang')), {});
  // Huỷ hẹn
  await KV.put('hen-dang', JSON.stringify({ [FIXTURE]: { at: later } }));
  assert.deepEqual((await call('schedule/cancel', { method: 'POST', body: { slug: FIXTURE }, e })).data.items, {});
  // Không có KV thì báo rõ
  assert.equal((await call('schedule', { e: env({ CHAT_KV: null }) })).status, 503);
});

test('kế hoạch bài: thêm, chặn trùng, đổi trạng thái, ghi chú, xoá; lưu KV', async () => {
  let items = [];
  const add = (o) => { const r = flow.planApply(items, { op: 'add', ...o }); if (!r.error) items = r.items; return r; };
  assert.ok(add({ text: 'ab' }).error, 'quá ngắn');
  assert.ok(!add({ text: 'xe ga nào ít hao xăng', kind: 'seo', slug: 'top-xe', stats: { position: 12.4, impressions: 460, clicks: 0 } }).error);
  assert.ok(add({ text: 'Xe ga nào ít hao xăng' }).error, 'trùng việc đang mở');
  assert.ok(!add({ text: 'Bài: chi phí nuôi Vision 1 năm', slug: '../x' }).error);
  assert.equal(items[0].slug, '', 'slug sai bị bỏ');
  assert.equal(items[1].kind, 'seo'); assert.equal(items[1].stats.position, 12.4);
  const id = items[1].id;
  assert.ok(flow.planApply(items, { op: 'update', id, status: 'xyz' }).error);
  items = flow.planApply(items, { op: 'update', id, status: 'xong', note: '  đã thêm đoạn so sánh  ' }).items;
  assert.equal(items[1].status, 'xong'); assert.equal(items[1].note, 'đã thêm đoạn so sánh');
  assert.ok(!add({ text: 'xe ga nào ít hao xăng' }).error, 'việc cũ đã xong thì thêm lại được');
  assert.ok(flow.planApply(items, { op: 'remove', id: 'khong-co' }).error);
  assert.equal(flow.planApply(items, { op: 'remove', id }).items.length, items.length - 1);
  // Qua API
  const KV = memKV();
  const e = env({ CHAT_KV: KV, GH_TOKEN: '' });
  const r = await call('plan', { method: 'POST', body: { op: 'add', text: 'Viết bài thay nhớt xe ga bao lâu một lần' }, e });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(JSON.parse(KV.kvm.get('ke-hoach')).length, 1);
  assert.equal((await call('plan', { e })).data.items[0].status, 'can-lam');
  assert.equal((await call('plan', { method: 'POST', body: { op: 'nope' }, e })).status, 400);
  assert.equal((await call('plan', { e: env({ CHAT_KV: null }) })).status, 503);
});

// ---------- Giai đoạn 3: lượt dùng, chuyển hướng link 404, sao lưu ----------
test('lượt dùng: đọc số từ Durable Object; thêm chuyển hướng cho link 404 vào _redirects (mục riêng) và quên link đó', async () => {
  const seen = [];
  const SO_LIEU = { idFromName: () => 'chinh', get: () => ({ fetch: async (u, init) => {
    seen.push(String(u));
    if (String(u).includes('/doc')) return Response.json({ ev: [{ day: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), name: 'xem:chi-phi-nuoi-xe', n: 3 }], nf: [{ path: '/blog/cu-xyz', ref: 'google.com', n: 2, last: '2999-01-01' }] });
    return new Response(null, { status: 204 });
  } }) };
  const e = env({ SO_LIEU });
  const u = await call('luot-dung?days=7', { e });
  assert.equal(u.status, 200);
  assert.equal(u.data.items[0].xem, 3);
  assert.equal(u.data.notFound[0].path, '/blog/cu-xyz');
  assert.equal((await call('luot-dung', { e: env() })).status, 503, 'chưa gắn bộ đếm');

  assert.equal((await call('redirect', { method: 'POST', body: { from: '/chi-phi-nuoi-xe', to: '/blog' }, e })).status, 409, 'đang có trang');
  assert.equal((await call('redirect', { method: 'POST', body: { from: '/blog/cu-xyz', to: '/khong-co-trang' }, e })).status, 400, 'đích không có');
  assert.equal((await call('redirect', { method: 'POST', body: { from: 'https://x.vn/a', to: '/blog' }, e })).status, 400);
  const r = await call('redirect', { method: 'POST', body: { from: '/blog/cu-xyz', to: '/chi-phi-nuoi-xe' }, e });
  assert.equal(r.status, 200);
  const text = fileText('public/_redirects');
  assert.match(text, new RegExp(`${flow.MARK_404.replace(/[()]/g, '\\$&')}\\n/blog/cu-xyz /chi-phi-nuoi-xe 301`));
  assert.match(lastCommit().message, /Chuyển hướng link lỗi 404: \/blog\/cu-xyz → \/chi-phi-nuoi-xe/);
  assert.ok(seen.some((x) => x.endsWith('/quen-404')));
  assert.deepEqual(checkRedirects(text, new Set(routes.map((x) => x.path))), [], 'build vẫn chạy được');
  const again = await call('redirect', { method: 'POST', body: { from: '/blog/cu-xyz', to: '/chi-phi-nuoi-xe' }, e });
  assert.equal(again.data.unchanged, true);
});

test('sao lưu: liệt kê, tải một bản, khôi phục (bản hiện tại được lưu trước)', async () => {
  const kvm = new Map([['ke-hoach', '[{"id":"moi"}]'], ['sao-luu:ke-hoach:2026-12-01', '[{"id":"cu"}]'], ['sao-luu:ke-hoach:moi-nhat', '[{"id":"cu"}]']]);
  const CHAT_KV = { get: async (k) => kvm.get(k) ?? null, put: async (k, v) => { kvm.set(k, v); }, list: async ({ prefix }) => ({ keys: [...kvm.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
  const e = env({ CHAT_KV });
  const l = await call('backup', { e });
  assert.deepEqual(l.data.items, [{ key: 'ke-hoach', day: '2026-12-01' }]);
  assert.deepEqual((await call('backup?key=ke-hoach&day=2026-12-01', { e })).data.data, [{ id: 'cu' }]);
  assert.equal((await call('backup?key=chat&day=2026-12-01', { e })).status, 400);
  const r = await call('backup/restore', { method: 'POST', body: { key: 'ke-hoach', day: '2026-12-01' }, e });
  assert.equal(r.status, 200);
  assert.equal(kvm.get('ke-hoach'), '[{"id":"cu"}]');
  assert.ok([...kvm.entries()].some(([k, v]) => k.startsWith('sao-luu:ke-hoach:2') && k !== 'sao-luu:ke-hoach:2026-12-01' && v === '[{"id":"moi"}]'), 'bản trước khi khôi phục được giữ lại');
});
