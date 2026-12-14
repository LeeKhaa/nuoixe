import test from 'node:test';
import assert from 'node:assert/strict';
import { specKey, same } from '../scripts/anh-bai.js';
import { resolve, searchAll, fromPexels, fromPixabay, fromUrl, aiImage, commonsCredit, FREE } from '../scripts/anh-nguon.js';
import { imageSourceErrors } from '../app/models/blog.check.js';
import { photoCredits } from '../app/models/blog.rules.js';

const json = (body, ok = true, status = 200) => ({ ok, status, json: async () => body });
const PEX = { id: 42, width: 4000, height: 2667, url: 'https://www.pexels.com/photo/42/', photographer: 'Minh Anh', alt: 'scooter in rain', src: { original: 'https://images.pexels.com/42.jpeg' } };
const PIX = { id: 7, imageWidth: 1920, imageHeight: 1280, pageURL: 'https://pixabay.com/photos/7/', user: 'lan', tags: 'motorbike, street', largeImageURL: 'https://cdn.pixabay.com/7.jpg' };

test('khóa ảnh: ảnh cũ (Commons, tim) không bị tải lại; nguồn mới có khóa riêng', () => {
  assert.ok(same({ commons: 'File:A_b.jpg' }, { commons: 'File:A b.jpg' }));
  assert.ok(same({ tim: 'honda vision' }, { query: 'honda vision', chon: 1 }));
  assert.ok(same({ commons: 'File:Kim Ma.jpg' }, { commons: 'File:Kim Ma.jpg', query: 'Hanoi traffic', chon: 1 })); // tim: cũ đã ghim
  assert.ok(!same({ tim: 'honda vision', chon: 2 }, { query: 'honda vision', chon: 1 }));
  assert.ok(!same({ commons: 'File:A.jpg', cat: 'top' }, { commons: 'File:A.jpg' }));
  assert.ok(same({ tai_len: 'tai-ab.jpg' }, { tai_len: true, file: 'tai-ab.jpg' }));
  assert.equal(specKey({ pexels: 42 }), 'pexels:42');
  assert.equal(specKey({ ai: 'scooter at a gas station', seed: 3 }), 'ai:scooter at a gas station:3');
  assert.ok(same({ pexels: '42' }, { spec: 'pexels:42' }));
  assert.ok(!same({ pexels: '43' }, { spec: 'pexels:42' }));
});

