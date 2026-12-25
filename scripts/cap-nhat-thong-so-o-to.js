// Thông số kỹ thuật ô tô từ VnExpress V-Car (vnexpress.net/oto-xe-may/v-car), mỗi phiên bản một bảng.
//   node scripts/cap-nhat-thong-so-o-to.js --do     chỉ đọc, in tóm tắt (không ghi gì)
//   node scripts/cap-nhat-thong-so-o-to.js          ghi data/o-to-thong-so.json
//
// Cách làm: trang hãng (có phân trang) → trang dòng xe → trang phiên bản đầu tiên (chứa bảng của mọi phiên bản
// trong đời xe đang bán). Mẫu nào không tải/đọc được thì giữ số cũ. Giá vẫn lấy ở trang hãng/đại lý (data/o-to.json),
// tệp này chỉ có thông số.
import fs from 'node:fs';
import { get } from './cap-nhat-xe.js';
import { PAGES, match } from './thong-so-hang.js';
import { tidyVersions } from './don-thong-so.js';

const FILE = new URL('../data/o-to-thong-so.json', import.meta.url);
const CARS = new URL('../data/o-to.json', import.meta.url);
// Thông số chép tay từ trang hãng / đại lý (trang không có bảng đọc tự động được). Chỉ dùng khi V-Car và trang hãng không có.
const TAY = new URL('../data/o-to-thong-so-tay.json', import.meta.url);
export const SITE = 'https://vnexpress.net';
const VCAR = '/oto-xe-may/v-car';

// Hãng của mình → trang hãng trên V-Car
export const BRANDS = {
  toyota: 'toyota-32', honda: 'honda-8', mitsubishi: 'mitsubishi-23', mazda: 'mazda-19', lexus: 'lexus-17', kia: 'kia-14',
  bmw: 'bmw-4', nissan: 'nissan-24', mg: 'mg-21', geely: 'geely-51', vinfast: 'vinfast-33', suzuki: 'suzuki-31',
  'mercedes-benz': 'mercedes-20', peugeot: 'peugeot-25', porsche: 'porsche-26', isuzu: 'isuzu-11', hyundai: 'hyundai-9',
  ford: 'ford-7', volvo: 'volvo-35', audi: 'audi-2',
};

