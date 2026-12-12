// Tải và cắt ảnh minh hoạ cho bài blog từ Wikimedia Commons (chạy trong GitHub Actions: workflow "Ảnh bài viết").
//   node scripts/anh-bai.js [slug ...]     không ghi slug: mọi bài có anh: mà ảnh chưa tải hoặc đã đổi
// Phần đầu bài:  anh:
//                  - commons: "File:Ten_anh.jpg"   (tệp trên commons.wikimedia.org, giấy phép tự do)
//                    hoặc tim: "honda vision scooter"  (tìm trên Commons, tự lấy ảnh đầu tiên đạt giấy phép và cỡ; chon: 2 = lấy ảnh đạt thứ 2)
//                    alt: "mô tả đúng nội dung ảnh"
//                    cat: top | center | bottom     (tuỳ chọn: giữ phần nào khi cắt 3:2)
//                  - tai_len: tai-xxxx.jpg            ảnh tải lên từ trang quản trị (đã cắt sẵn): giữ nguyên tệp, không tải lại
// Ra public/img/blog/<slug>/: 1.jpg, 2.jpg… (1200×800) kèm bản WebP 1-480/800/1200.webp, cover.jpg (1200×630, ảnh chia sẻ link có tiêu đề bài),
// anh.json (cỡ ảnh, tác giả, giấy phép, link nguồn → build ghi chú thích ghi công tác giả dưới ảnh).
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
import { fontFaces, logo } from './og-anh.js';
import { makeWebp, webpName } from './anh-webp.js';

const BLOG = new URL('../content/blog/', import.meta.url);
const OUT = new URL('../public/img/blog/', import.meta.url);
const UA = 'nuoixe-anh-bai/1.0 (GitHub Actions; static blog image fetcher)';
export const W = 1200, H = 800, OG_H = 630;
// Giấy phép cho dùng lại kể cả thương mại (có ghi công)
export const FREE = /^(cc0|cc[ -]by(-sa)?[ -][\d.]+|cc[ -]by(-sa)?$|public domain|pd\b|pd-|attribution$|attribution-sharealike)/i;

const strip = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
export const specHash = (anh) => crypto.createHash('sha1').update(JSON.stringify(anh.map((a) => [a.tai_len ? `tai:${a.tai_len}` : a.commons || `tim:${a.tim}:${a.chon || 1}`, a.cat || '']))).digest('hex').slice(0, 12);
// Ảnh i đã tải khớp mô tả: cùng tệp Commons (hoặc cùng câu tìm), cùng cách cắt
// Ảnh tải lên: cùng tệp
const same = (a, m) => !!m && (a.tai_len ? !!m.tai_len && m.file === a.tai_len : !m.tai_len && (a.cat || '') === (m.cat || '') && (a.commons ? norm(a.commons) === norm(m.commons) : a.tim === m.query && (a.chon || 1) === (m.chon || 1)));
const norm = (f) => String(f || '').replace(/_/g, ' ').trim();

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

export function credit(info) {
  const em = info.extmetadata || {};
  const artist = strip(em.Artist?.value) || 'Không rõ tác giả';
  const license = strip(em.LicenseShortName?.value) || '';
  return { artist: artist.slice(0, 80), license, text: `Ảnh: ${artist.slice(0, 80)} · ${license} · Wikimedia Commons` };
}

async function commonsInfo(file) {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', formatversion: '2', titles: file, prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1600' }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { 'user-agent': UA } });
  if (!r.ok) throw new Error(`${file}: Commons trả ${r.status}`);
  const page = (await r.json()).query?.pages?.[0];
  const info = page?.imageinfo?.[0];
  if (!info) throw new Error(`${file}: không có trên Wikimedia Commons (kiểm tra lại tên tệp)`);
  return info;
}

