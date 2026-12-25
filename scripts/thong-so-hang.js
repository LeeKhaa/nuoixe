// Thông số kỹ thuật từ trang hãng / đại lý, cho mẫu V-Car không có (đời cũ còn bán, bản riêng của hãng…).
// Đọc đúng bảng trên trang, không suy ra số. Kết quả cùng dạng với V-Car: [{ name, groups: [[nhóm, [[nhãn, giá trị]]]] }].
// Nhãn đổi về cách gọi của V-Car (Kiểu động cơ, Dung tích (cc), Mô-men xoắn…) để ô "thông số chính" trên trang xe đọc được.

const NAMED = { aacute: 'á', agrave: 'à', atilde: 'ã', acirc: 'â', eacute: 'é', egrave: 'è', ecirc: 'ê', iacute: 'í', igrave: 'ì',
  oacute: 'ó', ograve: 'ò', otilde: 'õ', ocirc: 'ô', uacute: 'ú', ugrave: 'ù', yacute: 'ý', Aacute: 'Á', Eacute: 'É', Ocirc: 'Ô',
  Acirc: 'Â', Ecirc: 'Ê', amp: '&', quot: '"', nbsp: ' ', lt: '<', gt: '>', ndash: '–', rsquo: '’' };
const ent = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => NAMED[n] ?? m);
export const strip = (s) => ent(String(s).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).normalize('NFC').replace(/\s+/g, ' ').trim();

// Nhãn song ngữ "Chiều dài cơ sở (mm) / Wheelbase (mm)" → phần tiếng Việt; rồi đổi về tên V-Car
const LABELS = [
  [/^(Loại|Kiểu) động cơ/i, 'Kiểu động cơ'],
  [/^Dung tích (xi[ -]?lanh|công tác|động cơ)/i, 'Dung tích (cc)'],
  [/^Công suất/i, (l) => l.replace(/^Công suất( cực đại| tối đa)?/i, 'Công suất')],
  [/^M[ôo][- ]?men xoắn/i, (l) => l.replace(/^M[ôo][- ]?men xoắn( cực đại| tối đa)?/i, 'Mô-men xoắn')],
  [/^(Hệ thống )?dẫn động/i, 'Hệ dẫn động'],
  [/^Số chỗ/i, 'Số chỗ'],
  [/^Kích thước tổng thể|^Kích thước \(D ?x ?R ?x ?C\)|^Dài x Rộng x Cao|^Chiều dài x Rộng x Cao/i, 'Kích thước dài x rộng x cao (mm)'],
];
export function label(s) {
  let l = strip(s).split(' / ')[0].trim();
  for (const [re, to] of LABELS) if (re.test(l)) { l = typeof to === 'function' ? to(l) : to; break; }
  return l;
}
// Giá trị: ● = có, - = không; "Tự động 6 cấp / 6AT" → phần tiếng Việt (giữ "Normal / Eco / Sport")
export function value(s) {
  const v = strip(s);
  if (/^[●✓✔]$/.test(v)) return true;
  if (/^[-–—✕✗]$/.test(v)) return false;
  if (!v) return null;
  const p = v.split(' / ');
  if (p.length === 2 && /^[\x20-\x7e]+$/.test(p[1]) && (/[^\x00-\x7f]/.test(p[0]) || p[0] === p[1])) return p[0];
  return v;
}
const GROUPS = { 'Kích thước - trọng lượng': 'Kích thước/trọng lượng', 'Động cơ - hộp số': 'Động cơ/hộp số' };
const group = (s) => { const g = strip(s); return GROUPS[g] || g; };

