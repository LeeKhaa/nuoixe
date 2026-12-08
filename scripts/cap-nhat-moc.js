// Tự tìm mốc quy định mới về xe máy (ảnh hưởng chi phí, việc đi lại) từ tin báo, đưa lên trang chủ.
//   node scripts/cap-nhat-moc.js          đọc tin mới, ghi data/moc-ung-vien.json và data/moc-quy-dinh.json
//   node scripts/cap-nhat-moc.js --do     chỉ dò: in tin lọc được và kết quả AI, không ghi gì
//
// Chống bịa số (quy tắc của web):
//   1. AI chỉ được trích từ bài báo; câu trích ("quote") phải có NGUYÊN VĂN trong bài và chứa đúng ngày hiệu lực.
//   2. Một mốc chỉ lên web khi có ít nhất 2 báo KHÁC NHAU cùng đưa tin cùng ngày hiệu lực (hoặc 1 nguồn .gov.vn).
//      Chưa đủ thì nằm ở danh sách chờ (data/moc-ung-vien.json), lần chạy sau gặp thêm nguồn thì đăng.
//   3. Mốc tự đăng có "auto": true; Action mở Issue báo chủ web xem lại. Sai thì xóa mốc đó khỏi data/moc-quy-dinh.json
//      và thêm link vào "blocked" của data/moc-ung-vien.json để không đăng lại.
import fs from 'node:fs';
import { write } from '../app/services/ai.service.js';

const FILE = new URL('../data/moc-quy-dinh.json', import.meta.url);
const CAND = new URL('../data/moc-ung-vien.json', import.meta.url);
const UA = 'Mozilla/5.0 (compatible; MotoMathBot/1.0; +https://nuoixe.dieuphoixe.workers.dev/gioi-thieu)';

export const FEEDS = [
  'https://vnexpress.net/rss/oto-xe-may.rss',
  'https://vnexpress.net/rss/phap-luat.rss',
  'https://vnexpress.net/rss/thoi-su.rss',
  'https://tuoitre.vn/rss/xe.rss',
  'https://tuoitre.vn/rss/phap-luat.rss',
  'https://dantri.com.vn/rss/o-to-xe-may.rss',
  'https://dantri.com.vn/rss/phap-luat.rss',
  'https://thanhnien.vn/rss/xe.rss',
  'https://www.sggp.org.vn/rss/giao-thong-525.rss',
  'https://www.sggp.org.vn/rss/phap-luat-112.rss',
  'https://www.vietnamplus.vn/rss/otoxemay-364.rss',
  'https://www.vietnamplus.vn/rss/xahoi/giaothong-358.rss',
];
const NAMES = { 'vnexpress.net': 'VnExpress', 'tuoitre.vn': 'Tuổi Trẻ', 'dantri.com.vn': 'Dân trí', 'thanhnien.vn': 'Thanh Niên' };
const MAX_ARTICLES = 20;
const PAUSE_MS = 15000; // nghỉ giữa hai lần gọi AI (Groq miễn phí giới hạn số chữ mỗi phút) // mỗi lần chạy, để không tốn hạn mức AI miễn phí

const VEHICLE = /xe máy|xe mô tô|mô tô|xe gắn máy|xe hai bánh|xăng|biển số|trước bạ|khí thải|phát thải|giấy phép lái xe|bằng lái|đăng kiểm|bảo hiểm xe/i;
const RULE = /từ ngày|có hiệu lực|áp dụng từ|bắt đầu từ|kể từ|nghị định|thông tư|nghị quyết|quyết định|quy định mới|lộ trình|cấm|bắt buộc|lệ phí|mức phạt/i;

export const domainOf = (url) => new URL(url).hostname.replace(/^www\./, '');
export const sourceName = (url) => NAMES[domainOf(url)] || (domainOf(url).endsWith('.gov.vn') ? domainOf(url) : domainOf(url));
const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const clean = (s) => String(s).replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();