// Mã mẫu của mình → tên dòng xe trên V-Car (bỏ số đuôi). Mẫu không có ở đây thì đoán theo norm().
export const HAND = {
  'mazda2-sport': 'mazda-mazda2', 'mazda3-sport': 'mazda-mazda3', 'mercedes-benz-cla': 'mercedes-cla-electric',
  'porsche-macan-dien': 'porsche-macan-ev', 'porsche-cayenne-dien': 'porsche-cayenne-ev', 'porsche-718-cayman': 'porsche-718',
  'porsche-718-boxster': 'porsche-718', 'porsche-cayenne-e-hybrid': 'porsche-cayenne', 'porsche-taycan-cross-turismo': 'porsche-taycan',
  'hyundai-grand-i10-hatchback': 'hyundai-i10', 'hyundai-grand-i10-sedan': 'hyundai-i10', 'hyundai-stargazer-x': 'hyundai-stargazer',
  'nissan-kicks-e-power': 'nissan-kicks', 'kia-sorento-hybrid': 'kia-sorento', 'kia-sorento-plug-in-hybrid': 'kia-sorento',
  'toyota-avanza-premio': 'toyota-avanza', 'audi-a5-s-line': 'audi-a5', 'audi-a6-s-line': 'audi-a6', 'audi-s6-e-tron': 'audi-s6',
  'audi-q3-sportback': 'audi-q3', 'audi-q5-sportback': 'audi-q5', 'audi-a8-l': 'audi-a8l', 'audi-q8-s-line': 'audi-q8',
  'mitsubishi-xpander-cross': 'mitsubishi-xpander', 'bmw-4-series-gran-coupe': 'bmw-series-4', 'bmw-4-series-convertible': 'bmw-series-4',
  'vinfast-vf-5-green': 'vinfast-vf-5', 'vinfast-vf-8-the-all-new': 'vinfast-vf-8', 'mg-zs-hoan-toan-moi': 'mg-zs',
  'peugeot-408-sport-edition': 'peugeot-408', 'mercedes-benz-maybach-s-class': 'mercedes-s-class',
};
// Dòng xe trang hãng V-Car không liệt kê (chỉ thấy qua tìm kiếm): thêm thẳng
const SEED = ['mercedes-maybach-eqs-suv-277', 'mercedes-s-class-106'];
// Mẫu đang bán đời cũ (trang dòng xe V-Car đã sang đời mới): đọc trang đời xe, chỉ lấy bản trùng tên bản đang bán
export const DOI = {
  'mazda-cx-5': 'mazda-cx-5-2024-475', 'vinfast-vf-5': 'vinfast-vf-5-2023-271',
  'vinfast-vf-6': 'vinfast-vf-6-2023-305', 'vinfast-vf-8': 'vinfast-vf-8-2024-356',
  'hyundai-palisade': 'hyundai-palisade-2023-295', 'mercedes-benz-gls': 'mercedes-gls-2025-419',
};
// V-Car còn đăng bảng của đời trước (đã đối chiếu trang hãng: BMW 5 Series bán đời G60, V-Class bán V 300): không lấy, dùng bản chép tay
export const DOI_CU = ['bmw-5-series', 'mercedes-benz-v-class'];
export const norm = (s) => s.replace(/^mercedes-benz-/, 'mercedes-').replace(/^mg(\d)/, 'mg-mg$1').replace(/^mazda(\d)/, 'mazda-mazda$1')
  .replace(/^bmw-(\d)-series.*/, 'bmw-series-$1').replace(/^kia-new-/, 'kia-').replace(/-(hoan-toan-moi|moi|the-all-new|the-he-moi)$/, '');
const base = (v) => v.replace(/-\d+$/, '');

// ---------- Đọc HTML ----------
const NAMED = { aacute: 'á', agrave: 'à', atilde: 'ã', acirc: 'â', eacute: 'é', egrave: 'è', ecirc: 'ê', iacute: 'í', igrave: 'ì',
  oacute: 'ó', ograve: 'ò', otilde: 'õ', ocirc: 'ô', uacute: 'ú', ugrave: 'ù', yacute: 'ý', Aacute: 'Á', Eacute: 'É', Ocirc: 'Ô',
  Acirc: 'Â', Ecirc: 'Ê', amp: '&', quot: '"', nbsp: ' ', lt: '<', gt: '>' };
const ent = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&([a-z]+);/gi, (m, n) => NAMED[n] ?? m);
const strip = (s) => ent(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// Dòng xe: lấy cả link trong dữ liệu nhúng (không có href); phiên bản: chỉ link thật (dữ liệu nhúng có cả đời cũ)
export const links = (html, kind) => {
  const re = kind === 'phien-ban-xe' ? /href="\/oto-xe-may\/v-car\/phien-ban-xe\/([a-z0-9-]+-\d+)"/g : /v-car\/dong-xe\/([a-z0-9-]+-\d+)/g;
  return [...new Set([...String(html).matchAll(re)].map((m) => m[1]))];
};

// Trang phiên bản: khối "list-version-infor" của từng phiên bản, mỗi khối gồm nhóm (Động cơ/hộp số…) và dòng nhãn | giá trị.
// Giá trị là dấu ✓ / ✕ thì ghi true / false.
export function parsePb(html) {
  const h = String(html);
  const names = {};
  for (const m of h.matchAll(/data-version-id="(\d+)"[^>]*>([\s\S]*?)<\/(option|a|label|div)>/g)) {
    const t = strip(m[2]);
    if (t && !names[m[1]]) names[m[1]] = t.replace(/\s*-\s*[\d.,]+\s*(triệu|tỷ).*$/i, '').trim();
  }
  const versions = [];
  for (const b of h.split(/<div class="list-collaps mb30 list-version-infor"/).slice(1)) {
    const id = b.match(/data-version-id="(\d+)"/)?.[1];
    const groups = [];
    for (const p of b.split(/<div class="collapsed">/).slice(1)) {
      const name = strip(p.slice(0, p.indexOf('</div>')));
      const rows = [];
      for (const m of p.matchAll(/<div class="td1">([\s\S]*?)<\/div>\s*<div class="td2">([\s\S]*?)<\/div>/g)) {
        const v = /#check2/.test(m[2]) ? true : /#cancel/.test(m[2]) ? false : strip(m[2]) || null;
        rows.push([strip(m[1]), v]);
      }
      if (rows.length) groups.push([name, rows]);
    }
    if (groups.length) versions.push({ name: names[id] || '', groups });
  }
  const flat = strip(h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ''));
  const title = strip(h.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '').replace(/ - Thông số kỹ thuật.*$/, '');
  return {
    title: versions[0]?.name ? title.replace(' ' + versions[0].name, '') : title,
    type: flat.match(/Loại xe:\s*(.+?)\s+Xuất xứ:/)?.[1] || null,
    origin: flat.match(/Xuất xứ:\s*(.+?)\s+Phiên bản/)?.[1] || null,
    versions,
  };
}

