// Đọc giá niêm yết từng phiên bản + thông số kỹ thuật từ trang chính thức của Honda Việt Nam và Yamaha Motor Việt Nam.
//   node scripts/cap-nhat-xe.js --do        chỉ đọc, in JSON ra màn hình (không ghi gì)
//   node scripts/cap-nhat-xe.js             đọc rồi cập nhật data/xe.json (giá, phiên bản, thông số; thêm mẫu mới)
//
// Phạm vi: xe xăng đến 175 cc (bằng A1) đang bán; bỏ phân khối lớn và xe điện (web tính tiền xăng).
// Chỉ ghi số đọc được trên trang hãng. Không đọc được → để trống, không đoán.
// Giá một phiên bản đổi quá 30% hoặc trang đổi cấu trúc → không ghi mẫu đó, báo lỗi (Action mở Issue).
import fs from 'node:fs';

const UA = 'Mozilla/5.0 (compatible; CamNangXeVietBot/1.0; +https://camnangxeviet.com/gioi-thieu)';
const FILE = new URL('../data/xe.json', import.meta.url);
export const HONDA = 'https://www.honda.com.vn/xe-may/san-pham';
export const YAMAHA = 'https://yamaha-motor.com.vn/xe/';
export const MAX_CC = 175;
export const MAX_CHANGE = 0.3;
const HONDA_TYPES = { 1: 'xe-so', 2: 'tay-ga', 3: 'con-tay' }; // ?category= trên trang Honda; 4 = phân khối lớn (bỏ)
const YAMAHA_CATS = { 'xe-tay-ga': 'tay-ga', 'xe-so': 'xe-so', 'xe-the-thao': 'con-tay' }; // bỏ xe-dien
const YAMAHA_CON_TAY = /exciter/i; // Yamaha xếp Exciter vào "xe số" nhưng là xe côn tay

export async function get(url, { tries = 3, fetchFn = fetch, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetchFn(url, { headers: { 'user-agent': UA, 'accept-language': 'vi' }, signal: AbortSignal.timeout(30000) });
      if (r.status === 200) return await r.text();
      last = new Error(`HTTP ${r.status}`);
      if (r.status < 500) break;
    } catch (e) { last = e; }
    if (i < tries - 1) await wait(5000 * (i + 1));
  }
  throw new Error(`Không tải được ${url}: ${last?.cause?.code || last?.message}`);
}

