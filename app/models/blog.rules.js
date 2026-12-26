// Luật bài blog dùng chung cho bản build (Node), trang quản trị (trình duyệt) và API quản trị (Cloudflare Worker).
// Không đọc file ở đây: chỉ hàm thuần, để một luật chạy được ở cả ba nơi (soạn bài thấy lỗi giống lúc build).
import { Marked } from 'marked';

export const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;

export const CATEGORIES = { 'chi-phi': 'Chi phí', 'tra-gop': 'Trả góp', 'chon-xe': 'Chọn xe', 'kien-thuc': 'Kiến thức xe', 'luat-xe': 'Luật và giấy tờ', 'o-to': 'Ô tô' };
export const TOOLS = {
  '/chi-phi-nuoi-xe': { title: 'Tính chi phí nuôi xe', desc: 'So tối đa 4 xe, tiền xăng, nhớt, gửi xe mỗi tháng' },
  '/tra-gop-xe-may': { title: 'Tính trả góp xe máy', desc: 'So tối đa 3 gói, ra lãi suất thật' },
  '/xe': { title: 'Danh sách xe', desc: 'Giá niêm yết hãng, mức ăn xăng, bình xăng' },
  '/so-sanh-xe': { title: 'So sánh 2 xe máy', desc: 'Giá lăn bánh, ăn xăng, tổng chi phí sau 3 năm' },
  '/gia-lan-banh': { title: 'Tính giá lăn bánh', desc: 'Giá xe + trước bạ + biển số + bảo hiểm' },
  '/gia-xang': { title: 'Giá xăng, dầu hôm nay', desc: 'Giá vùng 1 và các kỳ điều chỉnh' },
  '/xe-dien-hay-xe-xang': { title: 'Xe điện hay xe xăng', desc: 'So tiền sạc với tiền xăng mỗi tháng' },
  '/phi-sang-ten-xe': { title: 'Phí sang tên xe máy', desc: 'Lệ phí trước bạ và đăng ký khi mua xe cũ' },
  '/muc-phat-xe-may': { title: 'Mức phạt lỗi xe máy', desc: 'Tra mức phạt và trừ điểm bằng lái' },
  '/muc-phat-o-to': { title: 'Mức phạt lỗi ô tô', desc: 'Đủ lỗi ô tô, xe khách, xe tải theo NĐ 168, NĐ 238' },
  '/kiem-dinh-khi-thai': { title: 'Kiểm định khí thải xe máy', desc: 'Ngày bắt đầu và hạn theo năm sản xuất' },
  '/thi-bang-lai-xe-may': { title: 'Thi thử bằng lái xe máy', desc: 'Đề ngẫu nhiên như thi thật, có đáp án' },
  '/o-to': { title: 'Bảng giá ô tô', desc: 'Giá niêm yết, lăn bánh, thông số từng phiên bản' },
  '/tim-o-to': { title: 'Tìm ô tô hợp với bạn', desc: 'Lọc theo ngân sách, số người, kiểu dáng, an toàn' },
  '/gia-lan-banh-o-to': { title: 'Tính giá lăn bánh ô tô', desc: 'Trước bạ theo tỉnh, biển số, đăng kiểm, bảo hiểm' },
  '/tra-gop-o-to': { title: 'Tính trả góp ô tô', desc: 'Lãi ưu đãi, lãi thả nổi, tiền trả từng năm' },
  '/chi-phi-nuoi-o-to': { title: 'Chi phí nuôi ô tô', desc: 'Xăng, phí đường bộ, bảo hiểm, gửi xe mỗi tháng' },
  '/so-sanh-o-to': { title: 'So sánh 2 ô tô', desc: 'Giá, lăn bánh, thông số từng phiên bản' },
  '/le-phi-thi-bang-lai': { title: 'Lệ phí thi bằng lái', desc: 'Phí sát hạch và cấp bằng xe máy, ô tô' },
};