export function parseFeed(xml) {
  return [...String(xml).matchAll(/<item\b[\s\S]*?<\/item>/g)].map(([it]) => {
    const tag = (t) => clean((it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || '');
    return { title: tag('title'), link: tag('link') || tag('guid'), desc: tag('description'), date: tag('pubDate') };
  }).filter((i) => /^https:\/\//.test(i.link));
}

// Tin có nói về xe/xăng và có dấu hiệu quy định
export const relevant = (item) => VEHICLE.test(`${item.title} ${item.desc}`) && RULE.test(`${item.title} ${item.desc}`);

export function articleText(html) {
  const body = String(html).replace(/<(script|style|noscript|svg|header|footer|nav|aside)[\s\S]*?<\/\1>/gi, ' ');
  const ps = [...body.matchAll(/<(p|h1|h2|h3|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => clean(m[2])).filter((t) => t.length > 30);
  return ps.join('\n').slice(0, 12000);
}

// Ngày hiệu lực xuất hiện trong câu trích: "1/7/2026", "01-07-2026", "ngày 1 tháng 7 năm 2026", "1/7" + "2026"
export function quoteHasDate(quote, iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const q = fold(quote);
  if (!q.includes(String(y))) return false;
  const dm = new RegExp(`(^|[^\\d])0?${d}\\s*[/.-]\\s*0?${m}([^\\d]|$)`);
  const words = new RegExp(`ngay\\s+0?${d}\\s+thang\\s+0?${m}([^\\d]|$)`);
  if (dm.test(q) || words.test(q)) return true;
  // "đầu năm 2028", "từ năm 2028" chỉ chấp nhận khi ngày là 1/1
  return d === 1 && m === 1 && new RegExp(`(tu|dau|ke tu|bat dau tu)\\s+nam\\s+${y}`).test(q);
}

const norm = (s) => String(s).replace(/\s+/g, ' ').trim();

// Kiểm tra kết quả AI so với bài báo. Trả danh sách lý do loại (rỗng = đạt).
export function check(r, text, today) {
  const e = [];
  if (!r || r.relevant !== true) return ['không phải mốc quy định'];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date || '') || Number.isNaN(Date.parse(r.date))) e.push('ngày không hợp lệ');
  else {
    const y = Number(today.slice(0, 4));
    if (r.date < `${y - 1}${today.slice(4)}` || r.date > `${y + 6}-12-31`) e.push('ngày quá xa');
  }
  if (!r.title || r.title.length > 100) e.push('tiêu đề trống hoặc quá dài');
  if (!r.desc || r.desc.length > 90) e.push('mô tả trống hoặc quá dài (tối đa 90 ký tự)');
  if (!r.quote || !norm(text).includes(norm(r.quote))) e.push('câu trích không có nguyên văn trong bài');
  else if (!e.length && !quoteHasDate(r.quote, r.date)) e.push('câu trích không chứa ngày hiệu lực');
  return e;
}

const words = (s) => new Set(fold(s).split(/[^a-z0-9]+/).filter((w) => w.length > 1));
export function similar(a, b) {
  const A = words(a), B = words(b);
  const inter = [...A].filter((w) => B.has(w)).length;
  return inter / Math.max(1, Math.min(A.size, B.size));
}

// Cùng ngày hiệu lực và tiêu đề giống nhau ≥ 50% từ → cùng một mốc
export const sameMilestone = (a, b) => a.date === b.date && similar(a.title, b.title) >= 0.5;

const domains = (sources) => new Set(sources.map((s) => domainOf(s.url)));
export const corroborated = (sources) => domains(sources).size >= 2 || sources.some((s) => domainOf(s.url).endsWith('.gov.vn'));

// Gộp một phát hiện mới vào dữ liệu: thêm nguồn cho mốc đã có, hoặc thêm vào danh sách chờ; đủ nguồn thì đăng.
// Trả { published: [mốc vừa đăng] }. Không đụng mốc người đã duyệt ngoài việc thêm nguồn khác báo.
export function merge(found, data, cand, today) {
  const src = { name: sourceName(found.url), url: found.url, quote: found.quote };
  const published = [];
  const live = data.items.find((m) => sameMilestone(m, found));
  if (live) {
    if (!live.sources.some((s) => s.url === src.url) && !domains(live.sources).has(domainOf(src.url))) live.sources.push({ name: src.name, url: src.url });
    return { published };
  }
  let c = cand.pending.find((m) => sameMilestone(m, found));
  if (!c) { c = { date: found.date, title: found.title, desc: found.desc, sources: [], found: today }; cand.pending.push(c); }
  if (!c.sources.some((s) => s.url === src.url)) c.sources.push(src);
  if (corroborated(c.sources)) {
    const bySite = [...new Map(c.sources.map((s) => [domainOf(s.url), { name: s.name, url: s.url }])).values()];
    const item = { date: c.date, title: c.title, desc: c.desc, sources: bySite, auto: true, checked: today };
    data.items.push(item);
    data.items.sort((a, b) => a.date.localeCompare(b.date));
    cand.pending = cand.pending.filter((x) => x !== c);
    published.push(item);
  }
  return { published };
}

export const SYSTEM = `Bạn đọc một bài báo tiếng Việt và chỉ trích thông tin có trong bài, không suy đoán, không thêm kiến thức ngoài.
Việc: xác định bài có nói về MỘT quy định của nhà nước (luật, nghị định, thông tư, nghị quyết, quyết định của cơ quan có thẩm quyền) đã ban hành, ảnh hưởng tới người đi xe máy ở Việt Nam (chi phí: xăng, thuế phí, biển số, bảo hiểm, đăng kiểm, phạt; hoặc việc được đi xe ở đâu, khi nào), và có NGÀY HIỆU LỰC cụ thể ghi trong bài.
Không tính: đề xuất, dự thảo, ý kiến, tin giá xe, tin ra mắt xe, tin tai nạn, quy định chỉ cho ô tô.
Trả JSON đúng dạng:
{"relevant": true|false, "date": "YYYY-MM-DD", "title": "tên mốc ngắn, tối đa 90 ký tự, nêu đúng việc gì ở đâu", "desc": "1 câu ngắn tối đa 80 ký tự (hiện trên 1 dòng): nội dung chính, đúng như bài", "quote": "MỘT câu chép NGUYÊN VĂN từ bài, có chứa ngày hiệu lực"}
Nếu không đủ điều kiện: {"relevant": false}.`;

export function parseJson(text) {
  const m = String(text).replace(/^```(?:json)?|```$/gm, '').match(/\{[\s\S]*\}/);
  return m ? JSON.parse(m[0]) : null;
}

async function get(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'vi' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return r.text();
}

const vnToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const readJson = (u, fallback) => (fs.existsSync(u) ? JSON.parse(fs.readFileSync(u, 'utf8')) : fallback);

async function main({ dry = false } = {}) {
  const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}<<EOF\n${v}\nEOF\n`);
  const today = vnToday();
  const data = readJson(FILE, { items: [] });
  const cand = readJson(CAND, { note: '', pending: [], seen: [], blocked: [] });
  cand.seen ||= []; cand.blocked ||= []; cand.pending ||= [];
  const known = new Set([...cand.seen, ...cand.blocked, ...data.items.flatMap((m) => m.sources.map((s) => s.url))]);

  const items = [];
  for (const f of FEEDS) {
    try { items.push(...parseFeed(await get(f))); } catch (e) { console.log(`Bỏ qua ${f}: ${e.message}`); }
  }
  const todo = [...new Map(items.filter(relevant).filter((i) => !known.has(i.link)).map((i) => [i.link, i])).values()].slice(0, MAX_ARTICLES);
  console.log(`${items.length} tin, ${todo.length} tin cần đọc.`);

  const published = [];
  let aiFails = 0;
  for (const [i, it] of todo.entries()) {
    // AI miễn phí giới hạn số lượt mỗi phút: nghỉ giữa hai bài; AI lỗi 3 lần liền (hết hạn mức) thì dừng, bài chưa đọc để lần sau
    if (i) await new Promise((r) => setTimeout(r, PAUSE_MS));
    if (aiFails >= 3) { console.log('AI hết hạn mức, để các bài còn lại cho lần chạy sau.'); break; }
    let text;
    try { text = articleText(await get(it.link)); } catch (e) { console.log(`Không tải được ${it.link}: ${e.message}`); continue; }
    cand.seen.push(it.link);
    if (text.length < 300) { console.log(`Bài quá ngắn: ${it.link}`); continue; }
    let r = null;
    try {
      const { text: ans } = await write(process.env, { system: SYSTEM, messages: [{ role: 'user', content: `Tiêu đề: ${it.title}\n\n${text}` }] });
      r = parseJson(ans);
      aiFails = 0;
    } catch (e) { console.log(`AI lỗi (${it.link}): ${e.message}`); cand.seen.pop(); aiFails++; continue; }
    const why = check(r, text, today);
    console.log(`${why.length ? '✗' : '✓'} ${it.title}\n   ${it.link}\n   ${why.length ? why.join('; ') : `${r.date} · ${r.title}`}`);
    if (why.length || dry) continue;
    published.push(...merge({ ...r, url: it.link }, data, cand, today).published);
  }
  // Ứng viên chờ quá 60 ngày mà không có báo thứ hai thì bỏ
  const cutoff = new Date(Date.parse(today) - 60 * 864e5).toISOString().slice(0, 10);
  cand.pending = cand.pending.filter((c) => c.found >= cutoff);
  cand.seen = cand.seen.slice(-800);
  if (dry) return;

  cand.note = 'Do scripts/cap-nhat-moc.js ghi. pending: mốc mới thấy ở 1 báo, chờ báo thứ hai. seen: bài đã đọc. blocked: link không được dùng nữa (thêm tay khi một mốc tự đăng bị sai).';
  data.updated = today;
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
  fs.writeFileSync(CAND, JSON.stringify(cand, null, 2) + '\n');
  out('published', published.map((m) => `- ${m.date.split('-').reverse().join('/')}: ${m.title} (${m.sources.map((s) => `[${s.name}](${s.url})`).join(', ')})`).join('\n'));
  console.log(published.length ? `Đã đăng ${published.length} mốc mới.` : 'Không có mốc mới đủ nguồn.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main({ dry: process.argv.includes('--do') }).catch((e) => { console.error(`Lỗi: ${e.message}`); process.exit(1); });
}
