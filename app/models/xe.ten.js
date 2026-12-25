// Nhận tên xe trong chữ người dùng gõ: "Air Blade", "airblade 160", "ab", "tìm xe vison", "sh hay vario".
// Không cần gõ hãng. Tên chung nhiều bản ("Air Blade", "SH", "Winner") trả đủ các bản để hỏi lại hoặc liệt kê.
// Danh sách tên tự sinh từ data/xe.json, nên thêm xe mới không phải sửa ở đây (trừ biệt danh đặc biệt).
import * as xe from './xe.model.js';

// Bỏ dấu, viết thường, tách chữ khỏi số ("ab160" → "ab 160", "sh160i" → "sh 160 i")
export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()
  .replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2').replace(/[^a-z0-9]+/g, ' ').trim();

// Biệt danh người Việt hay gõ → tên trong dữ liệu (đã norm). Một biệt danh có thể chỉ cả dòng xe.
const NICK = {
  ab: 'air blade', 'a b': 'air blade', ex: 'exciter', sh: 'sh', 'sh mode': 'sh mode', shmode: 'sh mode',
  cub: 'super cub', rsx: 'wave rsx', finn: 'jupiter finn', r: null, wa: 'wave alpha', 'wave anpha': 'wave alpha',
  'vision': 'vision', 'visions': 'vision', 'vison': 'vision', 'janus': 'janus', 'jaunus': 'janus', 'exiter': 'exciter',
  'vari o': 'vario', 'blade 110': 'blade', 'grand': 'grande', 'lexy': 'lexi', 'free go': 'freego', 'n max': 'nmax',
};
// Chữ đuôi không phải tên dòng xe: số, "fi", "vva", "i"... bỏ đi để ra tên dòng ("exciter 155 vva" → "exciter")
const TAIL = /^(\d+|[a-z]|fi|vva|hybrid|phien|ban|co|dien|abs)$/;

let index;
function build() {
  const phrases = []; // { tokens, car, len }
  const add = (text, car) => {
    const t = norm(text).split(' ').filter(Boolean);
    if (!t.length) return;
    phrases.push({ tokens: t, car });
    // Viết liền phần chữ: "air blade 160" → "airblade 160", "winner x" → "winnerx"
    const merged = [];
    for (const w of t) if (/^[a-z]+$/.test(w) && /^[a-z]+$/.test(merged.at(-1) || '')) merged[merged.length - 1] += w; else merged.push(w);
    if (merged.length < t.length) phrases.push({ tokens: merged, car });
  };
  for (const m of xe.withPage()) {
    add(m.name, m); add(m.slug.replace(/-/g, ' '), m);
    const base = norm(m.name).split(' ');
    while (base.length > 1 && TAIL.test(base.at(-1))) base.pop();
    add(base.join(' '), m);
    // Dòng xe nhiều chữ: chữ đầu cũng là tên dòng ("wave alpha", "wave rsx" → "wave"; "jupiter finn" → "jupiter")
    if (base.length > 1 && !['air', 'super', 'yzf'].includes(base[0])) add(base[0], m);
    if (base[0] === 'yzf') add(norm(m.name).replace(/^yzf /, ''), m); // "r15"
    if (base[0] === 'sh') add('sh', m); // SH Mode, SH160i đều là "SH"
  }
  index = { phrases, nick: Object.entries(NICK).filter(([, v]) => v).map(([k, v]) => [k.split(' '), v.split(' ')]) };
  return index;
}

// Sửa 1 chữ gõ sai (thiếu, thừa, sai 1 ký tự) cho tên dài từ 5 chữ cái: "vison" → "vision", "exiter" → "exciter"
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
  let i = 0, j = 0, diff = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++diff > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return diff + (a.length - i) + (b.length - j) <= 1;
}