// ---------- Đọc chữ ----------
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#8211;/g, '–').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
export const clean = (html) => decode(String(html).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
// "1.925", "1,975", "155.1", "6,59" → số. Dấu chấm/phẩy + đúng 3 chữ số sau = phân cách nghìn.
export function num(s) {
  if (s == null) return null;
  const m = String(s).match(/\d+(?:[.,]\d+)*/);
  if (!m) return null;
  let t = m[0];
  if (/^\d{1,3}([.,]\d{3})+$/.test(t) && !/^\d{1,3}[.,]\d{3}$/.test(t)) t = t.replace(/[.,]/g, ''); // 36.808.363
  else if (/^\d{1,2}[.,]\d{3}$/.test(t) && Number(t.replace(/[.,]/g, '')) >= 1000) t = t.replace(/[.,]/g, ''); // 1.925 mm, 7.500 vòng
  else t = t.replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
const price = (s) => { const n = Number(String(s).replace(/\D/g, '')); return n >= 5e6 && n <= 5e8 ? n : null; };

// Bảng thông số → { nhãn: giá trị } (Honda: spec-item-label/value; Yamaha: bảng th/td hoặc dt/dd)
export function specTable(html) {
  const out = {};
  for (const m of html.matchAll(/spec-item-label">([\s\S]*?)<\/div>\s*<div[^>]*spec-item-value">([\s\S]*?)<\/div>/g)) out[clean(m[1])] = clean(m[2]);
  for (const m of html.matchAll(/<tr[^>]*>\s*<t[hd][^>]*>([\s\S]*?)<\/t[hd]>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/g)) { const k = clean(m[1]); if (k && !(k in out)) out[k] = clean(m[2]); }
  for (const m of html.matchAll(/class="lttl">([\s\S]*?)<\/p>\s*<p class="text">([\s\S]*?)<\/p>/g)) { const k = clean(m[1]); if (k && !(k in out)) out[k] = clean(m[2]); }
  for (const m of html.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)) { const k = clean(m[1]); if (k && !(k in out)) out[k] = clean(m[2]); }
  return out;
}
const pick = (t, ...res) => { for (const re of res) for (const [k, v] of Object.entries(t)) if (re.test(k)) return v; return null; };

// Thông số chuẩn hoá từ bảng của hãng
export function specsFrom(t, pageText = '') {
  const pw = pick(t, /^Công suất tối đa/i);
  const tq = pick(t, /^(Moment|Mô men|Mô-men)/i);
  const rpm = (s) => { const m = String(s || '').match(/\/\s*([\d.,]+)\s*(vòng|rpm)/i); return m ? num(m[1]) : null; };
  const wLabel = Object.keys(t).find((k) => /^(Khối lượng|Trọng lượng)/i.test(k)) || null;
  const l100raw = pick(t, /tiêu thụ nhiên liệu/i);
  const s = {
    cc: num(pick(t, /^Dung tích (xy|xi)[ -]?lanh/i)),
    l100: num(l100raw),
    udc: /\*/.test(l100raw || '') && /UDC/.test(pageText),
    tank: num(pick(t, /^Dung tích bình xăng/i)),
    power: pw && /kW/i.test(pw) ? { kw: num(pw), rpm: rpm(pw) } : null,
    torque: tq ? { nm: num(tq), rpm: rpm(tq) } : null,
    weight: wLabel ? { kg: num(t[wLabel]), label: wLabel.replace(/\s*\(.*\)$/, '') } : null,
    seatHeight: num(pick(t, /^Độ cao yên/i)),
    frontBrake: pick(t, /^Phanh trước/i),
    rearBrake: pick(t, /^Phanh sau/i),
    trunk: num(pick(t, /^(Ngăn chứa đồ|Dung tích cốp|Cốp)/i)),
  };
  if (s.power && !(s.power.kw > 1 && s.power.kw < 40)) s.power = null;
  if (s.torque && !(s.torque.nm > 1 && s.torque.nm < 60)) s.torque = null;
  if (s.weight && !(s.weight.kg > 50 && s.weight.kg < 300)) s.weight = null;
  if (!(s.seatHeight > 600 && s.seatHeight < 950)) s.seatHeight = null;
  if (!(s.l100 > 0.5 && s.l100 < 10)) s.l100 = null;
  if (!(s.tank > 1 && s.tank < 20)) s.tank = null;
  if (!(s.trunk > 1 && s.trunk < 60)) s.trunk = null;
  return s;
}

// Cốp: câu kiểu "Hộc đựng đồ dung tích lớn 23,2 lít" / "cốp xe ... trên 37 lít" trong phần giới thiệu
export function trunkFromText(text) {
  const m = text.match(/(?:hộc đựng đồ dưới yên|hộc đựng đồ|cốp(?: xe| đựng đồ)?|ngăn chứa đồ)[^.]{0,80}?((?:trên|lên (?:đến|tới)|tới)\s*)?(\d{1,2}(?:[.,]\d)?)\s*(?:lít|L)\b/i);
  if (!m) return null;
  const litres = num(m[2]);
  return litres > 5 && litres < 60 ? { litres, ...(m[1] ? { note: `${m[1].trim()} ${String(litres).replace('.', ',')} lít` } : {}) } : null;
}

// ---------- Honda ----------
export function hondaList(html) {
  // <div ... aria-label="Vision"> <a href="/xe-may/san-pham/vision?category=2 " ...>
  const out = new Map();
  for (const m of html.matchAll(/aria-label="([^"]+)">\s*<a href="\/xe-may\/san-pham\/([a-z0-9-]+)\?category=(\d)\s*"/g)) {
    const [, name, key, cat] = m;
    if (!HONDA_TYPES[cat] || out.has(key)) continue;
    out.set(key, { url: `${HONDA}/${key}?category=${cat}`, key, type: HONDA_TYPES[cat], name: decode(name).trim() });
  }
  return [...out.values()];
}

