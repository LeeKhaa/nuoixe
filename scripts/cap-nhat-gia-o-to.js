// Kiểm giá ô tô theo trang nguồn (trang hãng / đại lý đã ghi trong data/o-to.json), mỗi tuần 1 lần.
//   node scripts/cap-nhat-gia-o-to.js --do   chỉ đọc, in kết quả
//   node scripts/cap-nhat-gia-o-to.js        ghi data/o-to.json + data/o-to-gia-kiem.json
//
// Cách kiểm: tải trang nguồn, gom mọi số tiền trên trang (1.250.000.000 / 999,000,000đ / 569,9 triệu / 1,198 tỷ).
// data/o-to-gia-kiem.json nhớ giá nào từng thấy trên trang nào. Giá lần trước thấy mà nay không còn → hãng đã đổi giá
// hoặc bỏ bản đó → báo (Action mở Issue), không tự đoán giá mới. Mọi giá kiểm được của một nguồn vẫn còn → làm mới ngày tra.
// Trang không ghi giá trong HTML (dựng bằng JS) hoặc chặn máy chủ → không kiểm được, giữ nguyên, không vượt chặn.
// Riêng Honda: bảng giá ghi từng bản theo màu → đọc được giá mới (lấy màu rẻ nhất), đổi ≤ 30% thì ghi luôn.
import fs from 'node:fs';
import { validate } from '../app/models/oto.model.js';

const UA = 'Mozilla/5.0 (compatible; CamNangXeVietBot/1.0; +https://camnangxeviet.com/gioi-thieu)';
const FILE = new URL('../data/o-to.json', import.meta.url);
const SEEN = new URL('../data/o-to-gia-kiem.json', import.meta.url);
export const MAX_CHANGE = 0.3;

const vnDay = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
const decode = (s) => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
export const text = (html) => decode(String(html).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const ok = (n) => Number.isInteger(n) && n >= 100e6 && n <= 50e9;

// Mọi số tiền trên trang (đồng). Đọc cả trong script (nhiều trang để giá ở JSON) nên dùng HTML thô, chỉ bỏ thẻ.
export function amounts(html) {
  const t = decode(String(html).replace(/<[^>]+>/g, ' ')).replace(/\\u00a0|\s+/g, ' ');
  const out = new Set();
  for (const m of t.matchAll(/(?<![\d.,])\d{1,3}(?:([.,])\d{3})(?:\1\d{3}){1,2}(?![\d]|[.,]\d)/g)) { const n = Number(m[0].replace(/[.,]/g, '')); if (ok(n)) out.add(n); }
  for (const m of t.matchAll(/(?<![\d.,])(\d{1,4}(?:[.,]\d{1,3})?)\s*(triệu|tr\b|tỷ|tỉ)/gi)) {
    const v = Number(m[1].replace(',', '.')) * (/^t[ỷỉ]/i.test(m[2]) ? 1e9 : 1e6);
    const n = Math.round(v / 1e5) * 1e5;
    if (ok(n)) out.add(n);
  }
  for (const m of t.matchAll(/(?<![\d.,])\d{9,11}(?![\d.,])/g)) { const n = Number(m[0]); if (ok(n)) out.add(n); }
  return out;
}

// Bảng giá Honda: dòng xe → phiên bản → giá màu rẻ nhất
export function parseHonda(html) {
  const i = html.indexOf('price-desktop');
  if (i < 0) return null;
  const part = html.slice(i, html.indexOf('</table>', i));
  const out = {};
  let model = null, ver = null;
  for (const m of part.matchAll(/justify-content-center model-name">([\s\S]*?)<\/div>|<td[^>]*class="model-name">([\s\S]*?)<\/td>|price-tag">\s*<span>([\d.]+)<\/span>/g)) {
    if (m[1] != null) { model = text(m[1]).trim(); ver = null; }
    else if (m[2] != null) ver = text(m[2]).trim();
    else if (model) {
      const p = Number(m[3].replace(/\./g, ''));
      const k = ver || model;
      out[model] ??= {};
      if (ok(p)) out[model][k] = Math.min(out[model][k] ?? Infinity, p);
    }
  }
  return Object.keys(out).length ? out : null;
}
const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();

// Danh sách giá cần kiểm của mỗi nguồn: [{ key, slug, ver, price }]
export function targets(data) {
  const byUrl = new Map();
  for (const m of data.models) {
    const b = data.brands.find((x) => x.name === m.brand);
    const list = m.versions ? m.versions.map((v) => ({ ver: v.name, price: v.price, src: v.src ?? m.src ?? 0 }))
      : [{ ver: 'giá thấp nhất', price: m.range.min, src: m.src ?? 0 }, { ver: 'giá cao nhất', price: m.range.max, src: m.src ?? 0 }];
    for (const x of list) {
      const s = b.sources[x.src];
      if (!byUrl.has(s.url)) byUrl.set(s.url, { brand: b.name, src: x.src, items: [] });
      byUrl.get(s.url).items.push({ key: `${m.slug}|${x.ver}`, slug: m.slug, name: `${m.brand} ${m.name}`, ver: x.ver, price: x.price });
    }
  }
  return byUrl;
}

// So một nguồn: thấy giá nào, mất giá nào so với lần trước
export function check(items, found, seenBefore = []) {
  const before = new Set(seenBefore);
  const seen = items.filter((x) => found.has(x.price)).map((x) => x.key);
  const lost = items.filter((x) => before.has(x.key) && !found.has(x.price));
  return { seen, lost, checkable: new Set([...seen, ...lost.map((x) => x.key)]).size };
}

// Ghi giá Honda mới vào dữ liệu (tên dòng xe + tên bản khớp đúng). Trả về danh sách thay đổi và lỗi.
export function applyHonda(data, table) {
  const changes = [], errors = [];
  for (const m of data.models.filter((x) => x.brand === 'Honda' && x.versions)) {
    const row = Object.entries(table).find(([k]) => norm(k) === norm(m.name) || norm(`Honda ${k}`) === norm(m.name))?.[1];
    if (!row) continue;
    for (const v of m.versions) {
      const p = row[Object.keys(row).find((k) => norm(k) === norm(v.name)) ?? (m.versions.length === 1 ? Object.keys(row)[0] : '')];
      if (!p || p === v.price) continue;
      if (Math.abs(p - v.price) / v.price > MAX_CHANGE) { errors.push(`${m.brand} ${m.name} ${v.name}: giá đổi quá 30% (${v.price} → ${p}), giữ số cũ`); continue; }
      changes.push(`${m.brand} ${m.name} ${v.name}: ${v.price / 1e6} → ${p / 1e6} triệu`);
      v.price = p;
    }
  }
  return { changes, errors };
}

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'vi' }, signal: AbortSignal.timeout(30000) });
      if (r.status === 200) return await r.text();
      if (r.status < 500) return null; // chặn / không có: không thử vượt
    } catch { /* thử lại */ }
    await new Promise((r) => setTimeout(r, 5000 * (i + 1)));
  }
  return null;
}

