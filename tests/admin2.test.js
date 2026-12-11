// Trang quản trị giai đoạn 2: xoá / khôi phục bài, ảnh tải lên, sửa số liệu, trợ lý.
// GitHub giả lập trong bộ nhớ (Git Data API + contents), không gọi mạng thật.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { parse as parseYaml } from 'yaml';
import { admin, resetAccessCache, resetMetaCache, jpegSize, linkingFiles, analyse, gitSha } from '../worker/admin.js';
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
let repo, calls, failPatch;
const realFetch = globalThis.fetch;
function seed(paths) {
  const tree = new Map();
  for (const f of paths) { const c = read(f).toString('base64'); const sha = blobSha(c); repo.blobs.set(sha, c); tree.set(f, sha); }
  repo.trees.set('t0', tree); repo.commits.set('c0', { tree: 't0', parents: [], message: 'gốc' }); repo.head = 'c0';
}
// sha của blob như git thật (sha1 của "blob <độ dài>\0<nội dung>")
const blobSha = (b64) => { const b = Buffer.from(b64, 'base64'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${b.length}\0`), b])).digest('hex'); };
const treeOf = (ref) => repo.trees.get(repo.commits.get(ref === 'main' ? repo.head : ref).tree);
beforeEach(() => {
  resetAccessCache(); resetMetaCache();
  repo = { n: 1, blobs: new Map(), trees: new Map(), commits: new Map(), head: '' };
  calls = []; failPatch = false;
  const blog = fs.readdirSync(new URL('content/blog/', ROOT)).map((f) => `content/blog/${f}`);
  const cum = fs.readdirSync(new URL('content/cum/', ROOT)).map((f) => `content/cum/${f}`);
  const imgs = fs.readdirSync(new URL('public/img/blog/xe-may-cho-nu/', ROOT)).map((f) => `public/img/blog/xe-may-cho-nu/${f}`);
  seed([...blog, ...cum, ...imgs, 'data/xe.json', 'data/xang.json', 'data/lich-su-xang.json']);
  globalThis.fetch = async (url, init = {}) => {
    url = String(url);
    const method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method, body });
    if (url.endsWith('/cdn-cgi/access/certs')) return Response.json({ keys: [jwk] });
    if (url === 'https://api.github.com/graphql') {
      const t = treeOf('main');
      const ent = (dir) => ({ entries: [...t].filter(([f]) => f.startsWith(dir) && !f.slice(dir.length).includes('/')).map(([f, s]) => ({ name: f.slice(dir.length), object: { text: Buffer.from(repo.blobs.get(s), 'base64').toString() } })) });
      return Response.json({ data: { repository: { posts: ent('content/blog/'), cum: ent('content/cum/'), imgs: { entries: [] } } } });
    }
    const u = new URL(url);
    const path = u.pathname.replace('/repos/LeeKhaa/nuoixe', '');
    const ok = (d) => Response.json(d);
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
    const cm = path.match(/^\/commits\/([0-9a-z]+)$/);
    if (cm) { const c = repo.commits.get(cm[1]); return ok({ sha: cm[1], commit: { message: c.message, author: { name: 'x', date: '2026-12-11T00:00:00Z' } }, parents: c.parents.map((s) => ({ sha: s })), html_url: '' }); }
    if (path === '/commits') {
      const list = []; for (let c = repo.head; c && repo.commits.get(c).parents.length; c = repo.commits.get(c).parents[0]) list.push(c);
      return ok(list.map((s) => ({ sha: s, commit: { message: repo.commits.get(s).message, author: { name: 'x', date: '2026-12-11T00:00:00Z' } }, html_url: '' })));
    }
    if (path.startsWith('/actions/workflows/')) return ok({ workflow_runs: [] });
    const ct = path.match(/^\/contents\/(.+)$/);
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
  const list = await call('posts');
  assert.equal(list.data.deleted[0].slug, slug);
  const back = await call('restore', { method: 'POST', body: { commit: list.data.deleted[0].sha } });
  assert.equal(back.status, 200, JSON.stringify(back.data));
  assert.deepEqual([...treeOf('main')].filter(([f]) => f.includes(slug)).sort(), before.sort());
  assert.match(lastCommit().message, /^Khôi phục bài:/);
  assert.equal((await call('restore', { method: 'POST', body: { commit: list.data.deleted[0].sha } })).status, 409, 'đã có bài');
  assert.equal((await call('posts')).data.deleted.length, 0);
});

test('commit nhiều tệp: main vừa đổi thì báo 409, không ghi đè', async () => {
  failPatch = true;
  const r = await call('delete', { method: 'POST', body: { slug: 'chay-xe-nhu-nao-de-tiet-kiem-xang-2026' } });
  assert.equal(r.status, 409);
  assert.equal(repo.head, 'c0');
});

// ---------- Ảnh ----------
const JPG = read('public/img/blog/xe-may-cho-nu/1.jpg').toString('base64');
const WEBP = read('public/img/blog/xe-may-cho-nu/1-480.webp').toString('base64');
test('ảnh: đọc kích thước JPEG; chặn ảnh không phải JPEG, nhỏ, thiếu alt hay nguồn', async () => {
  assert.deepEqual(jpegSize(JPG), { width: 1200, height: 800 });
  assert.equal(jpegSize(WEBP), null);
  const base = { slug: 'chay-xe-nhu-nao-de-tiet-kiem-xang-2026', alt: 'Người lái xe tay ga đi đều ga trên phố', credit: 'Ảnh: Cẩm Nang Xe Việt', image: { jpg: JPG } };
  for (const bad of [{ alt: 'ngắn' }, { credit: '' }, { source: 'http://x.vn' }, { image: { jpg: WEBP } }]) {
    assert.equal((await call('image', { method: 'POST', body: { ...base, ...bad } })).status, 422, JSON.stringify(Object.keys(bad)));
  }
  assert.equal(repo.head, 'c0');
});

test('ảnh: tải lên ghi bài + anh.json + JPEG + WebP trong 1 commit; xoá ảnh bỏ tệp và dòng ảnh trong bài', async () => {
  const slug = 'xe-may-cho-nu';
  const old = fileText(`content/blog/${slug}.md`);
  const n0 = parseYaml(splitPost(old).front).anh.length;
  const r = await call('image', { method: 'POST', body: { slug, alt: 'Xe tay ga dựng trước cửa nhà phố', chu_thich: 'Ảnh minh hoạ', credit: 'Ảnh: Cẩm Nang Xe Việt', image: { jpg: JPG, webp: { 480: WEBP, 800: 'khong-phai-webp' } } } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const md = fileText(`content/blog/${slug}.md`);
  assert.equal(r.data.sha, await gitSha(md), 'sha trả về đúng sha git của bài');
  const front = parseYaml(splitPost(md).front);
  const entry = front.anh[n0];
  assert.match(entry.tai_len, /^tai-[0-9a-f]{8}\.jpg$/);
  assert.equal(splitPost(md).body, splitPost(old).body, 'nội dung bài giữ nguyên');
  const man = JSON.parse(fileText(`public/img/blog/${slug}/anh.json`));
  const item = man.items[n0];
  assert.deepEqual({ file: item.file, w: item.width, webp: item.webp, tai: item.tai_len }, { file: entry.tai_len, w: 1200, webp: [480], tai: true });
  assert.ok(fileText(`public/img/blog/${slug}/${item.file}`) !== null);
  assert.ok(treeOf('main').has(`public/img/blog/${slug}/${item.file.replace('.jpg', '-480.webp')}`));
  assert.ok(!treeOf('main').has(`public/img/blog/${slug}/${item.file.replace('.jpg', '-800.webp')}`));
  assert.deepEqual(checkImages(front, splitPost(md).body).filter((e) => /tai_len|commons/.test(e)), []);
  assert.deepEqual(analyse(md, slug, { ...M, images: { ...M.images, [slug]: man } }, { strict: true }).errors, []);

  // Xoá ảnh 2: dòng ![…](anh-2) mất, ảnh sau lùi số
  const r2 = await call('image/remove', { method: 'POST', body: { slug, n: 2, sha: r.data.sha } });
  assert.equal(r2.status, 200, JSON.stringify(r2.data));
  const md2 = fileText(`content/blog/${slug}.md`);
  assert.equal(parseYaml(splitPost(md2).front).anh.length, n0);
  assert.equal(splitPost(md2).body, dropImageRef(splitPost(old).body, 2));
  const man2 = JSON.parse(fileText(`public/img/blog/${slug}/anh.json`));
  assert.equal(man2.items.length, n0);
  assert.equal(man2.items[n0 - 1].file, item.file);
  assert.ok(!treeOf('main').has(`public/img/blog/${slug}/2.jpg`));
  assert.equal((await call('image/remove', { method: 'POST', body: { slug, n: 1, sha: 'cu' } })).status, 409);
});

test('ảnh: bài ghi ảnh mà chưa có tệp (Wikimedia chưa tải) thì không cho thêm', async () => {
  const slug = 'chay-xe-nhu-nao-de-tiet-kiem-xang-2026';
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
  const r = editXang(XANG, LICH, { price: 19000, priceRegion2: 19380, effective: '2026-12-11T15:00', url }, '2026-12-11');
  assert.equal(r.xang.ron95.price, 19000);
  assert.equal(r.xang.ron95.previous.price, XANG.ron95.price);
  assert.deepEqual(r.xang.ron95.source, { name: 'Petrolimex', url, accessed: '2026-12-11' });
  assert.equal(r.lich.items[0].effective, '2026-12-11T15:00');
  assert.equal(r.lich.items.length, LICH.items.length + 1);
  const same = editXang(XANG, LICH, { price: 18700, priceRegion2: '', effective: XANG.ron95.effective, url }, '2026-12-11');
  assert.deepEqual(same.xang.ron95.previous, XANG.ron95.previous);
  assert.equal(same.lich.items.length, LICH.items.length);
  assert.equal(same.lich.items[0].price, 18700);
  assert.ok(editXang(XANG, LICH, { price: 1873, effective: '2026-12-11T15:00', url }, '2026-12-11').errors);
  assert.ok(editXang(XANG, LICH, { price: 19000, effective: '2026-12-11T15:00', url: 'http://x' }, '2026-12-11').errors);
  assert.ok(editXang(XANG, LICH, { price: 19000, effective: '2026-12-20T15:00', url }, '2026-12-11').errors, 'ngày tương lai');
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
