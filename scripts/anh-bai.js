// Tải/tạo và cắt ảnh minh hoạ cho bài blog (chạy trong GitHub Actions: workflow "Ảnh bài viết").
//   node scripts/anh-bai.js [slug ...]     không ghi slug: mọi bài có anh: mà ảnh chưa tải hoặc đã đổi
// Phần đầu bài:  anh:  (mỗi ảnh đúng MỘT nguồn; nguồn và cách chọn: scripts/anh-nguon.js, quy trình: .claude/commands/dang-bai.md)
//                  - tim: "motorbike rain"         tìm Pexels → Pixabay → Commons, lấy ứng viên thứ chon: (mặc định 1); nguon: pexels|pixabay|commons để ép 1 nguồn
//                    pexels: "123456" | pixabay: "123456" | commons: "File:Ten_anh.jpg"   ghim một ảnh cụ thể (sau khi đã xem ứng viên)
//                    url: "https://…/anh.jpg"  ghi_cong: "Honda Việt Nam"  trang: "https://…"   ảnh báo chí của hãng (khi điều khoản cho phép)
//                    ai: "a mechanic checking a scooter tire pressure at a small roadside shop"  seed: 2   ảnh minh họa AI (khi không có ảnh thật hợp)
//                    alt: "mô tả đúng nội dung ảnh"
//                    cat: top | center | bottom     (tuỳ chọn: giữ phần nào khi cắt 3:2)
//                  - tai_len: tai-xxxx.jpg            ảnh tải lên từ trang quản trị (đã cắt sẵn): giữ nguyên tệp, không tải lại
// Ra public/img/blog/<slug>/: 1.jpg, 2.jpg… (1200×800) kèm bản WebP 1-480/800/1200.webp, cover.jpg (1200×630, ảnh chia sẻ link có tiêu đề bài),
// anh.json (cỡ ảnh, tác giả, giấy phép, link nguồn → dòng "Nguồn ảnh" cuối bài).
// Với tim:, thêm ảnh lưới ứng viên vào $UNG_VIEN_DIR (mặc định ung-vien/, workflow đẩy lên nhánh ung-vien/<nhánh>) để Claude xem rồi ghim.
// Cần Playwright: npm i --no-save playwright && npx playwright install --with-deps chromium
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parse as parseYaml } from 'yaml';
import { site } from '../app/config.js';
import { numbers, fill } from '../app/models/blog.numbers.js';
import { CATEGORIES } from '../app/models/blog.model.js';
import { fontFaces, plate } from './og-anh.js';
import { makeWebp, webpName } from './anh-webp.js';
import { resolve, download } from './anh-nguon.js';

const BLOG = new URL('../content/blog/', import.meta.url);
const OUT = new URL('../public/img/blog/', import.meta.url);
const SHEETS = process.env.UNG_VIEN_DIR || 'ung-vien';
export const W = 1200, H = 800, OG_H = 630;
export { FREE } from './anh-nguon.js';

const norm = (f) => String(f || '').replace(/_/g, ' ').trim();
// Khóa nhận diện một mục anh: (đổi khóa hoặc cách cắt → làm lại ảnh)
export function specKey(a) {
  if (a.tai_len) return `tai:${a.tai_len}`;
  if (a.commons) return `commons:${norm(a.commons)}`;
  if (a.pexels) return `pexels:${a.pexels}`;
  if (a.pixabay) return `pixabay:${a.pixabay}`;
  if (a.url) return `url:${a.url}`;
  if (a.ai) return `ai:${a.ai}:${Number(a.seed) || 1}`;
  return `tim:${a.tim}:${Number(a.chon) || 1}:${a.nguon || ''}`;
}
// Khóa của ảnh đã tải (anh.json); bản cũ chưa ghi spec: ghim commons: khớp theo tệp (kể cả ảnh từng tìm bằng tim:), tim: khớp theo câu tìm
const manKey = (m, a) => m.spec || (m.tai_len ? `tai:${m.file}` : a.commons || !m.query ? `commons:${norm(m.commons)}` : `tim:${m.query}:${m.chon || 1}:`);
export const specHash = (anh) => crypto.createHash('sha1').update(JSON.stringify(anh.map((a) => [specKey(a), a.cat || '']))).digest('hex').slice(0, 12);
export const same = (a, m) => !!m && specKey(a) === manKey(m, a) && (a.tai_len || (a.cat || '') === (m.cat || ''));

export function readPost(slug, nums = numbers()) {
  const raw = fs.readFileSync(new URL(`${slug}.md`, BLOG), 'utf8');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n/);
  return parseYaml(fill(m[1], nums, slug)) || {};
}

export function needsWork(slug, front) {
  const anh = Array.isArray(front.anh) ? front.anh : [];
  if (!anh.length) return false;
  const f = new URL(`${slug}/anh.json`, OUT);
  if (!fs.existsSync(f)) return true;
  const man = JSON.parse(fs.readFileSync(f, 'utf8'));
  return anh.length !== man.items?.length || anh.some((a, i) => !same(a, man.items[i]));
}