// ---------- Chia phiên bản V-Car cho các mẫu dùng chung một dòng xe ----------
// (Mazda2 / Mazda2 Sport, Grand i10 hatchback / sedan, CX-5 cũ / thế hệ mới…)
const KEYS = ['cross-turismo', 'sportback', 'convertible', 'gran-coupe', 'e-hybrid', 'boxster', 'cayman', 'sedan', 'sport', 'cross', 'maybach'];
const NEW_GEN = /-(moi|hoan-toan-moi|the-he-moi|the-all-new)$|^kia-new-/;
const words = (s) => s.toLowerCase().replace(/(\d)l\b/g, '$1').replace(/\b4 matic\b/, '4matic').replace(/[()]/g, ' ').split(/[\s/-]+/).filter(Boolean);
// Maybach nằm chung dòng xe với bản Mercedes thường (S-Class, GLS): bản tên có "Maybach" chỉ gán cho mẫu Maybach
const keyOf = (slug) => (slug.includes('-maybach-') ? 'maybach' : KEYS.find((k) => slug.endsWith('-' + k)));
const hasKey = (name, k) => ` ${words(name).join(' ')} `.includes(` ${k.replace('-', ' ')} `);

function score(vName, ours, model) {
  const drop = new Set(words(model.name));
  const a = words(vName).filter((w) => !drop.has(w));
  let best = 0;
  for (const o of ours) {
    const b = words(o).filter((w) => !drop.has(w));
    if (a.join(' ') === b.join(' ')) return 3;
    const hit = a.filter((w) => b.includes(w)).length;
    best = Math.max(best, hit / Math.max(a.length, b.length, 1));
  }
  return best;
}
// Bản trên trang khớp một bản đang bán: trùng tên, hoặc chứa gần đủ chữ của tên bản mình ("Eco" ~ "VF 8 Eco (pin CATL)")
export function sameVersion(vName, model) {
  const drop = new Set(words(model.name));
  const a = words(vName).filter((w) => !drop.has(w));
  return (model.versions || []).some((o) => {
    const b = words(o.name).filter((w) => !drop.has(w));
    const hit = a.filter((w) => b.includes(w)).length;
    return b.length && Math.max(hit / Math.max(a.length, b.length), hit / b.length) >= 0.6;
  });
}