// Các xe nhắc trong câu, theo thứ tự xuất hiện: [{ text, cars: [model...] }]. Một chỗ nhắc có nhiều xe = tên chung nhiều bản.
export function findCars(text) {
  const { phrases, nick } = index || build();
  let words = norm(text).split(' ').filter(Boolean);
  // Thay biệt danh (khớp nguyên cụm)
  for (const [from, to] of nick) {
    for (let i = 0; i + from.length <= words.length; i++) {
      if (!from.every((w, k) => words[i + k] === w)) continue;
      // "rsx" → "wave rsx": không thay lại khi chữ trước đã đúng tên đầy đủ, và nhảy qua phần vừa thay
      if (to.length > from.length && to.slice(0, to.length - from.length).every((w, k) => words[i - (to.length - from.length) + k] === w)) continue;
      words = [...words.slice(0, i), ...to, ...words.slice(i + from.length)];
      i += to.length - 1;
    }
  }
  const single = new Set(phrases.filter((p) => p.tokens.length === 1 && p.tokens[0].length >= 5).map((p) => p.tokens[0]));
  words = words.map((w) => (single.has(w) || w.length < 4 ? w : [...single].find((s) => near(w, s)) || w));
  // Mọi cụm khớp liền nhau; cụm dài hơn thắng ("air blade 160" thắng "air blade", "air blade" thắng "blade")
  const hits = [];
  for (const p of phrases) {
    for (let i = 0; i + p.tokens.length <= words.length; i++) {
      if (p.tokens.every((w, k) => words[i + k] === w)) hits.push({ start: i, end: i + p.tokens.length, car: p.car });
    }
  }
  hits.sort((a, b) => (b.end - b.start) - (a.end - a.start) || a.start - b.start);
  const taken = [], out = [];
  for (const h of hits) {
    const same = out.find((o) => o.start === h.start && o.end === h.end);
    if (same) { if (!same.cars.includes(h.car)) same.cars.push(h.car); continue; }
    if (taken.some(([s, e]) => h.start < e && s < h.end)) continue;
    taken.push([h.start, h.end]);
    out.push({ start: h.start, end: h.end, text: words.slice(h.start, h.end).join(' '), cars: [h.car] });
  }
  // Nhiều bản: rẻ trước. Bỏ trùng xe giữa các chỗ nhắc ("vision ... vision")
  const seen = new Set();
  return out.sort((a, b) => a.start - b.start)
    .map((o) => ({ ...o, cars: o.cars.filter((m) => !seen.has(m.slug)).sort((a, b) => a.price.min - b.price.min) }))
    .filter((o) => o.cars.length && o.cars.every((m) => seen.add(m.slug)));
}

// Một xe cho công cụ tính. Tên chung nhiều bản → bản rẻ nhất, kèm các bản còn lại để trợ lý nói rõ.
export function findCar(q) {
  const first = findCars(q)[0];
  return first ? first.cars[0] : null;
}
export function sameName(q, car) {
  const first = findCars(q)[0];
  return first ? first.cars.filter((m) => m.slug !== car?.slug) : [];
}

// Hãng nhắc trong câu (khi hỏi chung "xe Honda nào...")
export function findBrands(text) {
  const w = norm(text).split(' ');
  return [...new Set(xe.withPage().map((m) => m.brand))].filter((b) => w.includes(norm(b)));
}

// Từ chỉ để hỏi tra cứu, không thêm ý gì: còn lại toàn những từ này thì là câu "tra xe" thuần.
export const LOOKUP = new Set(('tim kiem tra cuu xem thong tin gia ban bao nhieu tien xe may moto motor hang honda yamaha cua cho minh toi em anh chi ad shop oi a nhe nha voi '
  + 'la gi the nao ra sao hien nay nay hien tai bay gio nam 2025 2026 2027 moi nhat de xuat niem yet chinh hang ve thi sao con dang co khong k ko hong nhi vay '
  + 'muon hoi hoi can biet chiec con loai dong mau phien cac nhung tat ca ca va voi').split(' '));
// Câu chỉ gõ tên xe (kèm vài chữ như "tìm", "giá", "thông tin") → trả lời bằng số của web, không cần AI.
export function isLookup(text, mentions = findCars(text)) {
  if (!mentions.length) return false;
  const words = norm(text).split(' ').filter(Boolean);
  const nameWords = new Set(mentions.flatMap((m) => m.text.split(' ')).concat(mentions.flatMap((m) => m.cars.flatMap((c) => norm(`${c.name} ${c.slug.replace(/-/g, ' ')}`).split(' ')))));
  const rest = words.filter((w) => !nameWords.has(w) && !LOOKUP.has(w) && !Object.keys(NICK).includes(w));
  return rest.length === 0;
}

export const brandList = () => {
  const by = {};
  for (const m of xe.withPage()) (by[m.brand] ||= []).push(m.name);
  return Object.entries(by).map(([b, names]) => `${b}: ${names.join(', ')}`).join('. ');
};