const sniff = (buf) => (buf[0] === 0x89 ? 'image/png' : buf[0] === 0x52 ? 'image/webp' : 'image/jpeg');

// Mở trang từ tệp tạm (file://) để nạp được phông Be Vietnam Pro trong public/fonts
const TMP = path.join(os.tmpdir(), `anh-bai-${process.pid}.html`);
async function show(page, html) {
  fs.writeFileSync(TMP, html);
  await page.goto(`file://${TMP}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.images[0]?.complete);
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const photoHtml = (src, pos, w, h) => `<!DOCTYPE html><html><head><style>*{margin:0}body{width:${w}px;height:${h}px;overflow:hidden}img{width:${w}px;height:${h}px;object-fit:cover;object-position:center ${pos}}</style></head><body><img src="${src}"></body></html>`;
const coverHtml = (src, pos, kicker, title) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fontFaces}
*{margin:0;box-sizing:border-box}body{width:${W}px;height:${OG_H}px;overflow:hidden;position:relative;font-family:B;color:#fff}
img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center ${pos}}
.sh{position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,12,16,.88) 0%,rgba(10,12,16,.72) 48%,rgba(10,12,16,.1) 100%)}
.bar{position:absolute;left:0;top:0;bottom:0;width:16px;background:#c2410c}
.in{position:absolute;inset:56px 80px 52px 72px;display:flex;flex-direction:column;max-width:760px}
.br{display:flex;align-items:center;gap:14px;font-size:30px;font-weight:700}
.k{margin-top:auto;align-self:flex-start;background:#c2410c;font-weight:600;font-size:24px;padding:6px 18px;border-radius:10px}
h1{margin-top:18px;font-size:58px;line-height:1.12;font-weight:700;text-shadow:0 2px 12px rgba(0,0,0,.35)}
.u{margin-top:22px;font-size:24px;font-weight:600;color:#fed7aa}
</style></head><body><img src="${src}"><div class="sh"></div><div class="bar"></div><div class="in"><div class="br">${plate(1.5)}</div>
<span class="k">${esc(kicker)}</span><h1>${esc(title)}</h1><div class="u">${new URL(site.url).host}</div></div></body></html>`;

// Các ảnh tải lên đang có trong anh.json
function uploaded(slug) {
  const f = new URL(`${slug}/anh.json`, OUT);
  if (!fs.existsSync(f)) return [];
  return (JSON.parse(fs.readFileSync(f, 'utf8')).items || []).filter((m) => m.tai_len);
}

// Lưới ứng viên của một từ tìm: số thứ tự (= chon:), nguồn và khóa để ghim (pexels: 123 …). Chỉ để Claude xem, không lên web.
async function sheet(page, slug, n, q, all) {
  fs.mkdirSync(SHEETS, { recursive: true });
  const cells = all.map((c, k) => `<figure><img src="${esc(c.url)}"><figcaption><b>${k + 1}</b> ${esc(c.key.slice(0, 40))} · ${esc((c.artist || '').slice(0, 24))}<br>${esc((c.moTa || '').slice(0, 90))}</figcaption></figure>`).join('');
  await page.setViewportSize({ width: 1600, height: 900 });
  fs.writeFileSync(TMP, `<!DOCTYPE html><html><head><meta charset="utf-8"><style>*{margin:0}body{font:14px sans-serif;padding:8px;width:1584px}
h1{font-size:18px;margin:4px}main{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}img{width:100%;aspect-ratio:3/2;object-fit:cover;display:block}
figcaption{padding:2px 4px;height:54px;overflow:hidden}b{background:#c2410c;color:#fff;padding:0 6px}</style></head>
<body><h1>${esc(slug)} · ảnh ${n} · tim: "${esc(q)}"</h1><main>${cells}</main></body></html>`);
  await page.goto(`file://${TMP}`);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.screenshot({ path: path.join(SHEETS, `${slug}-anh-${n}.jpg`), type: 'jpeg', quality: 70, fullPage: true });
}

export async function processPost(slug, front, page) {
  const anh = front.anh;
  const dir = new URL(`${slug}/`, OUT);
  // Giữ ảnh tải lên từ trang quản trị (tệp tai-*.jpg + bản WebP), xoá phần còn lại rồi làm lại
  const kept = uploaded(slug);
  // Ảnh cũ cùng vị trí, cùng nguồn và tệp còn đủ: giữ nguyên, không tải lại (đỡ gọi Commons, tránh bị trả 429 khi chạy nhiều bài)
  const manFile = new URL('anh.json', dir);
  const oldItems = fs.existsSync(manFile) ? JSON.parse(fs.readFileSync(manFile, 'utf8')).items || [] : [];
  const reuse = (a, i) => {
    const m = oldItems[i];
    if (a.tai_len || !m?.file || !same(a, m)) return null;
    const files = [m.file, ...(m.webp || []).map((w) => webpName(m.file, w))];
    return files.every((f) => fs.existsSync(new URL(f, dir))) ? m : null;
  };
  const reused = anh.map(reuse);
  const keep = new Set([...kept, ...reused.filter(Boolean)].flatMap((m) => [m.file, ...(m.webp || []).map((w) => webpName(m.file, w))]));
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (!keep.has(f)) fs.rmSync(new URL(f, dir), { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const items = [];
  let first = null;
  for (const [i, a] of anh.entries()) {
    if (a.tai_len) {
      const m = kept.find((x) => x.file === a.tai_len);
      if (!m || !fs.existsSync(new URL(m.file, dir))) throw new Error(`ảnh ${i + 1}: không thấy tệp tải lên ${a.tai_len}`);
      if (!first) first = { src: `data:image/jpeg;base64,${fs.readFileSync(new URL(m.file, dir)).toString('base64')}`, pos: 'center' };
      items.push(m);
      console.log(`  ${m.file} (ảnh tải lên, giữ nguyên)`);
      continue;
    }
    if (reused[i]) {
      const m = reused[i];
      if (!first) first = { src: `data:image/jpeg;base64,${fs.readFileSync(new URL(m.file, dir)).toString('base64')}`, pos: ['top', 'bottom'].includes(a.cat) ? a.cat : 'center' };
      items.push(m);
      console.log(`  ${m.file} (giữ ảnh đã tải)`);
      continue;
    }
    const { img, all } = await resolve(a, { log: console.log });
    const { buf, mime } = img.buf ? { buf: img.buf, mime: sniff(img.buf) } : await download(img.url);
    const src = `data:${mime};base64,${buf.toString('base64')}`;
    const pos = ['top', 'bottom'].includes(a.cat) ? a.cat : 'center';
    if (!first) first = { src, pos };
    await page.setViewportSize({ width: W, height: H });
    await show(page, photoHtml(src, pos, W, H));
    const file = `${i + 1}.jpg`;
    // Ảnh nhiều chi tiết có thể quá 200 KB ở chất lượng 80: hạ dần (mức kiểm tra SEO báo ảnh nặng)
    for (const quality of [80, 72, 64, 58]) {
      await page.screenshot({ path: new URL(file, dir).pathname, type: 'jpeg', quality });
      if (fs.statSync(new URL(file, dir)).size <= 200 * 1024) break;
    }
    const webp = await makeWebp(page, dir, file); // bản WebP 480/800/1200 cho điện thoại
    const ungVien = all ? all.slice(0, 12).map((c) => c.key) : undefined;
    items.push({ file, width: W, height: H, webp, spec: specKey(a), nguon: img.nguon, ...(img.commons ? { commons: img.commons } : {}),
      ...(a.tim ? { query: a.tim, chon: Number(a.chon) || 1, chosen: img.key, ungVien } : {}), ...(a.cat ? { cat: a.cat } : {}),
      moTa: img.moTa || '', credit: img.credit, artist: img.artist, license: img.license, source: img.source || '' });
    console.log(`  ${file} ← ${img.key} (${img.license}, ${img.artist})${img.moTa ? ` · ${img.moTa.slice(0, 120)}` : ''}`);
    if (all?.length) await sheet(page, slug, i + 1, a.tim, all.slice(0, 12));
  }
  await page.setViewportSize({ width: W, height: OG_H });
  await show(page, coverHtml(first.src, first.pos, CATEGORIES[front.category] || 'Blog', String(front.title || '')));
  await page.screenshot({ path: new URL('cover.jpg', dir).pathname, type: 'jpeg', quality: 82 });
  fs.writeFileSync(new URL('anh.json', dir), `${JSON.stringify({ hash: specHash(anh), cover: 'cover.jpg', items }, null, 2)}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const nums = numbers();
  const all = fs.readdirSync(BLOG).filter((f) => f.endsWith('.md') && !f.startsWith('_')).map((f) => f.slice(0, -3));
  const want = process.argv.slice(2);
  const todo = (want.length ? want : all).filter((s) => { const f = readPost(s, nums); return want.length ? f.anh?.length : needsWork(s, f); });
  if (!todo.length) { console.log('Không có bài nào cần tải ảnh.'); process.exit(0); }
  const { chromium } = createRequire(import.meta.url)('playwright');
  const b = await chromium.launch();
  const page = await b.newPage();
  let failed = 0;
  for (const slug of todo) {
    console.log(`Bài ${slug}:`);
    try { await processPost(slug, readPost(slug, nums), page); } catch (err) { failed++; console.error(`  LỖI: ${err.message}`); }
  }
  await b.close();
  process.exit(failed ? 1 : 0);
}
