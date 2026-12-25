// Tải ảnh ô tô về public/img/o-to/<mã>/ và ghi data/o-to-anh.json (chạy trong việc "Tải ảnh ô tô" trên GitHub,
// vì trang hãng chặn mạng của máy làm việc). Cần sharp: npm i --no-save sharp
//   node scripts/tai-anh-o-to.js                  mọi hãng
//   node scripts/tai-anh-o-to.js --hang honda,kia chỉ các hãng này (mẫu khác giữ nguyên)
//   node scripts/tai-anh-o-to.js --do             chỉ đọc trang, in số màu/khung (không tải ảnh)
//
// Trang hãng có ảnh xoay (Honda 36 khung, Kia 72, MG ~26) thì lấy đủ màu + khung xoay của phiên bản đầu trang.
// Còn lại: ảnh chỉ định (STILL, khi trang V-Car thiếu ảnh hoặc sai đời xe), rồi ảnh đại diện trang VnExpress V-Car.
// Mẫu nào cũng có thêm ảnh nhỏ <màu>-<băm>-nho.webp (danh sách xe); --nho: chỉ tạo ảnh nhỏ còn thiếu.
// Mỗi màu: <màu>-<băm>.webp (khung đầu) + <màu>-<băm>-360.webp (các khung ghép lưới COLS cột). Băm theo link ảnh nguồn:
// nguồn không đổi thì không tải lại, không đổi tệp.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { get } from './cap-nhat-xe.js';

const ROOT = new URL('..', import.meta.url).pathname;
const FILE = path.join(ROOT, 'data/o-to-anh.json');
const IMG = path.join(ROOT, 'public/img/o-to');
const SPECS = path.join(ROOT, 'data/o-to-thong-so.json');
export const W = 640; // bề ngang mỗi khung
export const MAX_FRAMES = 24; // 15° một khung
export const MAX_SPIN = 8; // màu thứ 9 trở đi chỉ có ảnh tĩnh (giữ repo nhẹ)
export const COLS = 6;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