const IIPROP = { prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1600' };
async function api(params) {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', formatversion: '2', ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { 'user-agent': UA } });
  if (!r.ok) throw new Error(`Commons trả ${r.status}`);
  return r.json();
}
// Ảnh dùng được: giấy phép tự do, ảnh chụp (jpg/png), ngang, đủ rộng
export const usable = (info, minW = 1200) => FREE.test(credit(info).license) && /image\/(jpeg|png)/.test(info.mime || '')
  && (info.width || 0) >= minW && info.width / (info.height || 1) >= 1.2 && info.width / (info.height || 1) <= 2.2;
async function commonsSearch(q, pick = 1) {
  const j = await api({ generator: 'search', gsrsearch: `${q} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '40', ...IIPROP });
  const pages = (j.query?.pages || []).sort((a, b) => a.index - b.index).filter((p) => p.imageinfo?.[0]);
  for (const minW of [1200, 800]) {
    const ok = pages.filter((p) => usable(p.imageinfo[0], minW));
    if (ok.length >= pick) return { title: ok[pick - 1].title, info: ok[pick - 1].imageinfo[0], others: ok.slice(0, 8).map((p) => p.title) };
  }
  throw new Error(`tìm "${q}" trên Commons không ra ảnh đạt (giấy phép tự do, ngang, rộng ≥ 800px). Đổi từ tìm (tiếng Anh thường ra nhiều hơn).`);
}

async function download(url) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { headers: { 'user-agent': UA } });
    if (r.ok) return { buf: Buffer.from(await r.arrayBuffer()), mime: r.headers.get('content-type') || 'image/jpeg' };
    await new Promise((s) => setTimeout(s, 2000 * (i + 1)));
  }
  throw new Error(`không tải được ${url}`);
}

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
</style></head><body><img src="${src}"><div class="sh"></div><div class="bar"></div><div class="in"><div class="br">${logo(48)}${esc(site.name)}</div>
<span class="k">${esc(kicker)}</span><h1>${esc(title)}</h1><div class="u">${new URL(site.url).host}</div></div></body></html>`;

// Các ảnh tải lên đang có trong anh.json
function uploaded(slug) {
  const f = new URL(`${slug}/anh.json`, OUT);
  if (!fs.existsSync(f)) return [];
  return (JSON.parse(fs.readFileSync(f, 'utf8')).items || []).filter((m) => m.tai_len);
}

export async function processPost(slug, front, page) {
  const anh = front.anh;
  const dir = new URL(`${slug}/`, OUT);
  // Giữ ảnh tải lên từ trang quản trị (tệp tai-*.jpg + bản WebP), xoá phần còn lại rồi làm lại
  const kept = uploaded(slug);
  const keep = new Set(kept.flatMap((m) => [m.file, ...(m.webp || []).map((w) => webpName(m.file, w))]));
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
    let info, title = a.commons, others;
    if (a.commons) info = await commonsInfo(a.commons);
    else if (a.tim) ({ info, title, others } = await commonsSearch(a.tim, Number(a.chon) || 1));
    else throw new Error(`ảnh ${i + 1}: cần commons:, tim: hoặc tai_len:`);
    const c = credit(info);
    if (!FREE.test(c.license)) throw new Error(`${a.commons}: giấy phép "${c.license}" không cho dùng lại tự do. Chọn ảnh CC0, CC BY hoặc CC BY-SA.`);
    if ((info.width || 0) < 800) throw new Error(`${a.commons}: ảnh gốc chỉ rộng ${info.width}px, cần ít nhất 800px`);
    const { buf, mime } = await download(info.thumburl || info.url);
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
    const desc = strip(info.extmetadata?.ImageDescription?.value).slice(0, 300);
    items.push({ file, width: W, height: H, webp, commons: title, ...(a.tim ? { query: a.tim, chon: Number(a.chon) || 1, ungVien: others } : {}), ...(a.cat ? { cat: a.cat } : {}), moTa: desc, credit: c.text, artist: c.artist, license: c.license, source: info.descriptionurl });
    console.log(`  ${file} ← ${title} (${c.license}, ${c.artist})${desc ? ` · ${desc.slice(0, 120)}` : ''}`);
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