// Phiên bản + giá: mỗi khối motor-360-container (một màu) có data-label_model và giá; gộp theo phiên bản, lấy giá thấp nhất
export function hondaVersions(html) {
  const map = new Map();
  for (const chunk of html.split('motor-360-container').slice(1)) {
    const label = chunk.match(/^[^>]*data-label_model\s*=\s*"([^"]+)"/)?.[1];
    const p = price(chunk.match(/proposal-price"\s*>\s*([\d.]+)/)?.[1] || '');
    if (!label || !p) continue;
    const key = clean(label);
    map.set(key, Math.min(map.get(key) ?? Infinity, p));
  }
  return [...map].map(([label, p]) => ({ label, price: p }));
}

// Honda không ghi phanh trong bảng thông số; chỉ biết có nhắc ABS / CBS trong phần giới thiệu.
// Ghi câu chung (không đoán phiên bản nào có); xe đã kiểm tra tay có brakeManual giữ câu chi tiết.
export function hondaBrake(text) {
  if (/chống bó cứng phanh|phanh ABS|\bABS\b/i.test(text)) return { text: 'Có ABS (có thể chỉ ở một số phiên bản, xem trang hãng)', abs: 'mot-so-ban' };
  if (/phanh kết hợp|\bCBS\b|Combi Brake/i.test(text)) return { text: 'Phanh kết hợp CBS', abs: 'khong' };
  return null;
}

const sentence = (t) => { const x = t.trim().toLowerCase(); return x ? x[0].toUpperCase() + x.slice(1) : x; };

// Một trang Honda có thể gộp 2 xe (Air Blade 160/125, SH160i/125i): tách theo số dung tích trong tên phiên bản.
// Bảng thông số trên trang chỉ thuộc một bản (theo dung tích xi-lanh), bản kia để trống thông số máy.
export function hondaSplit(it, versions, specs) {
  const ccOf = (n) => n.match(/(?:^|\D)(1\d\d|[2-9]\d\d)i?\b/)?.[1];
  const groups = new Map();
  for (const v of versions) { const c = ccOf(v.label) || ''; if (!groups.has(c)) groups.set(c, []); groups.get(c).push(v); }
  const named = [...groups.keys()].filter(Boolean);
  const nameOf = (v) => { const n = sentence(v.label.replace(/^.*?phiên bản\s+/i, '')); return !n || n.toLowerCase() === it.name.toLowerCase() ? 'Tiêu chuẩn' : n; };
  if (named.length < 2) return [{ ...it, versions: versions.map((v) => ({ name: nameOf(v), price: v.price })), specs }];
  const tableCc = specs.cc ? (specs.cc > 140 ? named.find((c) => Number(c) >= 140) : named.find((c) => Number(c) < 140)) : null;
  const base = it.name.replace(/\s*\d{3}i?\s*\/\s*\d{3}i?.*$/, '').trim();
  const suffix = /\d{3}i\s*\//.test(it.name) ? 'i' : '';
  return named.map((c) => ({
    ...it, key: `${it.key}#${c}`, name: `${base}${/\s$/.test(base) || !/[a-z]$/i.test(base) ? '' : ' '}${c}${suffix}`.replace(/(SH)\s(\d)/, '$1$2'),
    versions: groups.get(c).map((v) => ({ name: nameOf(v), price: v.price })),
    specs: c === tableCc ? specs : { ...specsFrom({}), cc: null },
  }));
}

// Ô chọn phiên bản: <select name="version"><option value="103">Phiên bản Thể thao</option>…
// Trang chỉ dựng sẵn giá của 1 phiên bản; phiên bản khác mở bằng ?version=ID.
export function hondaVersionOptions(html) {
  const sel = html.match(/<select\s+name\s*=\s*["']version["'][^>]*>([\s\S]*?)<\/select>/i)?.[1] || '';
  const seen = new Map();
  for (const m of sel.matchAll(/<option\s+value\s*=\s*["']?(\d+)["']?[^>]*>([^<]+)<\/option>/gi)) if (!seen.has(m[1])) seen.set(m[1], clean(m[2]));
  return [...seen].map(([id, label]) => ({ id, label }));
}

async function hondaAllVersions(url, html, fetchText, log = () => {}) {
  const opts = hondaVersionOptions(html);
  if (opts.length < 2) { if (/name=.version/.test(html)) log(`Honda ${url}: thấy ô phiên bản nhưng đọc được ${opts.length} lựa chọn`); return hondaVersions(html); }
  const out = [];
  for (const o of opts) {
    const page = o === opts[0] ? html : await fetchText(`${url}${url.includes("?") ? "&" : "?"}version=${o.id}`);
    const v = hondaVersions(page).find((x) => x.label === o.label);
    if (v) out.push(v); else log(`Honda ${url}: không thấy giá phiên bản ${o.label} (thấy: ${hondaVersions(page).map((x) => x.label).join(', ') || 'không có'})`);
  }
  return out;
}

async function honda(fetchText, log) {
  const items = hondaList(await fetchText(HONDA));
  const out = [];
  for (const it of items) {
    try {
      const html = await fetchText(it.url);
      const text = clean(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' '));
      const s = specsFrom(specTable(html), text);
      for (const part of hondaSplit(it, await hondaAllVersions(it.url, html, fetchText, log), s)) {
        out.push({ brand: 'Honda', ...part, trunk: s.trunk ? { litres: s.trunk } : trunkFromText(text), brake: hondaBrake(text) });
      }
    } catch (e) { log(`Honda ${it.key}: ${e.message}`); }
  }
  return out;
}

// ---------- Yamaha ----------
export function yamahaCats(html) {
  // Trong menu: nhóm loại xe (xe-tay-ga…) chứa link dòng xe (loai-xe/janus…)
  const out = [];
  const groups = html.split(/href="https:\/\/yamaha-motor\.com\.vn\/xe\/loai-xe\/(xe-tay-ga|xe-so|xe-dien|xe-the-thao)\/"/).slice(1);
  for (let i = 0; i < groups.length; i += 2) {
    const type = YAMAHA_CATS[groups[i]];
    if (!type) continue;
    for (const m of groups[i + 1].matchAll(/href="(https:\/\/yamaha-motor\.com\.vn\/xe\/([a-z0-9-]+)\/)"[^>]*>[\s\S]*?submenu-item__name">([^<]+)</g)) {
      if (m[2] === 'loai-xe') continue;
      out.push({ firstUrl: m[1], name: clean(m[3]), type });
    }
  }
  return out;
}

// Trang dòng xe /xe/loai-xe/<dòng>/: các khối c-prodbox (phiên bản) – không lấy mục "Có thể bạn quan tâm"
export function yamahaModelPage(html) {
  const main = html.split(/CÓ THỂ BẠN QUAN T/i)[0];
  const out = [];
  for (const m of main.matchAll(/class="c-prodbox[^"]*">\s*<a href="(https:\/\/yamaha-motor\.com\.vn\/xe\/[a-z0-9-]+\/)">\s*<h3[^>]*>([^<]+)<\/h3>\s*<p[^>]*c-prodbox__price[^>]*>([\s\S]*?)<\/p>/g)) {
    out.push({ url: m[1], name: clean(m[2]), price: price(clean(m[3])) });
  }
  return out;
}
export const yamahaPages = (html) => [...new Set([...html.matchAll(/href="(https:\/\/yamaha-motor\.com\.vn\/xe\/loai-xe\/[a-z0-9-]+\/page\/\d+\/)"/g)].map((m) => m[1]))];
export const yamahaCategoryOf = (html) => html.match(/href="(https:\/\/yamaha-motor\.com\.vn\/xe\/loai-xe\/(?!xe-tay-ga|xe-so|xe-dien|xe-the-thao)[a-z0-9-]+\/)"[^>]*class="[^"]*(?:cate|breadcrumb)/)?.[1]
  || html.match(/cate-year[\s\S]{0,600}?href="(https:\/\/yamaha-motor\.com\.vn\/xe\/loai-xe\/[a-z0-9-]+\/)"/)?.[1] || null;

export function yamahaVersionName(title, modelName) {
  // "Janus phiên bản đặc biệt 2025" → "Đặc biệt 2025"; "Exciter 155 VVA phiên bản tiêu chuẩn" → "Tiêu chuẩn";
  // "PG-1 ABS mới phiên bản cao cấp" → "ABS cao cấp"; "Sirius phanh cơ" → "Phanh cơ"
  const words = new Set(modelName.toLowerCase().split(/\s+/));
  let t = clean(title).replace(/^[-–\s]+/, '');
  const tokens = t.split(/\s+/);
  while (tokens.length && (words.has(tokens[0].toLowerCase()) || /^(yamaha|\d{3}|vva|vva-abs|hybrid|finn|fi|hoàn|toàn|mới)$/i.test(tokens[0]))) tokens.shift();
  t = tokens.join(' ').replace(/\bphiên bản\s*/gi, '').replace(/\b(mới|hoàn toàn mới|màu mới)\b/gi, '').replace(/^[-–\s]+/, '').replace(/\s+/g, ' ').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : 'Tiêu chuẩn';
}

async function yamaha(fetchText, log) {
  const home = await fetchText(YAMAHA);
  const cats = yamahaCats(home);
  const catLinks = [...new Set([...home.matchAll(/href="(https:\/\/yamaha-motor\.com\.vn\/xe\/loai-xe\/([a-z0-9-]+)\/)"/g)].map((m) => m[1]))]
    .filter((u) => !/loai-xe\/(xe-tay-ga|xe-so|xe-dien|xe-the-thao)\/$/.test(u));
  const out = [];
  for (const c of cats) {
    try {
      // Tìm trang dòng xe chứa phiên bản đầu tiên trong menu
      const catUrl = categoryFor(c, catLinks);
      if (catUrl && out.some((o) => o.category === catUrl)) continue; // 2 mục menu cùng một dòng xe (Exciter, Exciter TCS)
      let versions = [];
      if (catUrl) {
        const first = await fetchText(catUrl);
        versions = yamahaModelPage(first);
        for (const p of yamahaPages(first)) versions.push(...yamahaModelPage(await fetchText(p)));
      }
      if (!versions.length) versions = [{ url: c.firstUrl, name: c.name, price: null }];
      versions = [...new Map(versions.map((v) => [v.url, v])).values()];
      // Thông số + giá chính xác: đọc từng trang phiên bản
      const detail = [];
      for (const v of versions) {
        const html = await fetchText(v.url);
        const text = clean(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' '));
        const title = clean(html.match(/<h1[^>]*class="ttl"[^>]*>([\s\S]*?)<\/h1>/)?.[1] || v.name);
        const p = price(clean(html.match(/prodprice[^>]*>([\s\S]*?)<\/span>\s*<\/p>/)?.[1] || '')) || v.price;
        const s = specsFrom(specTable(html), text);
        detail.push({ url: v.url, title, name: yamahaVersionName(title, c.name), price: p, specs: s, text });
      }
      const base = detail.find((d) => d.url === c.firstUrl) || detail.find((d) => d.price) || detail[0];
      const priced = currentVersions(detail, base);
      const type = YAMAHA_CON_TAY.test(c.name) ? 'con-tay' : c.type;
      const brakeOf = (s) => (s.frontBrake ? `${s.frontBrake.replace(/\s*;.*$/, '')} / ${s.rearBrake || '?'}` : null);
      out.push({
        brand: 'Yamaha', key: (catUrl || c.firstUrl).split('/').slice(-2)[0], url: base.url, category: catUrl, name: c.name, type,
        versions: priced.map((d) => ({ name: d.name, price: d.price, url: d.url, ...(brakeOf(d.specs) ? { brake: brakeOf(d.specs) } : {}) })),
        specs: base.specs,
        trunk: base.specs.trunk ? { litres: base.specs.trunk } : trunkFromText(detail.map((d) => d.text).join(' ')),
        brake: yamahaBrake(priced.length ? priced : detail),
      });
    } catch (e) { log(`Yamaha ${c.name}: ${e.message}`); }
  }
  return out;
}

// Dòng xe ứng với một mục menu: slug dòng xe dài nhất là tiền tố của slug phiên bản đầu (sirius-fi > sirius),
// không có thì dòng xe chứa từ đầu của tên (janus → janus-hoan-toan-moi)
export function categoryFor(c, catLinks) {
  const first = c.firstUrl.split('/').slice(-2)[0];
  const slugOf = (u) => u.split('/').slice(-2)[0];
  const pre = catLinks.filter((u) => first.startsWith(`${slugOf(u)}-`)).sort((a, b) => slugOf(b).length - slugOf(a).length)[0];
  if (pre) return pre;
  const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
  const whole = norm(c.name), head = norm(c.name.split(/\s+/)[0]);
  return catLinks.find((u) => norm(slugOf(u)) === whole) || catLinks.find((u) => norm(slugOf(u)).startsWith(head)) || null;
}

// Phiên bản đang bán: bỏ bản khác dung tích (Exciter 150 trong dòng Exciter 155), bản cùng tên chỉ giữ đời mới nhất
export function currentVersions(detail, base) {
  const cc = (t) => t.match(/\b(1\d\d)\b/)?.[1];
  const baseCc = cc(base.title || '');
  const list = detail.filter((d) => d.price && (!baseCc || !cc(d.title || '') || cc(d.title) === baseCc));
  const byName = new Map();
  for (const d of list) {
    const year = Number(d.name.match(/\b(20\d\d)\b/)?.[1] || 0);
    const key = d.name.replace(/\b20\d\d\b/, '').trim().toLowerCase();
    const prev = byName.get(key);
    if (!prev || year > prev.year || (year === prev.year && d.price < prev.price)) byName.set(key, { ...d, year });
  }
  return [...byName.values()].map((d) => ({ ...d, name: d.name.replace(/\s*\b20\d\d\b/, '').trim() || d.name })).sort((a, b) => a.price - b.price);
}

export function yamahaBrake(vs) {
  const has = vs.map((v) => /ABS/i.test(`${v.specs.frontBrake} ${v.specs.rearBrake} ${v.name}`));
  const front = vs[0]?.specs.frontBrake || '';
  const rear = vs[0]?.specs.rearBrake || '';
  if (!front) return null;
  const kind = (x) => { const d = /đĩa/i.test(x), t = /tang trống|đùm/i.test(x); return d && t ? 'đĩa hoặc tang trống (tùy bản)' : d ? 'đĩa' : t ? 'tang trống' : 'không rõ'; };
  const f = kind(front);
  const base = `${f[0].toUpperCase()}${f.slice(1)} trước, ${kind(rear)} sau`;
  if (has.every(Boolean)) return { text: `${base}, ABS`, abs: 'co' };
  if (has.some(Boolean)) return { text: `${base}; ABS ở bản ${vs.filter((_, i) => has[i]).map((v) => v.name).join(', ')}`, abs: 'mot-so-ban' };
  return { text: `${base}, không ABS`, abs: 'khong' };
}

// ---------- Gộp vào data/xe.json ----------
const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function merge(data, scraped, today) {
  const errors = [], changes = [], skipped = [];
  const models = data.models.map((m) => ({ ...m }));
  for (const sc of scraped) {
    const s = sc.specs;
    const vers = sc.versions.filter((v) => v.price);
    let m = models.find((x) => x.official?.key === sc.key && x.brand === sc.brand);
    const isNew = !m;
    if (isNew && s.cc && s.cc > MAX_CC) continue; // phân khối lớn: không tự thêm, xe đã thêm tay (SH350i) vẫn cập nhật
    if (isNew && !s.cc && !s.l100) { // xe điện, hoặc nửa không có bảng thông số của trang gộp 2 xe
      if (sc.key.includes('#')) skipped.push(`${sc.brand} ${sc.name}: trang hãng chỉ có bảng thông số của bản kia`);
      continue;
    }
    if (isNew) {
      if (!vers.length || !s.l100 || !s.tank) { skipped.push(`${sc.brand} ${sc.name}: hãng chưa công bố đủ giá/ăn xăng/bình xăng`); continue; }
      let slug = slugify(`${sc.name}`.replace(/^Honda |^Yamaha /i, ''));
      if (models.some((x) => x.slug === slug)) slug = slugify(`${sc.brand} ${sc.name}`);
      m = { slug, brand: sc.brand, name: sc.name.replace(/^Honda |^Yamaha /i, ''), type: sc.type, status: 'dang-ban', years: null, cc: null, fuel: null, tank: null, price: null, sources: [], verified: true };
      models.push(m);
      changes.push(`Thêm mẫu mới: ${sc.brand} ${m.name}`);
    }
    // Giá: so với giá cũ từng phiên bản
    if (vers.length) {
      const old = new Map((m.versions || []).map((v) => [v.name, v.price]));
      const bad = vers.filter((v) => old.has(v.name) && Math.abs(v.price / old.get(v.name) - 1) > MAX_CHANGE);
      const oldMin = m.price?.min, newMin = Math.min(...vers.map((v) => v.price));
      if (oldMin && Math.abs(newMin / oldMin - 1) > MAX_CHANGE) bad.push({ name: 'giá thấp nhất', price: newMin }), old.set('giá thấp nhất', oldMin);
      if (bad.length) { errors.push(`${m.slug}: giá đổi quá ${MAX_CHANGE * 100}% (${bad.map((v) => `${v.name} ${old.get(v.name)} → ${v.price}`).join('; ')}), giữ giá cũ`); }
      else {
        const next = vers.map((v) => ({ name: v.name, price: v.price, ...(v.brake ? { brake: v.brake } : {}) })).sort((a, b) => a.price - b.price); // rẻ nhất trước, như trước giờ
        const min = Math.min(...next.map((v) => v.price)), max = Math.max(...next.map((v) => v.price));
        const before = JSON.stringify([m.price, (m.versions || []).map((v) => [v.name, v.price])]);
        const after = JSON.stringify([{ min, max }, next.map((v) => [v.name, v.price])]);
        if (before !== after && !isNew) changes.push(m.price && m.price.min === min && m.price.max === max ? `${m.slug}: cập nhật danh sách phiên bản (giá thấp–cao không đổi)` : `${m.slug}: giá ${m.price ? `${m.price.min}–${m.price.max}` : 'chưa có'} → ${min}–${max}`);
        m.versions = next; m.price = { min, max };
      }
    }
    // Thông số (chỉ ghi khi đọc được; số cũ giữ nguyên nếu lần này không đọc được)
    if (s.l100) m.fuel = { l100: s.l100, method: s.udc ? 'udc' : (m.fuel?.method || 'cu') };
    if (s.tank) m.tank = s.tank;
    if (s.cc) m.cc = s.cc;
    const sp = { ...(m.specs || {}) };
    const readSpec = ['power', 'torque', 'weight', 'seatHeight'].filter((k) => s[k]);
    for (const k of readSpec) sp[k] = s[k];
    if (sc.trunk && !m.specs?.trunkManual) sp.trunk = sc.trunk;
    if (sc.brake && !m.specs?.brakeManual) sp.brake = sc.brake;
    if (readSpec.length || !sp.source) sp.source = sc.url; // số cũ lấy nơi khác (catalog) thì giữ nguồn cũ
    for (const k of Object.keys(sp)) if (sp[k] === undefined) delete sp[k];
    m.specs = sp;
    m.official = { key: sc.key, url: sc.url, ...(sc.category ? { category: sc.category } : {}) };
    const label = sc.brand === 'Honda' ? 'Honda Việt Nam – trang sản phẩm' : 'Yamaha Motor Việt Nam – trang sản phẩm';
    m.sources = [{ name: label, url: sc.url, accessed: today }, ...(m.sources || []).filter((x) => x.url !== sc.url && !/trang sản phẩm$/.test(x.name))];
    m.verified = true;
    delete m.priceNote; // giá giờ lấy thẳng từ trang hãng
  }
  return { data: { ...data, updated: today, models }, errors, changes, skipped };
}

async function main() {
  const probe = process.argv.includes('--do');
  const log = (s) => console.error(s);
  const scraped = [...await honda((u) => get(u), log), ...await yamaha((u) => get(u), log)];
  const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}<<EOF\n${v}\nEOF\n`);
  if (probe) { console.log(JSON.stringify(scraped.map(({ text, ...x }) => x), null, 1)); return; }
  if (scraped.length < 10) throw Object.assign(new Error(`Chỉ đọc được ${scraped.length} mẫu xe, có thể trang hãng đổi cấu trúc. Không cập nhật.`), { code: 2 });
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const r = merge(data, scraped, today);
  const before = JSON.stringify(data.models), after = JSON.stringify(r.data.models);
  if (before !== after) {
    fs.writeFileSync(FILE, JSON.stringify(r.data, null, 2) + '\n');
    out('changed', 'true');
  } else out('changed', 'false');
  out('summary', r.changes.length ? r.changes.join('\n') : 'Không đổi giá');
  console.log(r.changes.join('\n') || 'Không có thay đổi giá.');
  if (r.skipped.length) console.log('Chưa thêm (thiếu số liệu):\n' + r.skipped.join('\n'));
  if (r.errors.length) { console.error(r.errors.join('\n')); out('error', r.errors.join('\n')); process.exitCode = 2; }
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(`Lỗi: ${e.message}`); if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `error<<EOF\n${e.message}\nEOF\n`); process.exit(e.code === 2 ? 2 : 1); });