// ---------- Đọc chữ ----------
const ent = (s) => String(s).replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const strip = (s) => ent(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const jsonAttr = (s) => { try { return JSON.parse(ent(s).replace(/\\\//g, '/')); } catch { return null; } };
export const slugify = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mau';
const hex6 = (h) => {
  if (!h) return null;
  const m = String(h).trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  const x = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  return '#' + x.toLowerCase();
};
// Bớt khung khi nguồn có quá nhiều (Kia 72 → 36): lấy cách đều
export const thin = (list, max = MAX_FRAMES) => (list.length <= max ? list : Array.from({ length: max }, (_, i) => list[Math.floor((i * list.length) / max)]));

// Tên màu gần đúng theo mã màu (MG chỉ ghi mã màu, không ghi tên)
const NAMED = [['Đen', [20, 20, 20]], ['Trắng', [245, 245, 245]], ['Bạc', [190, 190, 190]], ['Xám', [110, 110, 110]], ['Đỏ', [200, 30, 40]],
  ['Xanh dương', [30, 70, 160]], ['Xanh lá', [60, 130, 70]], ['Vàng', [220, 175, 45]], ['Cam', [230, 110, 30]], ['Nâu', [110, 75, 50]], ['Be', [215, 195, 160]]];
export function colorName(hex) {
  const n = parseInt(hex.slice(1), 16), rgb = [n >> 16, (n >> 8) & 255, n & 255];
  return NAMED.map(([name, c]) => [name, c.reduce((s, v, i) => s + (v - rgb[i]) ** 2, 0)]).sort((a, b) => a[1] - b[1])[0][0];
}

// ---------- Bộ đọc từng hãng: trả về [{ slug, url, name, version, colors: [{ name, hex, swatch?, frames: [link] }] }] ----------
const HONDA = { 2: 'honda-city', 18: 'honda-br-v', 19: 'honda-civic', 20: 'honda-civic-type-r', 21: 'honda-hr-v', 17: 'honda-cr-v' };
const KIA = {
  morning: 'kia-morning', 'new-morning-2025': 'kia-new-morning', soluto: 'kia-soluto', 'the-new-k3': 'kia-k3', 'kia-k5': 'kia-k5',
  'new-sonet': 'kia-new-sonet', 'new-seltos': 'kia-new-seltos', carens: 'kia-carens', 'carens-clavis': 'kia-carens-clavis',
  'kia-sportage': 'kia-sportage', 'new-sportage': 'kia-new-sportage', 'sorento-hybrid': 'kia-sorento-hybrid',
  'sorento-plug-in-hybrid': 'kia-sorento-plug-in-hybrid', 'new-sorento': 'kia-new-sorento', 'new-carnival': 'kia-new-carnival',
};
const MG = {
  mg5: 'mg5', 'mg-gt': 'mg-gt', 'mg-zs': 'mg-zs', g50: 'mg-g50', 'mg-urban': 'mg-urban', 'all-new-zs': 'mg-zs-hoan-toan-moi',
  'mg-hs': 'mg-hs', mg7: 'mg7', cyberster: 'mg-cyberster',
};

// Honda: phiên bản đầu ô chọn; mỗi màu: data-model ↔ khung xoay data-label_model, tên màu, ảnh ô màu
export function parseHonda(html) {
  const h = String(html);
  const ver = h.match(/id="selectVersion2"[\s\S]*?<option value="(\d+)">([^<]+)</);
  if (!ver) return null;
  const [, vid, vname] = ver;
  const frames = {};
  for (const m of h.matchAll(/data-version\s*=\s*(\d+)\s+data-label_model="(\d+)"[\s\S]*?data-image="([^"]+)"/g)) {
    if (m[1] === vid) frames[m[2]] = jsonAttr(m[3]) || [];
  }
  const colors = [];
  for (const m of h.matchAll(/class="color-picker" data-version = (\d+) data-model="(\d+)"[^>]*>\s*<img src="([^"]+)"[\s\S]*?class="color-name[^"]*"[^>]*>([\s\S]*?)<\/div>/g)) {
    if (m[1] !== vid || !frames[m[2]]?.length) continue;
    colors.push({ name: strip(m[4]), hex: null, swatch: m[3], frames: frames[m[2]] });
  }
  return { version: strip(vname), colors };
}

// Kia: khối __product_detail_feature_360: mỗi màu là 1 trang trượt (ảnh xoay data-image-list hoặc ảnh tĩnh no-360),
// tên màu data-name, mã màu data-color cùng thứ tự
export function parseKia(html) {
  const h = String(html);
  const i = h.indexOf('__product_detail_feature_360');
  if (i < 0) return null;
  const sec = h.slice(i, h.indexOf('</section>', i));
  const slides = sec.split('class="swiper-slide"').slice(1).map((s) => {
    const list = s.match(/data-image-list="([^"]+)"/);
    if (list) return jsonAttr(list[1]) || [];
    const img = s.match(/<img src="([^"]+)"/);
    return img ? [img[1]] : [];
  });
  const names = jsonAttr(sec.match(/data-name="([^"]+)"/)?.[1] || '[]') || [];
  const hexes = jsonAttr((sec.match(/data-color=(\[[^\]>]*\]|"[^"]*")/)?.[1] || '[]').replace(/^"|"$/g, '')) || [];
  // "Xanh rêu - JUG", "Đỏ Tươi [CR5]", "xanh M4B" → bỏ mã sơn, viết hoa chữ đầu
  const clean = (n) => n.replace(/\s*[[(-]\s*[A-Z0-9]{2,4}\]?\)?\s*$/, '').replace(/\s+(?=[A-Z0-9]{3}$)(?=\S*\d|[A-Z]{3}$)\S+$/, '').trim();
  const colors = slides.map((frames, k) => {
    const n = clean(names[k] || `Màu ${k + 1}`);
    return { name: n.charAt(0).toUpperCase() + n.slice(1), hex: hex6(hexes[k]), frames };
  }).filter((c) => c.frames.length);
  // Xe 2 tông: "Cam đen" cùng mã màu với "Cam" → nóc đen (chấm màu chia đôi)
  for (const c of colors) {
    const base = c.name.match(/^(.+) đen$/i)?.[1];
    if (base && colors.some((x) => x !== c && x.hex === c.hex && x.name.toLowerCase() === base.toLowerCase())) c.hex2 = '#000000';
  }
  return { version: '', colors }; // trang Kia không ghi ảnh xoay của bản nào
}

// MG: mỗi phiên bản 1 khối box-360 (tên bản tt-product__car ngay trước), màu = nút box-car-red có mã màu + danh sách khung
export function parseMG(html) {
  const h = String(html);
  const vname = strip(h.match(/class="tt-product__car">([^<]+)</)?.[1] || '');
  const i = h.indexOf('class="box-color"');
  if (i < 0) return null;
  const box = h.slice(i, h.indexOf('</div>', i)); // trong khối chỉ có <a>, <i>: </div> đầu tiên là hết khối
  const colors = [];
  for (const m of box.matchAll(/background-color:\s*(#[0-9a-f]{3,6})[^"]*"[^>]*class="box-car-red[^"]*"\s+data-image-list-x='([^']+)'/gi)) {
    const frames = jsonAttr(m[2]) || [];
    const hex = hex6(m[1]);
    if (frames.length && hex) colors.push({ name: colorName(hex), hex, frames });
  }
  // Tên màu trùng (2 màu cùng gần "Đỏ"): đánh số
  const seen = {};
  for (const c of colors) { seen[c.name] = (seen[c.name] || 0) + 1; if (seen[c.name] > 1) c.name += ` ${seen[c.name]}`; }
  return { version: vname, colors };
}

// Volvo (đại lý): khối volvo-colors, mỗi màu 1 ảnh nằm ngang; tên và mã màu ở nút chọn cùng data-slug
export function parseVolvo(html) {
  const h = String(html);
  const i = h.indexOf('<div class="volvo-colors"');
  if (i < 0) return null;
  const box = h.slice(i, h.indexOf('volvo-colors-name', i));
  const imgs = Object.fromEntries([...box.matchAll(/<img class="volvo-colors-img[^"]*"\s+src="([^"]+)"[\s\S]*?data-slug="([^"]+)"/g)].map((m) => [m[2], m[1]]));
  const colors = [...box.matchAll(/<button[^>]*data-slug="([^"]+)"\s+aria-label="([^"]+)"[^>]*>\s*<span style="background:(#[0-9a-f]{3,6})/gi)]
    .filter((m) => imgs[m[1]]).map((m) => ({ name: ent(m[2]), hex: hex6(m[3]), frames: [imgs[m[1]]] }));
  return { version: '', colors };
}

export const BRANDS = {
  honda: { name: 'Honda Việt Nam', pages: Object.entries(HONDA).map(([id, slug]) => [`https://www.honda.com.vn/o-to/chi-tiet/${id}`, slug]), parse: parseHonda },
  kia: { name: 'Kia Việt Nam', pages: Object.entries(KIA).map(([p, slug]) => [`https://kiavietnam.com.vn/chi-tiet-san-pham/${p}`, slug]), parse: parseKia },
  mg: { name: 'MG Việt Nam', pages: Object.entries(MG).map(([p, slug]) => [`https://mgmotor.vn/san-pham/${p}/`, slug]), parse: parseMG },
  volvo: { name: 'Volvo Car Hà Nội (đại lý)', pages: [['https://volvocarhanoi.vn/volvo-ec40-ultra/', 'volvo-ec40']], parse: parseVolvo },
};

// Ảnh chỉ định từng mẫu, ưu tiên hơn ảnh đại diện V-Car: mẫu không có trên V-Car, hoặc trang V-Car chung cho nhiều mẫu
// nên ảnh đại diện là đời/kiểu thân khác (Peugeot 3008 đời cũ, Grand i10 sedan, Mazda3 Sport…).
export const STILL = {
  'peugeot-3008': { name: 'VnExpress V-Car', url: 'https://vnexpress.net/oto-xe-may/v-car/doi-xe/peugeot-3008-2021-128', img: 'https://i2-vnexpress.vnecdn.net/2021/12/17/z2935974195886c01b95cde93a806836084101636958432jpg-1639712718.jpg?w=700&h=420&q=100&dpr=1&fit=crop&s=BgDHIhg8mM9rNpdlbPTCfQ' },
  'peugeot-5008': { name: 'VnExpress V-Car', url: 'https://vnexpress.net/oto-xe-may/v-car/doi-xe/peugeot-5008-2021-129', img: 'https://i2-vnexpress.vnecdn.net/2021/11/12/13Ngoaicanhjpg-1636704277.jpg?w=700&h=420&q=100&dpr=1&fit=crop&s=_PlnNIVj3I1m-caG1xZlBw' },
  'hyundai-grand-i10-sedan': { name: 'VnExpress V-Car', url: 'https://vnexpress.net/oto-xe-may/v-car/dong-xe/hyundai-i10-46', img: 'https://i1-vnexpress.vnecdn.net/2024/06/14/New-Grand-i10-Sedan-1.jpg?w=2400&h=0&q=100&dpr=1&fit=crop&s=HfNlMAWbuJ036he-C79SYg&t=image' },
  'mitsubishi-xpander-cross': { name: 'VnExpress', url: 'https://vnexpress.net/mitsubishi-xpander-cross-2025-nang-cap-de-giu-vi-the-4941794.html', img: 'https://i2-vnexpress.vnecdn.net/2025/09/21/Mitsubishi-Xpander-Cross-2025-VnE-1535-1758467339.jpg?w=1200&h=675&q=100&dpr=1&fit=crop&s=7QU1KEdFWoUcGcS1hCgNpA' },
  'mazda2-sport': { name: 'VnExpress', url: 'https://vnexpress.net/mazda2-ban-nang-cap-gia-tu-17-000-usd-4621205.html', img: 'https://vcdn1-vnexpress.vnecdn.net/2023/06/24/Mazda2-1-8230-1687592945.jpg?w=1020&h=0&q=100&dpr=2&fit=crop&s=boH772AFFs00Tf0elQx6oQ' },
  'mazda3-sport': { name: 'VnExpress V-Car', url: 'https://vnexpress.net/oto-xe-may/v-car/dong-xe/mazda-mazda3-97', img: 'https://i1-vnexpress.vnecdn.net/2023/07/27/Mazda3-6-533-1568867469-2118-1-1780-1608-1690447997.jpg?w=680&h=0&q=100&dpr=1&fit=crop&s=jjN_ng4x_h_01sf9Yu5fFg&t=image' },
  'porsche-718-boxster': { name: 'VnExpress', url: 'https://vnexpress.net/porsche-718-boxster-t-mui-tran-the-thao-gia-4-21-ty-dong-4514678.html', img: 'https://vcdn1-vnexpress.vnecdn.net/2022/09/22/IMG-9976-1663852527.jpg?w=1200&h=0&q=100&dpr=2&fit=crop&s=fqymcagwgP-B8ZbNBe5hmg', version: 'Boxster T' },
  'porsche-taycan': { name: 'VnExpress V-Car', url: 'https://vnexpress.net/oto-xe-may/v-car/dong-xe/porsche-taycan-133', img: 'https://vcdn1-vnexpress.vnecdn.net/2021/05/22/2021-porsche-taycan-1621695194-7876-7218-1621696104.jpg?w=280&h=168&q=100&dpr=2&fit=crop&s=-A6ba6Fi-l_tLW7BMlUyYw' },
  'audi-q3': { name: 'VnExpress V-Car', url: 'https://vnexpress.net/oto-xe-may/v-car/dong-xe/audi-q3-6', img: 'https://i2-vnexpress.vnecdn.net/2026/06/23/AudiQ3SB20260jpg-1782186854.jpg?w=700&h=420&q=100&dpr=1&fit=crop&s=BEa_R6wH7eY0JbmfKe8X0Q', version: 'Sportback' },
  'audi-q5': { name: 'VnExpress', url: 'https://vnexpress.net/audi-q3-q5-the-he-moi-ra-mat-khach-viet-gia-2-1-2-9-ty-dong-5087692.html', img: 'https://i2-vnexpress.vnecdn.net/2026/06/19/AudiQ52026VnE9547-1781883884-7927-1781884012.jpg?w=1200&h=675&q=100&dpr=1&fit=crop&s=ZC3IW17R5NMe1wfM1M8cHg' },
  'audi-q5-sportback': { name: 'VnExpress V-Car', url: 'https://vnexpress.net/oto-xe-may/v-car/dong-xe/audi-q5-7', img: 'https://i1-vnexpress.vnecdn.net/2026/06/23/Audi-Q5-2026-5-jpeg-1782197982.jpg?w=2400&h=0&q=100&dpr=1&fit=crop&s=LdacnpcWUICzNibkoLtuHQ&t=image' },
  'mazda-cx-5': { name: 'Mazda Việt Nam', url: 'https://mazdamotors.vn/price-board/', img: 'https://mazdamotors.vn/media/1imnklzu/cx-5-kfld-kv8tmh2-46v-kf2-ext-360-24-transparentpng-0001.png?width=900' },
  'hyundai-solati': { name: 'Hyundai TP.HCM (đại lý)', url: 'https://hyundaitphcm.com.vn/san-pham/xe-o-to-hyundai/', img: 'https://hyundaitphcm.com.vn/wp-content/uploads/2021/11/solati.jpg' },
  'ford-transit': { name: 'Ford Thủ Đô (đại lý)', url: 'https://fordthudo.com/', img: 'https://fordthudo.com/wp-content/uploads/2025/08/ford-transit-frozen-white.jpg' },
  'mercedes-benz-amg-gt': { name: 'Mercedes-Benz Phú Mỹ Hưng (đại lý)', url: 'https://mercedesphumyhung.com.vn/bang-gia/', img: 'https://mercedesphumyhung.com.vn/wp-content/uploads/2024/07/Mercedes-AMG-GT-63-4MATIC.jpg' },
  'mercedes-benz-maybach-eqs-suv': { name: 'Mercedes-Benz Vietnam Star (đại lý)', url: 'https://mercedes-vietnamstar.com.vn/o-to/maybach-eqs680/', img: 'https://mercedes-vietnamstar.com.vn/wp-content/uploads/2026/06/ngoai-that-maybach-eqs680-23-768x474.jpg' },
  'mercedes-benz-maybach-gls': { name: 'Mercedes-Benz Vietnam Star (đại lý)', url: 'https://mercedes-vietnamstar.com.vn/o-to/maybach-gls-480-facelift-2026/', img: 'https://mercedes-vietnamstar.com.vn/wp-content/uploads/2026/04/maybach-gls480-facelift-mau-trang-1.jpg' },
  'mercedes-benz-maybach-s-class': { name: 'Mercedes-Benz Vietnam Star (đại lý)', url: 'https://mercedes-vietnamstar.com.vn/o-to/mercedes-maybach-s-450-4matic/', img: 'https://mercedes-vietnamstar.com.vn/wp-content/uploads/2023/02/Mercedes-Maybach-S-450-4MATIC-mau-Xanh-Emerald-02.jpg' },
  'mercedes-benz-sl': { name: 'Mercedes-Benz Vietnam Star (đại lý)', url: 'https://mercedes-vietnamstar.com.vn/o-to/mercedes-maybach-sl680-2026/', img: 'https://mercedes-vietnamstar.com.vn/wp-content/uploads/2025/09/Maybach-SL680-17-768x512.jpg' },
  'suzuki-eeco': { name: 'Suzuki Việt Nam (ảnh giới thiệu, đăng trên Báo Đầu tư)', url: 'https://baodautu.vn/suzuki-gioi-thieu-mau-xe-tai-van-moi-suzuki-eeco-tai-viet-nam-d467993.html', img: 'https://media.baodautu.vn/Images/buuha/2025/12/23/SUZUKI-1.jpg' },
  'suzuki-super-carry-pro': { name: 'Suzuki Đại Việt (đại lý)', url: 'https://suzukidaiviet.com.vn/suzuki-carry-pro-lung-moi-2022-810-kg-1431751.html', img: 'https://drive.gianhangvn.com/image/suzuki-carry-pro-lung-moi-2022-810-kg-2652022j32955.jpg' },
  'porsche-cayenne-e-hybrid': { name: 'Porsche Việt Nam', url: 'https://porsche-vietnam.vn/model/cayenne/', img: 'https://porsche-vietnam.vn/wp-content/uploads/2023/04/e3-2nd-cayenne-modelimage-sideshot.png' },
  'bmw-4-series-gran-coupe': { name: 'BMW Việt Nam', url: 'https://www.bmw.vn/vi/models/bmw-4-series-gran-coupe/', img: 'https://images.netdirector.co.uk/gforces-auto/image/upload/q_auto,c_fill,f_auto,fl_lossy,w_1024,h_465/auto-titan/e49334caf7bbfeea553778d77e6e2df6/copy_of_di21_000024317.jpg' },
};
export const ogImage = (html) => ent(String(html).match(/<meta property="og:image"[^>]*content="([^"]+)"/)?.[1] || '') || null;

// ---------- Ảnh ----------
async function download(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, referer: new URL(url).origin + '/' }, signal: AbortSignal.timeout(30000) });
      if (r.ok) return Buffer.from(await r.arrayBuffer());
      if (r.status < 500 && r.status !== 429) throw new Error(`HTTP ${r.status}`);
    } catch (e) { if (i === 2 || /HTTP 4/.test(e.message)) throw new Error(`Không tải được ảnh ${url}: ${e.message}`); }
    await new Promise((r) => setTimeout(r, 3000 * (i + 1)));
  }
}
async function pool(items, n, fn) {
  const res = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; res[k] = await fn(items[k], k); } }));
  return res;
}
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);