test('ghi công từng nguồn gom được về dòng "Nguồn ảnh"', () => {
  const p = fromPexels(PEX), x = fromPixabay(PIX), u = fromUrl({ url: 'https://hondaxemay.com.vn/a.jpg', ghi_cong: 'Honda Việt Nam' });
  assert.equal(p.credit, 'Ảnh: Minh Anh · Pexels');
  assert.equal(p.key, 'pexels:42');
  assert.match(p.url, /w=1600/);
  assert.equal(x.credit, 'Ảnh: lan · Pixabay');
  assert.equal(u.credit, 'Ảnh: Honda Việt Nam');
  const html = photoCredits([{ credit: p.credit, source: p.source }, { credit: 'Ảnh minh họa tạo bằng AI', source: '' }]);
  assert.match(html, /Minh Anh · Pexels<\/a>; Ảnh minh họa tạo bằng AI$/);
  assert.throws(() => fromUrl({ url: 'https://x.vn/a.jpg' }), /ghi_cong/);
  assert.equal(commonsCredit({ extmetadata: { Artist: { value: '<a>Tu</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }).text, 'Ảnh: Tu · CC BY-SA 4.0 · Wikimedia Commons');
  assert.ok(FREE.test('CC BY-SA 4.0') && !FREE.test('All rights reserved'));
});

test('tìm: Pexels trước, Pixabay sau; thiếu key thì bỏ qua nguồn đó', async () => {
  process.env.PEXELS_API_KEY = 'k1'; process.env.PIXABAY_API_KEY = 'k2';
  const seen = [];
  const fetchFn = async (u, o) => {
    const url = String(u); seen.push(url);
    if (url.startsWith('https://api.pexels.com/v1/search')) { assert.equal(o.headers.authorization, 'k1'); return json({ photos: [PEX, { ...PEX, id: 1, width: 1000, height: 1500 }] }); }
    if (url.startsWith('https://pixabay.com/api/')) return json({ hits: [PIX] });
    if (url.startsWith('https://commons.wikimedia.org/')) return json({ query: { pages: [] } });
    throw new Error(url);
  };
  const all = await searchAll('motorbike rain', { fetchFn });
  assert.deepEqual(all.map((c) => c.key), ['pexels:42', 'pixabay:7']); // ảnh dọc bị loại
  const { img } = await resolve({ tim: 'motorbike rain', chon: 2 }, { fetchFn });
  assert.equal(img.key, 'pixabay:7');
  const only = await searchAll('x', { nguon: 'pixabay', fetchFn });
  assert.deepEqual(only.map((c) => c.nguon), ['pixabay']);
  delete process.env.PEXELS_API_KEY;
  const logs = [];
  const noKey = await searchAll('x', { fetchFn, log: (m) => logs.push(m) });
  assert.deepEqual(noKey.map((c) => c.key), ['pixabay:7']);
  assert.match(logs.join(), /PEXELS_API_KEY/);
  delete process.env.PIXABAY_API_KEY;
  await assert.rejects(resolve({ tim: 'x' }, { fetchFn }), /không ra ảnh/);
});

test('ảnh AI: Cloudflare trước, lỗi thì sang Gemini; không key nào thì báo rõ', async () => {
  const b64 = Buffer.from([0xff, 0xd8, 0xff]).toString('base64');
  process.env.CLOUDFLARE_ACCOUNT_ID = 'acc'; process.env.CLOUDFLARE_AI_TOKEN = 't';
  let body;
  const cf = async (u, o) => { assert.match(String(u), /accounts\/acc\/ai\/run\/@cf\//); body = JSON.parse(o.body); return json({ success: true, result: { image: b64 } }); };
  const r = await aiImage({ ai: 'a scooter parked at a Vietnamese gas station', seed: 5 }, cf);
  assert.equal(r.credit, 'Ảnh minh họa tạo bằng AI');
  assert.equal(r.key, 'ai:a scooter parked at a Vietnamese gas station:5');
  assert.equal(body.seed, undefined); // flux-1-schnell không nhận seed
  assert.match(body.prompt, /No text/);
  assert.deepEqual([...r.buf], [0xff, 0xd8, 0xff]);
  process.env.GEMINI_API_KEY = 'g';
  const gem = async (u) => (String(u).includes('cloudflare') ? json({ errors: ['quota'] }, false, 429)
    : json({ candidates: [{ content: { parts: [{ inlineData: { data: b64 } }] } }] }));
  assert.match((await aiImage({ ai: 'a scooter parked at a Vietnamese gas station' }, gem)).moTa, /gemini/);
  delete process.env.CLOUDFLARE_ACCOUNT_ID; delete process.env.CLOUDFLARE_AI_TOKEN; delete process.env.GEMINI_API_KEY;
  await assert.rejects(aiImage({ ai: 'a scooter parked at a Vietnamese gas station' }, cf), /CLOUDFLARE_ACCOUNT_ID.*GEMINI_API_KEY/);
});

test('kiểm phần đầu bài: mỗi ảnh đúng một nguồn hợp lệ', () => {
  assert.deepEqual(imageSourceErrors({ tim: 'scooter' }, 1), []);
  assert.deepEqual(imageSourceErrors({ pexels: 123 }, 1), []);
  assert.deepEqual(imageSourceErrors({ url: 'https://a.vn/x.jpg', ghi_cong: 'Yamaha Việt Nam' }, 1), []);
  assert.deepEqual(imageSourceErrors({ ai: 'a mechanic checking a scooter tire' }, 1), []);
  assert.match(imageSourceErrors({}, 1)[0], /đúng một/);
  assert.match(imageSourceErrors({ tim: 'a', pexels: 1 }, 2)[0], /ảnh 2/);
  assert.match(imageSourceErrors({ commons: 'Ten.jpg' }, 1)[0], /File:/);
  assert.match(imageSourceErrors({ pexels: 'abc' }, 1)[0], /id/);
  assert.match(imageSourceErrors({ url: 'https://a.vn/x.jpg' }, 1)[0], /ghi_cong/);
  assert.match(imageSourceErrors({ tim: 'a', nguon: 'google' }, 1)[0], /nguon/);
  assert.match(imageSourceErrors({ ai: 'xe' }, 1)[0], /20/);
});