async function main() {
  const dry = process.argv.includes('--do');
  const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const seenFile = fs.existsSync(SEEN) ? JSON.parse(fs.readFileSync(SEEN, 'utf8')) : { updated: null, sources: {} };
  const today = vnDay();
  const report = { fresh: [], lost: [], skip: [], changes: [], errors: [] };
  for (const [url, t] of targets(data)) {
    if (/\.pdf($|\?)/i.test(url)) { report.skip.push(`${t.brand}: bảng giá PDF (${url})`); continue; }
    const html = await get(url);
    if (!html) { report.skip.push(`${t.brand}: không tải được ${url}`); continue; }
    if (t.brand === 'Honda') {
      const tb = parseHonda(html);
      if (tb) { const r = applyHonda(data, tb); report.changes.push(...r.changes); report.errors.push(...r.errors); }
    }
    const fresh = targets(data).get(url).items; // giá sau khi đã ghi Honda
    const r = check(fresh, amounts(html), seenFile.sources[url]);
    if (!r.checkable) { report.skip.push(`${t.brand}: trang không ghi giá trong HTML (${url})`); continue; }
    seenFile.sources[url] = [...new Set([...r.seen, ...r.lost.map((x) => x.key)])].sort();
    for (const x of r.lost) report.lost.push(`${x.name} ${x.ver}: ${x.price / 1e6} triệu không còn trên ${url}`);
    if (!r.lost.length) {
      const s = data.brands.find((b) => b.name === t.brand).sources[t.src];
      if (s.accessed !== today) { s.accessed = today; report.fresh.push(`${t.brand} (${r.seen.length} giá)`); }
    }
  }
  const errs = validate(data);
  if (errs.length) report.errors.push(...errs);
  const summary = [
    report.changes.length && `Giá mới: ${report.changes.join('; ')}`,
    report.fresh.length && `Còn đúng, làm mới ngày tra: ${report.fresh.join(', ')}`,
    report.skip.length && `Không kiểm tự động được: ${report.skip.length} nguồn`,
  ].filter(Boolean).join('\n');
  const error = [...report.lost.map((x) => `- Giá có thể đã đổi: ${x}`), ...report.errors.map((x) => `- ${x}`)].join('\n');
  console.log(summary || 'Không đổi');
  if (report.skip.length) console.log(report.skip.map((x) => `  · ${x}`).join('\n'));
  if (error) console.log(error);
  const changed = !dry && !errs.length && (report.changes.length || report.fresh.length || JSON.stringify(seenFile.sources) !== JSON.stringify(JSON.parse(fs.existsSync(SEEN) ? fs.readFileSync(SEEN, 'utf8') : '{"sources":{}}').sources));
  if (changed) {
    if (report.changes.length || report.fresh.length) data.updated = today;
    seenFile.updated = today;
    fs.writeFileSync(FILE, `${JSON.stringify(data, null, 1)}\n`);
    fs.writeFileSync(SEEN, `${JSON.stringify(seenFile, null, 2)}\n`);
  }
  if (process.env.GITHUB_OUTPUT) {
    const one = (s) => s.replace(/\r/g, '');
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed ? 'true' : 'false'}\nsummary<<EOF\n${one(summary)}\nEOF\nerror<<EOF\n${one(error)}\nEOF\n`);
  }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) await main();