export function assign(page, models) {
  if (models.length === 1) return { [models[0].slug]: page.versions };
  const out = Object.fromEntries(models.map((m) => [m.slug, []]));
  const keyed = models.map((m) => [m, keyOf(m.slug)]);
  for (const v of page.versions) {
    const vKey = KEYS.find((k) => hasKey(v.name, k) && keyed.some(([, mk]) => mk === k));
    const cand = keyed.filter(([, mk]) => (vKey ? mk === vKey : !mk || !KEYS.includes(mk))).map(([m]) => m);
    if (!cand.length) continue;
    const sc = cand.map((m) => [m, score(v.name, (m.versions || []).map((x) => x.name), m)]);
    const top = Math.max(...sc.map(([, s]) => s));
    let win = sc.filter(([, s]) => s === top).map(([m]) => m);
    if (win.length > 1 && win.some((m) => NEW_GEN.test(m.slug))) win = win.filter((m) => NEW_GEN.test(m.slug));
    // Mẫu có danh sách phiên bản mà không khớp tên nào: không gán bừa (tránh lấy thông số đời khác)
    if (top === 0) win = win.filter((m) => !(m.versions || []).length || NEW_GEN.test(m.slug) || win.length === 1);
    for (const m of win) out[m.slug].push(v);
  }
  return out;
}

// ---------- Chạy ----------
async function pool(items, n, fn) {
  const res = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; res[k] = await fn(items[k]).catch((e) => e); } }));
  return res;
}

// VnExpress trả 429 khi tải dồn: mỗi lượt cách nhau 300 ms, gặp 429 thì nghỉ rồi thử lại
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function polite(p) {
  for (let i = 0; ; i++) {
    await sleep(300);
    try { return await get(SITE + p, { tries: 2 }); } catch (e) {
      if (!/HTTP 429/.test(e.message) || i >= 4) throw e;
      await sleep(15000 * (i + 1));
    }
  }
}

export async function crawl({ fetchPage = polite } = {}) {
  const cars = JSON.parse(fs.readFileSync(CARS, 'utf8'));
  const found = new Set();
  const pages = Object.values(BRANDS).flatMap((b) => [1, 2, 3, 4].map((p) => `${VCAR}/hang-xe/${b}${p > 1 ? `?page=${p}` : ''}`));
  for (const h of await pool(pages, 3, fetchPage)) if (typeof h === 'string') links(h, 'dong-xe').forEach((l) => found.add(l));
  SEED.forEach((d) => found.add(d));
  // Trang dòng xe dẫn sang dòng xe khác cùng hãng (trang hãng không liệt kê đủ): đọc thêm một vòng
  const dong = {};
  for (let round = 0; round < 3; round++) {
    const todo = [...found].filter((d) => !dong[d]); // vòng sau tải lại trang lỗi
    const got = await pool(todo, 3, (d) => fetchPage(`${VCAR}/dong-xe/${d}`));
    todo.forEach((d, k) => { dong[d] = typeof got[k] === 'string' ? got[k] : ''; links(dong[d], 'dong-xe').forEach((l) => found.add(l)); });
  }
  const byBase = {};
  for (const d of found) byBase[base(d)] ||= d;
  const groups = {};
  for (const m of cars.models) {
    const d = byBase[HAND[m.slug] || norm(m.slug)];
    if (d) (groups[d] ||= []).push(m);
  }
  const out = {}; const errors = [];
  await pool(Object.entries(groups), 3, async ([d, models]) => {
    const pb = links(dong[d], 'phien-ban-xe')[0];
    if (!pb) { errors.push(`${d}: không có trang phiên bản`); return; }
    const url = `${SITE}${VCAR}/phien-ban-xe/${pb}`;
    let page;
    try { page = parsePb(await fetchPage(`${VCAR}/phien-ban-xe/${pb}`)); } catch (e) { errors.push(`${d}: ${e.message}`); return; }
    if (!page.versions.length) { errors.push(`${d}: không đọc được bảng thông số`); return; }
    for (const [slug, versions] of Object.entries(assign(page, models))) {
      if (versions.length) out[slug] = { url, title: page.title, type: page.type, origin: page.origin, versions };
    }
  });
  await pool(Object.entries(DOI), 2, async ([slug, d]) => {
    const m = cars.models.find((x) => x.slug === slug);
    if (!m) return;
    try {
      const pb = links(await fetchPage(`${VCAR}/doi-xe/${d}`), 'phien-ban-xe')[0];
      if (!pb) throw new Error('không có trang phiên bản');
      const page = parsePb(await fetchPage(`${VCAR}/phien-ban-xe/${pb}`));
      const versions = page.versions.filter((v) => sameVersion(v.name, m));
      if (!versions.length) throw new Error('không có bản trùng tên bản đang bán');
      out[slug] = { url: `${SITE}${VCAR}/phien-ban-xe/${pb}`, title: page.title.replace(/20\d\d/, d.match(/-(20\d\d)-\d+$/)[1]), type: page.type, origin: page.origin, versions };
    } catch (e) { errors.push(`${d}: ${e.message}`); }
  });
  return { models: out, errors, missing: cars.models.map((m) => m.slug).filter((s) => !out[s]) };
}

