// Đọc giá + thông số xe máy điện YADEA từ trang chính thức yadea.com.vn.
//   node scripts/cap-nhat-xe-dien.js --do      chỉ đọc, in JSON (không ghi gì)
//   node scripts/cap-nhat-xe-dien.js           cập nhật các mẫu Yadea trong data/xe-dien.json
//   node scripts/cap-nhat-xe-dien.js --thu-muc <thư mục>   đọc từ HTML đã tải sẵn (tên tệp như việc "Dò trang hãng xe")
//
// Giá: trang danh mục xe máy điện (WooCommerce). Tốc độ, quãng đường: dòng tóm tắt đầu trang thông tin từng mẫu.
// Wh/km: chỉ lấy khi hãng ghi "Mức tiêu thụ năng lượng"; không ghi thì để null (không tự tính từ pin, sai rất xa).
// Mẫu Yamaha (NEO's) trong tệp giữ nguyên.
import fs from 'node:fs';
import path from 'node:path';
import { get, clean } from './cap-nhat-xe.js';

const FILE = new URL('../data/xe-dien.json', import.meta.url);
export const SITE = 'https://www.yadea.com.vn';
export const LIST = `${SITE}/danh-muc-san-pham/xe-may-dien/`;
export const MIN_MODELS = 15;
export const MAX_CHANGE = 0.3;

const dec = (s) => clean(s);
const vnd = (s) => Number(String(s).replace(/[^\d]/g, '')) || null;

// Trang danh mục: mỗi thẻ sản phẩm có tên, giá, link /san-pham/<mã>/. Thẻ không ghi giá (Odora S2) giữ lại,
// lấy "Giá bán lẻ đề xuất" ở trang thông tin.
export function parseList(html) {
  return String(html).split(/class="product type-product/).slice(1).map((c) => {
    const name = c.match(/woocommerce-loop-product__title">([^<]+)</)?.[1];
    const price = c.match(/<bdi>([\d.,]+)/)?.[1];
    const buy = c.match(/href="https:\/\/www\.yadea\.com\.vn\/san-pham\/([a-z0-9-]+)\/"/)?.[1];
    return name && buy ? { name: shortName(dec(name)), price: price ? vnd(price) : null, buy } : null;
  }).filter(Boolean);
}

export const shortName = (s) => s.replace(/^xe (máy|gắn máy) điện\s+/i, '').replace(/^yadea\s+/i, '').trim();

// Link trang thông tin từng mẫu (menu trang chủ, trang danh mục)
export const infoLinks = (html) => [...new Set([...String(html).matchAll(/href="(https:\/\/www\.yadea\.com\.vn\/thong-tin-san-pham\/[a-z0-9-]+\/)"/g)].map((m) => m[1]))];

// Trang thông tin: dòng tóm tắt "Tốc độ tối đa | 38 Km/h | Quãng đường | 65 Km*", Wh/km nếu hãng ghi, link "Chọn mua".
export function parseInfo(html) {
  const s = String(html);
  const end = s.indexOf('Đăng ký lái thử'); // ô đăng ký lái thử cuối trang liệt kê mọi mẫu (đầu trang viết hoa, không trùng)
  const body = s.slice(0, end > 0 ? end : undefined).replace(/<(script|style)[\s\S]*?<\/\1>/gi, '');
  const t = dec(body.replace(/<[^>]+>/g, ' | ')).replace(/(\s*\|\s*)+/g, ' | ');
  const head = t.match(/Tốc độ tối đa \| (\d{2,3}) ?km\/h\*? \| Quãng đường \| (>?\d[\d–-]* ?km\*?)/i);
  // Trang không có dòng tóm tắt: lấy ô đầu tiên của bảng thông số
  const sp = head ? head[1] : t.match(/Tốc độ tối đa \| (\d{2,3}) ?km\/h/i)?.[1];
  const rg = head ? head[2] : t.match(/Quãng đường[^|]{0,30}(?: \| [^|\d]{1,30})? \| (>?\d[\d–-]* ?km)/i)?.[1];
  const wh = t.match(/(\d{1,3}(?:,\d{1,2})?) ?Wh\/km/i);
  const specs = parseSpecs(t, sp ? Number(sp) : null);
  const listed = t.match(/Giá bán lẻ đề xuất:? \| ([\d.,]{9,11}) ?(?:VNĐ|VND|đ)/i)?.[1];
  const buy = [...new Set([...body.matchAll(/href="https:\/\/www\.yadea\.com\.vn\/san-pham\/([a-z0-9-]+)\/"/g)].map((m) => m[1]))];
  return {
    speed: sp ? Number(sp) : null,
    range: rg ? rg.replace(/\*$/, '').replace(/\s*km$/i, ' km').replace('>', 'Trên ') : null,
    whkm: wh ? Number(wh[1].replace(',', '.')) : null,
    listed: listed ? vnd(listed) : null,
    ...specs,
    buy,
  };
}