export const imageDir = (slug) => `/img/blog/${slug}`;
// Ghép mô tả trong bài với tệp ảnh đã tải (manifest = public/img/blog/<slug>/anh.json). Ảnh chưa tải thì bỏ qua.
export function postImages(slug, anh = [], manifest = null) {
  const files = manifest?.items || [];
  return (Array.isArray(anh) ? anh : []).map((a, i) => {
    const m = files[i];
    if (!m?.file) return null;
    return {
      n: i + 1, src: `${imageDir(slug)}/${m.file}`, width: m.width, height: m.height,
      alt: String(a?.alt || m.alt || ''), caption: String(a?.chu_thich || ''),
      credit: m.credit || '', source: m.source || '',
      webp: Array.isArray(m.webp) ? m.webp : [],
      tai_len: Boolean(a?.tai_len),
    };
  }).filter(Boolean);
}
const escAttr = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// srcset của bản WebP (scripts/anh-webp.js): "/img/blog/x/1-480.webp 480w, …"; chưa có bản WebP thì rỗng
export const webpSrcset = (src, widths = []) => widths.map((w) => `${src.replace(/\.jpe?g$/i, `-${w}.webp`)} ${w}w`).join(', ');
// Ảnh có bản WebP → <picture> (trình duyệt chọn cỡ theo sizes); không có → <img> jpg như cũ
export function picture(img, { sizes, attrs = '' }) {
  const tag = `<img src="${img.src}" alt="${escAttr(img.alt)}" width="${img.width}" height="${img.height}" ${attrs}>`;
  const set = webpSrcset(img.src, img.webp);
  return set ? `<picture><source type="image/webp" srcset="${set}" sizes="${sizes}">${tag}</picture>` : tag;
}
// Cột bài rộng tối đa 720px (màn ≥ 1100px), dưới đó gần full màn hình trừ lề 2 × 16px
export const POST_SIZES = '(min-width: 1100px) 720px, calc(100vw - 32px)';
// Dưới ảnh luôn có chú thích (chủ web 18/12): chu_thich nếu có, không thì dùng alt. Công tác giả/giấy phép gom về 1 dòng "Nguồn ảnh" cuối bài (photoCredits), vẫn đúng giấy phép CC
export function figure(img, { hero = false } = {}) {
  const cap = escAttr(img.caption || img.alt);
  const load = hero ? 'fetchpriority="high"' : 'loading="lazy"';
  return `<figure class="post__fig${hero ? ' post__fig--hero' : ''}">${picture(img, { sizes: POST_SIZES, attrs: `${load} decoding="async"` })}${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;
}
// Dòng "Nguồn ảnh" cuối bài: mỗi ảnh có credit (bỏ chữ "Ảnh: " ở đầu), link tới trang tệp gốc
export function photoCredits(images = []) {
  const seen = new Set();
  return images.filter((i) => i?.credit && !seen.has(i.credit) && seen.add(i.credit)).map((i) => {
    const text = escAttr(String(i.credit).replace(/^Ảnh:\s*/i, ''));
    return i.source ? `<a href="${escAttr(i.source)}" rel="nofollow noopener" target="_blank">${text}</a>` : text;
  }).join('; ');
}
// Dòng ![mô tả](anh-N) → khối <figure>; ảnh chưa có tệp thì bỏ dòng đó
export function placeImages(md, images) {
  return md.replace(/^!\[([^\]]*)\]\(anh-(\d+)\)[ \t]*$/gm, (_, alt, n) => {
    const img = images.find((x) => x.n === Number(n));
    return img ? `\n${figure({ ...img, alt: alt || img.alt })}\n` : '';
  });
}

// Bỏ ảnh n khỏi bài: xoá dòng ![…](anh-n), ảnh sau nó lùi số (anh-3 → anh-2)
export function dropImageRef(md, n) {
  return String(md)
    .replace(new RegExp(`^!\\[[^\\]]*\\]\\(anh-${n}\\)[ \\t]*\\n?`, 'gm'), '')
    .replace(/^(!\[[^\]]*\]\(anh-)(\d+)\)/gm, (all, a, k) => (Number(k) > n ? `${a}${Number(k) - 1})` : all));
}

// "Lãi phẳng tính thế nào?" → "lai-phang-tinh-the-nao"
export const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd')
  .toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Bài AI viết rồi dán vào: bỏ khung ```markdown bọc cả bài và dòng "# Tiêu đề" ở đầu (tiêu đề đã có ô riêng)