// Mã màu từ ảnh ô màu: điểm giữa (ô màu thường tròn, góc trong suốt)
async function swatchHex(sharp, url) {
  const raw = await sharp(await download(url)).flatten({ background: '#ffffff' }).resize(9, 9, { fit: 'fill' }).raw().toBuffer();
  const p = (4 * 9 + 4) * 3;
  return '#' + [raw[p], raw[p + 1], raw[p + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
}

// Khung làm ảnh đại diện (góc chéo đầu xe). Không ghi = khung đầu của hãng; xe ở đây có khung đầu chụp thẳng hoặc ngang
const START = {
  'honda-br-v': 3, 'honda-city': 1, 'honda-civic': 2, 'honda-civic-type-r': 3, 'honda-cr-v': 2, 'honda-hr-v': 2,
  'kia-carens': 21, 'kia-k5': 2, 'kia-new-seltos': 21, 'kia-new-sorento': 2, 'kia-sportage': 3, 'mg-urban': 1,
};
const MIN_SPIN = 6; // ít góc khác nhau hơn thì không gọi là xoay 360° (MG đăng lặp 1–2 ảnh cho vài màu)

// 1 màu → ảnh tĩnh + (nếu nhiều khung) ảnh ghép. Trả về mục màu cho data/o-to-anh.json
async function buildColor(sharp, slug, c, old, spinOk = true) {
  const frames = spinOk ? thin(c.frames) : c.frames.slice(0, 1);
  const start = frames.length > (START[slug] || 0) ? START[slug] || 0 : 0;
  const key = `${slugify(c.name)}-${hash(frames.join('|'))}`;
  const dir = path.join(IMG, slug);
  const img = `/img/o-to/${slug}/${key}${start ? `-g${start}` : ''}.webp`;
  const spin = `/img/o-to/${slug}/${key}-360.webp`;
  const hex = c.hex || (c.swatch ? await swatchHex(sharp, c.swatch).catch(() => null) : null);
  const prev = old?.colors?.find((x) => x.img === img);
  if (prev && [img, prev.spin].filter(Boolean).every((p) => fs.existsSync(path.join(ROOT, 'public', p)))) return { ...prev, name: c.name, hex: hex || prev.hex, ...(c.hex2 ? { hex2: c.hex2 } : {}) };
  fs.mkdirSync(dir, { recursive: true });
  // Khung hỏng (định dạng lạ, tải lỗi) thì bỏ khung đó; không còn khung nào mới tính là lỗi
  const bufs = (await pool(frames, 6, async (u) => sharp(await download(u)).resize({ width: W, withoutEnlargement: false }).png().toBuffer().catch(() => null))).filter(Boolean);
  if (!bufs.length) throw new Error(`màu ${c.name}: không đọc được khung ảnh nào`);
  const { width: w, height: h } = await sharp(bufs[0]).metadata();
  const isSpin = new Set(bufs.map((b) => hash(b))).size >= MIN_SPIN;
  await sharp(bufs[isSpin ? start : 0] || bufs[0]).webp({ quality: 78 }).toFile(path.join(ROOT, 'public', img));
  const out = { name: c.name, hex, ...(c.hex2 ? { hex2: c.hex2 } : {}), img, w, h };
  if (isSpin) {
    const cols = Math.min(COLS, bufs.length), rows = Math.ceil(bufs.length / cols);
    // Khung lệch cỡ (hiếm): ép về cỡ khung đầu
    const same = await Promise.all(bufs.map(async (b) => { const m = await sharp(b).metadata(); return m.height === h ? b : sharp(b).resize(w, h, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(); }));
    await sharp({ create: { width: cols * w, height: rows * h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(same.map((b, i) => ({ input: b, left: (i % cols) * w, top: Math.floor(i / cols) * h })))
      .webp({ quality: 62, effort: 5 }).toFile(path.join(ROOT, 'public', spin));
    Object.assign(out, { spin, frames: bufs.length, cols, ...(start ? { start } : {}) });
  }
  return out;
}

// Xoá tệp ảnh của mẫu không còn dùng
function prune(slug, entry) {
  const dir = path.join(IMG, slug);
  if (!fs.existsSync(dir)) return;
  const keep = new Set((entry?.colors || []).flatMap((c, i) => [c.img, c.spin, i === 0 && thumbOf(c.img)]).filter(Boolean).map((p) => path.basename(p)));
  for (const f of fs.readdirSync(dir)) if (!keep.has(f)) fs.rmSync(path.join(dir, f));
  if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
}

// Ảnh nhỏ của màu đầu tiên, dùng ở bảng danh sách (chưa có thì tạo)
export const thumbOf = (img) => img.replace(/\.webp$/, '-nho.webp');
async function makeThumbs(sharp, models) {
  for (const m of Object.values(models)) {
    const [src, out] = [m.colors[0].img, thumbOf(m.colors[0].img)].map((p) => path.join(ROOT, 'public', p));
    if (!fs.existsSync(out)) await sharp(src).resize({ width: 240 }).webp({ quality: 72 }).toFile(out);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dry = args.includes('--do');
  const only = args.includes('--hang') ? args[args.indexOf('--hang') + 1].split(',') : null;
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const old = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { models: {} };
  const models = { ...old.models };
  const errors = [];
  const sharp = dry ? null : (await import('sharp')).default;

  if (args.includes('--nho')) return makeThumbs(sharp, models);

  const done = new Set();
  for (const [key, b] of Object.entries(BRANDS)) {
    if (only && !only.includes(key)) { b.pages.forEach(([, s]) => models[s] && done.add(s)); continue; }
    for (const [url, slug] of b.pages) {
      try {
        const r = b.parse(await get(url));
        if (!r?.colors.length) { console.log(`${slug}: trang hãng không có ảnh theo màu, dùng ảnh V-Car`); continue; }
        console.log(`${slug}: ${r.colors.length} màu, ${r.colors.map((c) => c.frames.length).join('/')} khung`);
        if (dry) continue;
        const colors = [];
        for (const [k, c] of r.colors.entries()) colors.push(await buildColor(sharp, slug, c, old.models[slug], k < MAX_SPIN));
        const same = JSON.stringify(colors) === JSON.stringify(old.models[slug]?.colors);
        models[slug] = { src: { name: b.name, url, accessed: same ? old.models[slug].src.accessed : today }, version: r.version || '', colors };
        done.add(slug);
      } catch (e) { errors.push(`${slug}: ${e.message}`); if (old.models[slug]) done.add(slug); }
    }
  }

  // Còn lại: ảnh đại diện trang VnExpress V-Car đã lấy thông số (đúng đời xe đang bán)
  if (!only || only.includes('vcar')) {
    const specs = JSON.parse(fs.readFileSync(SPECS, 'utf8')).models;
    for (const [slug, s] of Object.entries(specs)) {
      if (done.has(slug) || STILL[slug] || !s.url.includes('/v-car/')) continue;
      try {
        const src = ogImage(await get(s.url));
        if (!src || /V-Car-share/i.test(src)) throw new Error('trang V-Car không có ảnh xe (trang đã gỡ hoặc chỉ có ảnh chung)');
        if (dry) { console.log(`${slug}: ảnh V-Car`); continue; }
        const c = await buildColor(sharp, slug, { name: 'Ảnh minh họa', hex: null, frames: [src] }, old.models[slug]);
        const same = JSON.stringify([c]) === JSON.stringify(old.models[slug]?.colors);
        models[slug] = { src: { name: 'VnExpress V-Car', url: s.url, accessed: same ? old.models[slug].src.accessed : today }, colors: [c] };
        await new Promise((r) => setTimeout(r, 300)); // VnExpress chặn tải dồn
      } catch (e) { errors.push(`${slug}: ${e.message}`); }
    }
  }
  // Cuối cùng: ảnh chỉ định
  if (!only || only.includes('tinh')) {
    for (const [slug, s] of Object.entries(STILL)) {
      if (done.has(slug)) continue; // đã có ảnh xoay của hãng
      try {
        if (dry) { console.log(`${slug}: ảnh ${s.name}`); continue; }
        const c = await buildColor(sharp, slug, { name: 'Ảnh xe', hex: null, frames: [s.img] }, old.models[slug]);
        const same = JSON.stringify([c]) === JSON.stringify(old.models[slug]?.colors);
        models[slug] = { src: { name: s.name, url: s.url, accessed: same ? old.models[slug].src.accessed : today }, ...(s.version ? { version: s.version } : {}), colors: [c] };
      } catch (e) { errors.push(`${slug}: ${e.message}`); }
    }
  }
  errors.forEach((e) => console.log('  lỗi:', e));
  if (dry) return;

  const cars = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/o-to.json'), 'utf8')).models.map((m) => m.slug);
  for (const slug of Object.keys(models)) if (!cars.includes(slug)) delete models[slug];
  for (const slug of new Set([...Object.keys(old.models), ...Object.keys(models)])) prune(slug, models[slug]);
  await makeThumbs(sharp, models);
  const spin = Object.values(models).filter((m) => m.colors.some((c) => c.spin)).length;
  const summary = `${Object.keys(models).length}/${cars.length} mẫu có ảnh, ${spin} mẫu xoay 360°; chưa có: ${cars.filter((s) => !models[s]).join(', ') || 'không'}`;
  console.log(summary);
  const data = { updated: JSON.stringify(models) === JSON.stringify(old.models) ? old.updated || today : today, models: Object.fromEntries(Object.keys(models).sort().map((s) => [s, models[s]])) };
  fs.writeFileSync(FILE, JSON.stringify(data, null, 1) + '\n');
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `summary=${summary}\n${errors.length ? `error=${errors.join('; ').slice(0, 1500)}\n` : ''}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e.message); process.exit(1); });