// Bảng cấu hình. Trang so sánh nhiều phiên bản (mỗi dòng có vài ô) thì lấy cột có tốc độ tối đa trùng dòng tóm tắt đầu trang.
const SPEC = {
  battery: [/^(Dung lượng ắc quy|Dung lượng pin|Loại ắc quy\/pin|Ắc quy|Pin|Pin NMC|Pin LFP|Dung lượng)$/i, /\d{2} ?V ?-?\d{1,3} ?Ah/i],
  charge: [/^(Thời gian sạc|Sạc nhanh)$/i, /\d[\d\s~–-]*(h|giờ|tiếng)\b/i],
  power: [/^Công suất (danh định|định danh|định mức)$/i, /^\d[\d.,]* ?W$/i],
  maxPower: [/^Công suất tối đa$/i, /^\d[\d.,]* ?W$/i],
  weight: [/^Khối lượng bản thân$/i, /^\d{2,3} ?kg$/i],
  brake: [/^Hệ thống phanh( \(Trước\/Sau\))?$|^Loại phanh/i, /^(?=.{3,60}$)(?!.*:$).*(tang trống|tang chống|đĩa)/i],
};
export function parseSpecs(t, speed) {
  const tk = t.split(' | ').map((x) => x.trim());
  let n = 1, col = 0;
  for (let i = 0; i < tk.length; i++) {
    if (!/^Tốc độ tối đa$/i.test(tk[i])) continue;
    const v = []; for (let j = i + 1; j < tk.length && /^\d{2,3} ?km\/h\*?$/i.test(tk[j]); j++) v.push(Number(tk[j].match(/\d+/)[0]));
    if (v.length > 1) { n = v.length; col = Math.max(0, v.indexOf(speed)); break; }
  }
  const out = {};
  for (const [k, [label, val]] of Object.entries(SPEC)) {
    // Mọi chỗ nhãn này có giá trị: trang nhiều cột ưu tiên chỗ đủ n ô; trang một mẫu lấy chỗ nhiều ô nhất (vd 2 phiên bản ắc quy)
    let best = null;
    for (let i = 0; i < tk.length; i++) {
      if (!label.test(tk[i])) continue;
      const v = []; for (let j = i + 1; j < tk.length && v.length < 4 && val.test(tk[j]); j++) v.push(tk[j]);
      if (!v.length) continue;
      if (n > 1 && v.length >= n) { best = [v[col]]; break; }
      const score = (v.join(' ').match(new RegExp(val.source.replace(/^\^|\$$/g, ''), 'gi')) || []).length;
      if (!best || score > best.score) best = Object.assign(v, { score });
    }
    if (best) out[k] = [...new Set(best.slice(0, n > 1 ? 1 : 3).map(tidy))].join(' hoặc ');
  }
  return out;
}
// "1000 w" → "1000 W", "108 Kg" → "108 kg", bỏ dấu * và ký tự ẩn; "tang chống" là lỗi gõ trên trang hãng
const tidy = (x) => x.replace(/Ah ?\* ?(\d)/g, 'Ah × $1').replace(/[\u200b*]/g, '').replace(/(\d) ?w$/i, '$1 W').replace(/(\d) ?kg$/i, '$1 kg').replace(/tang chống/gi, (m) => (m[0] === 'T' ? 'Tang trống' : 'tang trống')).replace(/\s+/g, ' ').trim();

// "yadea-orla-2024", "xe-may-dien-yadea-x-sky-h", "voltguard-u80-2pin" → "orla", "x-sky-h", "voltguard-u80"
export const norm = (slug) => slug.replace(/^xe-may-dien-/, '').replace(/^yadea-/, '').replace(/-(20\d\d|2pin)$/, '');

// Ghép mẫu trong danh mục với trang thông tin: trùng mã (đã chuẩn hoá) trước, không thì trang có đúng 1 link "Chọn mua" tới mẫu đó.
export function match(list, infos) {
  return list.map((it) => {
    let info = infos.find((i) => norm(i.slug) === norm(it.buy));
    if (!info) { const c = infos.filter((i) => i.buy.includes(it.buy)); if (c.length === 1) info = c[0]; else if (c.length > 1) info = c.find((i) => i.buy.length === 1); }
    return { ...it, price: it.price || info?.listed || null, info: info || null };
  }).filter((x) => x.price);
}