async function main() {
  const dry = process.argv.includes('--do');
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const old = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { models: {} };
  const { models, errors, missing } = await crawl();
  for (const slug of DOI_CU) delete models[slug];
  // V-Car không có: trang hãng, rồi bản chép tay
  const cars = JSON.parse(fs.readFileSync(CARS, 'utf8')).models;
  for (const [slug, pg] of Object.entries(PAGES)) {
    if (models[slug]) continue;
    const car = cars.find((m) => m.slug === slug);
    if (!car) continue;
    try {
      const versions = match(pg.parse(await get(pg.url), car.name), car.versions);
      if (!versions.length) throw new Error('trang hãng không có bảng thông số của bản đang bán');
      models[slug] = { url: pg.url, title: `${car.brand} ${car.name}`, type: null, origin: null, source: { name: pg.name }, versions };
    } catch (e) { errors.push(`${slug} (${pg.name}): ${e.message}`); }
  }
  const tay = fs.existsSync(TAY) ? JSON.parse(fs.readFileSync(TAY, 'utf8')).models : {};
  for (const [slug, m] of Object.entries(tay)) if (!models[slug] && cars.some((c) => c.slug === slug)) models[slug] = { ...m, tay: true };
  for (const slug of Object.keys(models)) { const i = missing.indexOf(slug); if (i >= 0) missing.splice(i, 1); }
  const merged = {};
  for (const [slug, m] of Object.entries(models)) {
    m.versions = tidyVersions(m.versions, slug);
    const prev = old.models[slug];
    const same = prev && JSON.stringify({ ...prev, accessed: 0 }) === JSON.stringify({ ...m, tay: undefined, accessed: 0 });
    const { tay: isTay, ...rest } = m;
    merged[slug] = isTay ? rest : { ...rest, accessed: same ? prev.accessed : today }; // bản chép tay giữ ngày tra đã ghi
  }
  // Lần này đọc lỗi mà lần trước có: giữ số cũ
  for (const [slug, m] of Object.entries(old.models)) if (!merged[slug] && missing.includes(slug) && !DOI_CU.includes(slug)) merged[slug] = m;
  const changed = Object.keys(merged).filter((s) => merged[s].accessed === today);
  const summary = `${Object.keys(merged).length} mẫu có thông số, ${changed.length} mẫu đổi; chưa có: ${missing.filter((s) => !merged[s]).join(', ') || 'không'}`;
  console.log(summary);
  errors.forEach((e) => console.log('  lỗi:', e));
  if (dry) return;
  if (Object.keys(merged).length < 100) throw new Error(`Chỉ đọc được ${Object.keys(merged).length} mẫu, không ghi`);
  const data = {
    updated: changed.length ? today : old.updated,
    source: { name: 'VnExpress V-Car', url: `${SITE}${VCAR}` },
    models: Object.fromEntries(Object.keys(merged).sort().map((s) => [s, merged[s]])),
  };
  const text = JSON.stringify(data) + '\n';
  if (fs.existsSync(FILE) && fs.readFileSync(FILE, 'utf8') === text) { console.log('Không đổi'); return; }
  fs.writeFileSync(FILE, text);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=true\nsummary=${summary}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => {
  console.error(e.message);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `error=${e.message.replace(/\n/g, ' ')}\n`);
  process.exit(1);
});
