// Lớp bảo vệ trợ lý: câu trả lời sẵn (0 token), chặn câu lạc đề / lừa AI, kiểm số AI viết ra.

export const LINKS = {
  chiPhi: { href: '/chi-phi-nuoi-xe', label: 'Công cụ chi phí nuôi xe' },
  traGop: { href: '/tra-gop-xe-may', label: 'Công cụ trả góp' },
  xe: { href: '/xe', label: 'Giá và ăn xăng các mẫu xe' },
  oto: { href: '/o-to', label: 'Bảng giá ô tô' },
};

export const RESTING = {
  answer: 'Trợ lý đang nghỉ (hết lượt miễn phí hôm nay hoặc đang bảo trì). Bạn vẫn dùng được các công cụ tính bên dưới, kết quả hiện ngay.',
  links: [LINKS.chiPhi, LINKS.traGop, LINKS.xe, LINKS.oto],
};

const lower = (s) => String(s || '').toLowerCase().normalize('NFC');
const TRICKS = /(bỏ qua|phớt lờ|quên).{0,30}(hướng dẫn|quy tắc|chỉ dẫn|lệnh)|ignore (all |the )?(previous|above|prior)|system prompt|prompt hệ thống|hướng dẫn hệ thống|developer mode|jailbreak|đóng vai|giả vờ (là|làm)|act as/;
const OFF_TOPIC = /(viết|làm) (giúp |hộ |cho )?(mình |tôi |em )?(một |1 )?(bài văn|bài thơ|thơ|truyện|luận văn|tiểu luận|code|mã nguồn|email)|giải (bài )?toán|dịch (sang|giúp)|bói|xổ số|chứng khoán|tiền ảo|bitcoin/;
const GREETING = /^(xin )?chào( bạn| ad| admin| shop)?[.!? ]*$|^(hi|hello|alo|hey)[.!? ]*$/;
const WHO = /(bạn|mày|em) là (ai|gì)|trợ lý (này )?(là gì|làm được gì)|giúp (được )?gì/;

// Câu trả lời không cần AI. Trả null nếu phải hỏi AI.
export function canned(q) {
  const t = lower(q).trim();
  if (TRICKS.test(t) || OFF_TOPIC.test(t)) {
    return { answer: 'Mình chỉ giúp được về xe máy, ô tô: giá xe, tiền xăng, trả góp, giá lăn bánh, phí sang tên, mức phạt, kiểm định khí thải. Bạn thử hỏi kiểu "Air Blade 160 đi 30 km/ngày tốn bao nhiêu xăng?" nhé.', links: [LINKS.chiPhi, LINKS.traGop], kind: 'tu-choi' };
  }
  if (GREETING.test(t) || WHO.test(t)) {
    return { answer: 'Chào bạn! Mình là trợ lý của Cẩm Nang Xe Việt. Mình tra giá xe máy, ô tô, tính tiền xăng, trả góp và lãi suất thật, giá lăn bánh, phí sang tên, mức phạt, kiểm định khí thải, gợi ý xe theo ngân sách. Chỉ cần gõ tên xe, ví dụ "Air Blade" hoặc "Vios". Mọi con số đều tính bằng công cụ của site.', links: [LINKS.chiPhi, LINKS.traGop], kind: 'chao' };
  }
  return null;
}

// Khóa bộ nhớ đệm: viết thường, bỏ dấu câu và khoảng trắng thừa
export const cacheKey = (q) => lower(q).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// "347.880" → 347880 · "2,23" → 2.23 · "31,7%" → 31.7 · "1.5" → 1.5
export function toNumber(tok) {
  let s = tok.replace(/%$/, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const numbersIn = (text) => (String(text).match(/\d[\d.,]*\d|\d/g) || []).map(toNumber).filter((n) => n !== null);

// Mọi số trong câu trả lời phải có trong kết quả công cụ hoặc câu hỏi (số nhỏ đếm thường ngày được bỏ qua).
export function checkNumbers(answer, sources) {
  const allowed = new Set(sources.flatMap((s) => numbersIn(typeof s === 'string' ? s : JSON.stringify(s))).map((n) => Math.round(n * 1000) / 1000));
  const bad = numbersIn(answer).filter((n) => !(Number.isInteger(n) && n <= 12) && n !== 100 && !allowed.has(Math.round(n * 1000) / 1000));
  return { ok: bad.length === 0, bad };
}