export function cleanPasted(md) {
  let t = md.replace(/\r\n/g, '\n').trim();
  const fence = t.match(/^```(?:markdown|md)?\n([\s\S]*)\n```$/);
  if (fence) t = fence[1].trim();
  t = t.replace(/^TIÊU ĐỀ:[^\n]*\n+/i, '').replace(/^NỘI DUNG:\s*\n+/i, ''); // khuôn trả bài trong /huong-dan-ai.md
  t = t.replace(/^# [^\n]*\n+/, '');
  return `${t}\n`;
}

// Mô tả tự động: các đoạn văn đầu bài (bỏ tiêu đề, bảng, danh sách), bỏ ký hiệu Markdown, cắt ≤ 160 ký tự
export function autoDescription(md) {
  const plain = (t) => t.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '').replace(/[*_`>]/g, '').replace(/\s+/g, ' ').trim();
  let out = '';
  for (const para of md.split(/\n\s*\n/)) {
    const t = para.trim();
    if (!t || /^(#|\||[-*+] |\d+\. |```)/.test(t)) continue;
    out = `${out} ${plain(t)}`.trim();
    if (out.length >= 80) break;
  }
  if (out.length <= 160) return out;
  const cut = out.slice(0, 159);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,.;:]$/, '')}…`;
}

// Chuyên mục tự đoán từ chữ trong bài khi không điền
export function guessCategory(text) {
  const t = text.toLowerCase();
  const count = (re) => (t.match(re) || []).length;
  const gop = count(/trả góp|lãi suất|lãi phẳng|trả trước|góp \d+ tháng|vay/g);
  const chon = count(/nên mua|nên chọn|so sánh|chọn xe|hay hơn|đáng mua/g);
  const oto = count(/ô tô|xe hơi/g), xeMay = count(/xe máy|xe ga|xe số|tay ga/g);
  if (oto >= 3 && oto > xeMay * 2) return 'o-to';
  if (gop >= 2 && gop >= chon) return 'tra-gop';
  if (chon >= 2) return 'chon-xe';
  return 'chi-phi';
}

// {{khóa}} → số đã tính. Khóa không có thì báo lỗi (bài không được đăng với ô số sai).
export function fill(text, nums, file = '') {
  return String(text).replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, k) => {
    if (!(k in nums)) throw new Error(`${file}: không có ô số "{{${k}}}". Xem các ô có sẵn ở trang /bang-so-lieu.`);
    return nums[k];
  });
}
// Ô số không có trong danh sách (để báo hết một lần) và điền số bỏ qua ô sai (vẫn xem trước, kiểm tra tiếp được)
const KEY = /\{\{\s*([\w.-]+)\s*\}\}/g;
export const unknownKeys = (text, nums) => [...new Set([...String(text).matchAll(KEY)].map((m) => m[1]).filter((k) => !(k in nums)))];
export const fillSafe = (text, nums) => String(text).replace(KEY, (all, k) => (k in nums ? nums[k] : all));
// Tách file bài: phần đầu YAML (chữ thô) + thân Markdown
export function splitPost(raw) {
  const m = String(raw).replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  return m ? { front: m[1], body: m[2] } : null;
}

export function render(md) {
  const toc = [];
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        const id = slugify(html);
        if (depth === 2) toc.push({ id, title: html.replace(/<[^>]+>/g, '') });
        return `<h${depth} id="${id}">${html}</h${depth}>\n`;
      },
      table(token) {
        // Bảng theo design system: cột số căn phải
        const cell = (c, tag) => `<${tag}${c.align === 'right' ? ' class="is-num"' : ''}>${this.parser.parseInline(c.tokens)}</${tag}>`;
        const head = `<tr>${token.header.map((c) => cell(c, 'th')).join('')}</tr>`;
        const body = token.rows.map((r) => `<tr>${r.map((c) => cell(c, 'td')).join('')}</tr>`).join('');
        return `<div class="table-wrap"><table class="table"><thead>${head}</thead><tbody>${body}</tbody></table></div>\n`;
      },
    },
  });
  return { html: marked.parse(md), toc };
}

// cums: các cụm chủ đề hợp lệ (content/cum), để kiểm tra khóa cum: ở phần đầu bài
export function validate(front, file = '', { cums = null } = {}) {
  const e = [];
  if (!front.title) e.push(`${file}: thiếu tiêu đề (title)`);
  // Bài admin tự viết (tu_viet): không bắt độ dài mô tả
  if (!front.tu_viet && (!front.description || front.description.length < 50)) e.push(front.descriptionAuto
    ? `${file}: đoạn mở đầu bài quá ngắn, cần ít nhất 80 ký tự (dùng làm mô tả trên Google)`
    : `${file}: mô tả (description) cần ít nhất 50 ký tự`);
  // Có thể kèm giờ (giờ Việt Nam) để xếp các bài cùng ngày: 2026-12-06T18:43
  if (!DATE.test(String(front.date || ''))) e.push(`${file}: ngày đăng (date) phải dạng 2026-12-08 hoặc 2026-12-08T09:30`);
  if (front.updated && !DATE.test(String(front.updated))) e.push(`${file}: updated phải dạng YYYY-MM-DD hoặc YYYY-MM-DDTHH:mm`);
  if (!CATEGORIES[front.category]) e.push(`${file}: chuyên mục (category) phải là một trong: ${Object.keys(CATEGORIES).join(', ')}`);
  if (front.cum && cums && !cums.includes(front.cum)) e.push(`${file}: cụm chủ đề (cum) "${front.cum}" không có; chọn một trong: ${cums.join(', ')}`);
  if (front.tool && !TOOLS[front.tool]) e.push(`${file}: công cụ liên quan (tool) "${front.tool}" không có`);
  if (front.reviewed && !/^\d{4}-\d{2}-\d{2}$/.test(String(front.reviewed))) e.push(`${file}: reviewed phải dạng YYYY-MM-DD`);
  return e;
}

// Kiểm tra bài đã đăng: chạy mỗi lần build (sai thì build dừng, bài không lên web) và khi bấm Đăng ở trang quản trị.
// Cho phép gõ số tay và link ra ngoài (https://), nhưng link nội bộ phải trỏ tới trang có thật.
export const POST_LIMITS = { title: [20, 70], description: [80, 170] };
// Alt ảnh: chỉ mô tả nội dung ảnh, ngắn (khoảng 50 ký tự). Nguồn, tác giả, giấy phép, link ảnh hiện ở dòng "Nguồn ảnh" cuối bài, không ở alt.
export const ALT_MAX = 60;
const ALT_MINH_HOA = /^ảnh minh h(?:ọa|oạ)/i;
const ALT_NGUON = /https?:|www\.|wikimedia|commons|nguồn|tác giả|giấy phép|\bcc[ -]?by|\bcc0\b|public domain|ảnh:|photo|©/i;
export function checkAlt(alt) {
  const a = String(alt || '').trim();
  if (!a) return 'Ảnh thiếu alt: viết 1 câu ngắn mô tả nội dung ảnh.';
  if (ALT_NGUON.test(a)) return `Alt "${a}" chứa nguồn/link ảnh. Alt chỉ mô tả nội dung ảnh; nguồn ảnh tự hiện ở dòng "Nguồn ảnh" cuối bài.`;
  if (ALT_MINH_HOA.test(a)) return `Alt "${a}" mở đầu bằng "Ảnh minh họa". Bỏ chữ đó, tả thẳng cái có trong ảnh.`;
  if (a.length > ALT_MAX) return `Alt "${a}" dài ${a.length} ký tự, cần ≤ ${ALT_MAX} (khoảng 50 ký tự là vừa).`;
  return null;
}
// Bố cục ảnh (chủ web 18/12): ảnh 1 chỉ làm thumbnail (danh sách blog, ảnh chia sẻ link), không hiện trong bài;
// ảnh trong bài (anh-2, anh-3…) chỉ nằm trong mục ##, không đứng trước mục ## đầu tiên, mỗi mục ## tối đa 1 ảnh. md = thân bài Markdown.
export function checkImageLayout(md) {
  const e = [];
  const text = String(md).replace(/```[\s\S]*?```/g, '');
  const firstH2 = text.search(/^## /m);
  // Chuẩn bài (chủ web 18/12): sapo (summary) rồi tới mục ## ngay, không có đoạn nào chen giữa
  if (firstH2 > 0 && text.slice(0, firstH2).replace(/^!\[[^\]]*\]\([^)]*\)\s*$/gm, '').trim())
    e.push('Có đoạn văn trước mục ## đầu tiên: bài bắt đầu thẳng bằng mục ##, phần dẫn dắt để ở sapo (summary).');
  for (const m of text.matchAll(/^!\[[^\]]*\]\(anh-(\d+)\)/gm)) {
    if (m[1] === '1') e.push('Ảnh 1 là thumbnail, không chèn vào bài: dùng ảnh khác (anh-2, anh-3…) trong thân bài.');
    else if (firstH2 < 0 || m.index < firstH2) e.push(`Ảnh anh-${m[1]} đứng trước mục ## đầu tiên: ảnh chỉ đặt trong nội dung các mục ##.`);
  }
  for (const part of text.split(/^## /m).slice(1)) {
    const n = (part.match(/^!\[[^\]]*\]\(anh-\d+\)/gm) || []).length;
    if (n > 1) e.push(`Mục "## ${part.split('\n')[0]}" có ${n} ảnh: mỗi mục ## tối đa 1 ảnh, ảnh kia chuyển sang mục khác cần minh họa.`);
  }
  return [...new Set(e)];
}
// Bài admin tự viết ở trang quản trị (tu_viet: true): đăng thẳng, không qua bộ luật này (chủ web 19/12).
// Bộ luật chỉ còn áp cho bài AI viết nháp.
export function checkPost(post, { paths, carSlugs }) {
  if (post.tu_viet) return [];
  const e = [];
  const [tMin, tMax] = POST_LIMITS.title, [dMin, dMax] = POST_LIMITS.description;
  const title = String(post.title || ''), desc = String(post.description || '');
  if (title.length < tMin || title.length > tMax) e.push(`Tiêu đề dài ${title.length} ký tự, cần từ ${tMin} đến ${tMax} ký tự để Google hiện đủ.`);
  if (post.descriptionAuto) { if (desc.length < dMin) e.push(`Đoạn mở đầu bài mới có ${desc.length} ký tự, cần ít nhất ${dMin} ký tự (dùng làm mô tả trên Google). Viết thêm 1–2 câu trước tiêu đề mục đầu tiên.`); }
  else if (desc.length < dMin || desc.length > dMax) e.push(`Mô tả dài ${desc.length} ký tự, cần từ ${dMin} đến ${dMax} ký tự.`);
  if (/<h1[ >]/.test(post.html)) e.push('Trong bài không dùng tiêu đề cấp 1 (#). Dùng ## cho mục lớn, ### cho mục nhỏ.');
  if (!/<h2[ >]/.test(post.html)) e.push('Bài cần ít nhất 1 mục lớn (dòng bắt đầu bằng ##).');
  if (post.body !== undefined) {
    e.push(...checkImageLayout(post.body));
    // Chủ web 18/12, bắt buộc: bài có ảnh thì đủ 4 ảnh = 1 thumbnail + 3 ảnh trong bài
    const inBody = (String(post.body).match(/^!\[[^\]]*\]\(anh-\d+\)/gm) || []).length;
    if (post.images?.length && !post.images.some((i) => i.tai_len) && (post.images.length !== 4 || inBody !== 3)) e.push(`Bài cần đúng 4 ảnh: 1 thumbnail + 3 ảnh trong bài (đang có ${post.images.length} ảnh, ${inBody} ảnh trong bài).`);
  }
  const alts = [post.images?.[0]?.alt, ...[...String(post.html).matchAll(/<img [^>]*alt="([^"]*)"/g)].map((m) => m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'))].filter((a) => a !== undefined);
  for (const a of new Set(alts)) { const x = checkAlt(a); if (x) e.push(x); }
  if (post.imagesMissing) e.push('Bài có ảnh (anh:) nhưng chưa tải ảnh: chạy workflow "Ảnh bài viết" cho bài này rồi build lại.');
  if (/CẦN KIỂM TRA/i.test(`${title} ${post.html}`)) e.push('Bài còn chữ [CẦN KIỂM TRA]: kiểm tra số đó (hoặc thay bằng ô số ở /bang-so-lieu) rồi xoá chữ này.');
  for (const c of post.cars || []) if (!carSlugs.has(c)) e.push(`Xe liên quan "${c}" không có trong danh sách xe.`);
  for (const [, h] of String(post.html).matchAll(/<a href="([^"]+)"/g)) {
    if (/^https:\/\//.test(h)) continue;
    if (!h.startsWith('/')) { e.push(`Link "${h}" không hợp lệ: link trong web bắt đầu bằng /, link ra ngoài bắt đầu bằng https://`); continue; }
    const p = h.split(/[?#]/)[0].replace(/\/$/, '') || '/';
    if (!paths.has(p)) e.push(`Link "${h}" trỏ tới trang không có trên web.`);
  }
  return e;
}

// Ô nhắc "Bài có đọc như người viết không?": quy tắc đơn giản trong trình duyệt, chỉ nhắc, không chặn đăng
export function humanChecks(post, front = post) {
  const title = String(front.title || '');
  const body = String(post.body || '');
  const out = [];
  const formula = /^[^:]{3,}:\s.+,\s/.test(title);
  out.push({ ok: !formula, text: formula ? 'Tiêu đề theo khuôn "X: …, …". Thử viết như câu hỏi hoặc câu nói thường.' : 'Tiêu đề không theo khuôn "X: …, …".' });
  const year = /\b20\d\d\b/.test(title);
  out.push({ ok: !year, text: year ? 'Tiêu đề có số năm. Chỉ giữ khi nội dung thật sự đổi theo năm.' : 'Tiêu đề không gắn số năm.' });
  const own = !!String(post.trai_nghiem || '').trim() || /(^|[\s(])(mình|tôi)\s/i.test(body);
  out.push({ ok: own, text: own ? 'Có trải nghiệm hoặc ý kiến riêng.' : 'Chưa có câu trải nghiệm thật. Điền ô "Trải nghiệm của mình" nếu có.' });
  const both = /^##\s*Nên làm gì tiếp/im.test(body) && post.faq?.length > 0;
  out.push({ ok: !both, text: both ? 'Bài có cả "Nên làm gì tiếp?" và "Câu hỏi thường gặp". Không bắt buộc bài nào cũng có cả hai.' : 'Không lặp khuôn kết bài cố định.' });
  const ownPhoto = (post.anh || []).some((a) => a.from === 'tai-len');
  out.push({ ok: ownPhoto, text: ownPhoto ? 'Có ảnh tự tải lên.' : 'Chưa có ảnh tự chụp (ảnh tải lên). Ảnh thật đáng tin hơn ảnh mạng.' });
  return out;
}

// Rà bài cũ (/admin → Kiểm bài): link trong bài và số tiền viết tay (không qua ô {{khóa}} nên không tự cập nhật)
const MD_LINK = /\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const MONEY = /(\d{1,3}(?:[.,]\d{3})+|\d+(?:,\d+)?)\s?(đồng|đ|vnđ|triệu|nghìn|ngàn|tỷ)(?![\p{L}])/giu;
export function auditText(raw) {
  const text = String(raw || '');
  const urls = [...new Set([...text.matchAll(MD_LINK)].map((m) => m[1]).filter((u) => !/^anh-\d+$/.test(u)))];
  const plain = text.replace(KEY, ' ');
  const fixed = [...plain.matchAll(MONEY)].map((m) => m[0].trim());
  return {
    links: { in: urls.filter((u) => u.startsWith('/')).slice(0, 60), out: urls.filter((u) => /^https?:\/\//.test(u)).slice(0, 40) },
    fixed: { n: fixed.length, sample: [...new Set(fixed)].slice(0, 4) },
  };
}

// Duyệt bài nháp: hàm ở approve.js (không phụ thuộc thư viện, scripts/duyet-bai.js chạy không cần npm ci)
export { approve } from './approve.js';