// Ghi vào dữ liệu: thay toàn bộ mẫu Yadea, giữ hãng khác. Giá đổi quá 30% → giữ giá cũ, báo lỗi.
export function merge(data, rows, today) {
  const old = Object.fromEntries(data.models.filter((m) => m.brand === 'Yadea').map((m) => [m.slug, m]));
  const changes = [], errors = [];
  const yadea = rows.map((r) => {
    const slug = `yadea-${norm(r.buy)}`;
    const o = old[slug];
    let price = r.price;
    if (o && o.price && Math.abs(price / o.price - 1) > MAX_CHANGE) { errors.push(`Yadea ${r.name}: giá ${price} đổi quá ${MAX_CHANGE * 100}% so với ${o.price}, giữ giá cũ`); price = o.price; }
    if (!o) changes.push(`Thêm Yadea ${r.name}: ${price.toLocaleString('vi-VN')} đ`);
    else if (o.price !== price) changes.push(`Yadea ${r.name}: ${o.price.toLocaleString('vi-VN')} → ${price.toLocaleString('vi-VN')} đ`);
    const url = r.info?.url || `${SITE}/san-pham/${r.buy}/`;
    return {
      slug, brand: 'Yadea', name: r.name, whkm: r.info?.whkm ?? null, price,
      speed: r.info?.speed ?? null, range: r.info?.range ?? null,
      battery: r.info?.battery ?? null, charge: r.info?.charge ?? null, power: r.info?.power ?? null, maxPower: r.info?.maxPower ?? null,
      weight: r.info?.weight ?? null, brake: r.info?.brake ?? null,
      source: { name: 'YADEA Việt Nam', url, accessed: o && o.price === price && o.source?.url === url ? o.source.accessed : today },
      priceSource: LIST,
    };
  }).sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
  for (const s of Object.keys(old)) if (!yadea.some((m) => m.slug === s)) changes.push(`Bỏ Yadea ${old[s].name} (không còn trên trang hãng)`);
  const models = [...data.models.filter((m) => m.brand !== 'Yadea'), ...yadea];
  return { data: { ...data, models }, changes, errors };
}

async function readAll(load) {
  const listHtml = await load(LIST);
  const list = parseList(listHtml);
  const links = [...new Set([...infoLinks(listHtml), ...infoLinks(await load(`${SITE}/`))])];
  const infos = [];
  for (const url of links) {
    try { infos.push({ url, slug: url.split('/').slice(-2)[0], ...parseInfo(await load(url)) }); } catch (e) { console.error(`Bỏ qua ${url}: ${e.message}`); }
  }
  return match(list, infos);
}

// Tên tệp của việc "Dò trang hãng xe": bỏ https://, / ? = & → _
const fileOf = (dir, url) => path.join(dir, url.replace(/^https?:\/\//, '').replace(/[/?=&]+/g, '_').replace(/_$/, '') + '.html');

async function main() {
  const probe = process.argv.includes('--do');
  const i = process.argv.indexOf('--thu-muc');
  const dir = i > 0 ? process.argv[i + 1] : null;
  const load = dir ? async (u) => {
    const f = fileOf(dir, u), f2 = fileOf(dir, u.replace('://www.', '://'));
    return fs.readFileSync(fs.existsSync(f) ? f : f2, 'utf8');
  } : (u) => get(u);
  const rows = await readAll(load);
  const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}<<EOF\n${v}\nEOF\n`);
  if (probe) { console.log(JSON.stringify(rows, null, 1)); return; }
  if (rows.length < MIN_MODELS) throw Object.assign(new Error(`Chỉ đọc được ${rows.length} mẫu Yadea, có thể trang hãng đổi cấu trúc. Không cập nhật.`), { code: 2 });
  const miss = rows.filter((r) => !r.info).map((r) => r.name);
  if (miss.length) console.log('Không thấy trang thông số (chỉ ghi giá):', miss.join(', '));
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const r = merge(data, rows, today);
  if (JSON.stringify(data.models) !== JSON.stringify(r.data.models)) {
    fs.writeFileSync(FILE, JSON.stringify({ ...r.data, updated: today }, null, 2) + '\n');
    out('changed', 'true');
  } else out('changed', 'false');
  out('summary', r.changes.join('\n') || 'Không đổi giá xe điện');
  console.log(r.changes.join('\n') || 'Không có thay đổi.');
  if (r.errors.length) { console.error(r.errors.join('\n')); out('error', r.errors.join('\n')); process.exitCode = 2; }
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(`Lỗi: ${e.message}`); if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `error<<EOF\n${e.message}\nEOF\n`); process.exit(e.code === 2 ? 2 : 1); });