// Kia: mỗi bản một khối data-spec-variant (tiêu đề "Sportage 2.0G Premium"), nhóm = panel, dòng = th/td
export function parseKia(html, modelName) {
  const out = [];
  for (const blk of String(html).split('class="product-spec-variant"').slice(1)) {
    const title = strip(blk.match(/product-spec-variant__title[^>]*>([\s\S]*?)<\/h3>/)?.[1] || '');
    const name = title.replace(new RegExp(`^(Kia\\s+)?(New\\s+)?${modelName.replace(/^(Kia|New)\s+/gi, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*`, 'i'), '').trim();
    const groups = [];
    for (const p of blk.split(/class="panel panel-default"/).slice(1)) {
      const g = group(p.match(/panel-title">\s*<a[^>]*>([\s\S]*?)<\/a>/)?.[1] || '');
      if (!g || /^Số loại sản phẩm/i.test(g)) continue;
      const rows = [...p.matchAll(/<tr>\s*<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => [label(m[1]), value(m[2])]).filter((r) => r[0]);
      if (rows.length) groups.push([g, rows]);
    }
    if (groups.length) out.push({ name: name || title, groups });
  }
  return out;
}

// MG: thông số chung đầu trang (block-car__info: Động cơ, Công suất…), mỗi bản một khối tt-product__car + bảng "nhãn : giá trị"
const MG_GROUP = (l) => (/^(Kích thước|Trọng lượng|Khối lượng|Dung tích bình|Lốp|Chiều dài|Khoảng sáng|Số chỗ)/i.test(l) ? 'Kích thước/trọng lượng'
  : /^(Kiểu động cơ|Dung tích|Công suất|Mô-men|Hộp số|Hệ dẫn động|Tiêu thụ)/.test(l) ? 'Động cơ/hộp số' : 'Trang bị');
const mgRow = (l, v) => {
  let L = label(l), V = value(v);
  if (/^Công suất\s*\/\s*Trọng lượng/i.test(L)) L = 'Tỉ lệ công suất/trọng lượng'; // không để ô "Công suất" đọc nhầm số này
  if (/^Động cơ$/i.test(L)) L = 'Kiểu động cơ';
  if (/^Kích thước dài x rộng x cao/.test(L) && typeof V === 'string') V = V.replace(/\s*mm/gi, '');
  return [L, V];
};
export function parseMG(html, modelName) {
  const h = String(html);
  const common = [...(h.match(/class="block-car__info">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/)?.[1] || '').matchAll(/<span>([\s\S]*?):?\s*<\/span>\s*<strong[^>]*>([\s\S]*?)<\/strong>/g)]
    .map((m) => mgRow(m[1].replace(/:\s*$/, ''), m[2]));
  const out = [];
  const model = modelName.replace(/^MG\s+/i, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const blk of h.split('tt-product__car">').slice(1)) {
    const title = strip(blk.slice(0, blk.indexOf('<')));
    const tb = blk.match(/<table[\s\S]*?<\/table>/)?.[0];
    if (!title || !tb) continue;
    const rows = [...tb.matchAll(/<tr>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>\s*:\s*<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => mgRow(m[1], m[2]));
    const groups = [];
    for (const [l, v] of [...common, ...rows.filter((r) => !common.some((c) => c[0] === r[0]))]) {
      const g = MG_GROUP(l);
      let G = groups.find((x) => x[0] === g);
      if (!G) groups.push(G = [g, []]);
      G[1].push([l, v]);
    }
    const name = title.replace(new RegExp(`^(MG\\s+)?${model}\\s*`, 'i'), '').trim() || title;
    if (groups.length && !out.some((x) => x.name === name)) out.push({ name, groups });
  }
  return out;
}

// Giữ bản trùng tên với bản đang bán (data/o-to.json). Mẫu chỉ 1 bản mà trang chỉ có 1 bảng thì lấy bảng đó.
export function match(versions, ours) {
  const n = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!ours?.length) return versions; // mẫu chỉ ghi khoảng giá: lấy mọi bản trên trang
  const names = ours.map((v) => n(v.name));
  const hit = versions.filter((v) => names.includes(n(v.name)));
  if (hit.length) return hit;
  return versions.length === 1 && names.length === 1 ? versions : [];
}

// Mẫu V-Car không có (đời cũ còn bán…): đọc bảng ở trang hãng. Trang MG chặn lúc này lúc không: lỗi thì giữ số cũ.
export const PAGES = {
  'kia-sportage': { name: 'Kia Việt Nam', url: 'https://kiavietnam.com.vn/chi-tiet-san-pham/kia-sportage', parse: parseKia },
  'kia-sorento-hybrid': { name: 'Kia Việt Nam', url: 'https://kiavietnam.com.vn/chi-tiet-san-pham/sorento-hybrid', parse: parseKia },
  'kia-sorento-plug-in-hybrid': { name: 'Kia Việt Nam', url: 'https://kiavietnam.com.vn/chi-tiet-san-pham/sorento-plug-in-hybrid', parse: parseKia },
  'mg-zs': { name: 'MG Việt Nam', url: 'https://mgmotor.vn/san-pham/mg-zs/', parse: parseMG },
  'mg-hs': { name: 'MG Việt Nam', url: 'https://mgmotor.vn/san-pham/mg-hs/', parse: parseMG },
};

