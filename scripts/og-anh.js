// Tạo ảnh chia sẻ link (og:image, 1200×630) vào public/img/og/. Chạy trên máy có Playwright: npm run og
// Ảnh không ghi giá hay con số nên không lỗi thời; chỉ chạy lại khi thêm xe, thêm trang hoặc đổi tên site.
// Trang nào chưa có ảnh riêng thì dùng ảnh trang chủ (app/controllers/shared.js → ogImage).
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { site } from '../app/config.js';
import * as xe from '../app/models/xe.model.js';

const OUT = new URL('../public/img/og/', import.meta.url);
const FONTS = new URL('../public/fonts/', import.meta.url).href;

// Tên file (không đuôi) = khóa trong ogImage(): trang-chu, đường dẫn trang bỏ "/", xe-<slug>
export const PAGES = {
  'trang-chu': ['Miễn phí · không cần đăng ký', 'Nuôi xe mỗi tháng hết bao nhiêu?', 'Tính tiền xăng, trả góp, giá lăn bánh, so sánh xe máy'],
  'chi-phi-nuoi-xe': ['Công cụ tính', 'Chi phí nuôi xe máy mỗi tháng', 'Tiền xăng, gửi xe, thay nhớt, bảo dưỡng, so tối đa 4 xe'],
  'tra-gop-xe-may': ['Công cụ tính', 'Mua xe máy trả góp', 'Tiền trả mỗi tháng, tổng lãi và lãi suất thật'],
  'so-sanh-xe': ['Công cụ tính', 'So sánh 2 xe máy', 'Giá lăn bánh, thông số, ăn xăng, tổng chi phí sau 3 năm'],
  'gia-lan-banh': ['Công cụ tính', 'Giá lăn bánh xe máy', 'Giá xe + trước bạ + biển số + bảo hiểm, từng phiên bản'],
  'tim-xe': ['Công cụ tính', 'Tìm xe máy hợp với bạn', 'Theo ngân sách, quãng đường, bằng lái, vóc dáng, hãng'],
  'tim-o-to': ['Ô tô', 'Tìm ô tô hợp với bạn', 'Theo ngân sách, số người, kiểu dáng, nhiên liệu, an toàn'],
  'xe-dien-hay-xe-xang': ['Công cụ tính', 'Xe điện hay xe xăng?', 'So tiền sạc theo giá điện bậc thang với tiền xăng'],
  'phi-sang-ten-xe': ['Công cụ tính', 'Phí sang tên xe máy cũ', 'Lệ phí trước bạ và lệ phí đăng ký theo số năm đã dùng'],
  xe: ['Tra cứu', 'Giá và mức ăn xăng các xe máy', 'Giá niêm yết từng phiên bản, bình xăng, Honda và Yamaha'],
  'o-to': ['Ô tô', 'Bảng giá ô tô tại Việt Nam', 'Giá niêm yết, lăn bánh, ảnh và thông số từng phiên bản'],
  'gia-lan-banh-o-to': ['Ô tô', 'Giá lăn bánh ô tô', 'Trước bạ theo tỉnh, biển số, đăng kiểm, bảo hiểm'],
  'tra-gop-o-to': ['Ô tô', 'Mua ô tô trả góp', 'Lãi ưu đãi, lãi sau ưu đãi, tiền trả từng năm'],
  'chi-phi-nuoi-o-to': ['Ô tô', 'Chi phí nuôi ô tô mỗi tháng', 'Xăng, phí đường bộ, bảo hiểm, gửi xe, bảo dưỡng'],
  'so-sanh-o-to': ['Ô tô', 'So sánh 2 ô tô', 'Giá, lăn bánh, thông số từng phiên bản'],
  'gia-xang': ['Tra cứu', 'Giá xăng, dầu hôm nay', 'Giá vùng 1 và lịch sử các kỳ điều chỉnh'],
  'kiem-dinh-khi-thai': ['Tra cứu', 'Xe máy có phải kiểm định khí thải?', 'Ngày bắt đầu, mức khí thải và hạn cuối theo năm sản xuất'],
  'muc-phat-xe-may': ['Tra cứu', 'Mức phạt lỗi xe máy', 'Vượt đèn đỏ, nồng độ cồn, mũ bảo hiểm, trừ điểm bằng lái'],
  'muc-phat-o-to': ['Tra cứu', 'Mức phạt lỗi ô tô', 'Đủ lỗi ô tô, xe khách, xe tải theo NĐ 168, sửa đổi NĐ 238'],
  'thi-bang-lai': ['Thi thử bằng lái xe', '15 hạng: A1, A, B1, B, C, D, E', 'Đề như thi thật, có đáp án, học theo chương'],
  'thi-bang-lai-xe-may': ['Thi bằng lái xe máy A1, A', 'Thi thử 250 câu có đáp án', 'Đề ngẫu nhiên như thi thật, học theo chương, có hình'],
  'thi-bang-lai-mo-to-b1': ['Thi bằng lái mô tô B1', 'Thi thử 300 câu có đáp án', 'Đề 25 câu như thi thật, học theo chương, có hình'],
  'thi-bang-lai-o-to': ['Thi bằng lái ô tô hạng B, C, D, E', 'Thi thử 600 câu có đáp án', 'Đề ngẫu nhiên như thi thật, học theo chương, có hình'],
  'le-phi-thi-bang-lai': ['Lệ phí thi bằng lái', 'Phí sát hạch và cấp bằng xe máy, ô tô', 'Mức thu thống nhất cả nước từ 01/01/2026'],
  blog: ['Blog', 'Chuyện tiền nong khi nuôi xe', 'Bài ngắn, có số: tiền xăng, trả góp, chọn xe'],
};
export const carPages = () => Object.fromEntries(xe.withPage().map((m) => [`xe-${m.slug}`, [`${m.typeLabel} ${m.brand}`, m.fullName, 'Giá từng phiên bản, ăn xăng, chi phí nuôi mỗi tháng']]));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// Logo biển số (giống public/favicon.svg và partials/logo.html): biểu tượng vuông cho hình mờ, plate() cho dòng tên site
export const logo = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><rect x="1" y="2" width="30" height="28" rx="5" fill="#fff" stroke="#1c1917" stroke-width="2"/><path d="M2 7a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v5H2z" fill="#c2410c"/><text x="16" y="26.5" text-anchor="middle" font-family="L" font-weight="700" font-size="13" fill="#1c1917">XV</text></svg>`;
export const plate = (k = 2) => `<span style="display:inline-flex;flex-direction:column;border:${2 * k}px solid #1c1917;border-radius:${6 * k}px;overflow:hidden;line-height:1;text-align:center;background:#fff"><span style="background:#c2410c;color:#fff;font:700 ${10 * k}px/1 B;letter-spacing:.16em;padding:${4 * k}px ${10 * k}px ${3 * k}px">CẨM NANG</span><span style="color:#1c1917;font:700 ${21 * k}px/1 L;padding:${3 * k}px ${10 * k}px ${4 * k}px;white-space:nowrap">Xe Việt</span></span>`;
export const fontFaces = [400, 600, 700].flatMap((w) => ['vietnamese', 'latin', 'latin-ext'].map((s) => `@font-face{font-family:B;font-weight:${w};src:url(${FONTS}be-vietnam-pro-${s}-${w}-normal.woff2)}`)).join('')
  + ['vietnamese', 'latin', 'latin-ext'].map((s) => `@font-face{font-family:L;font-weight:700;src:url(${FONTS}literata-${s}-700-normal.woff2)}`).join('');
const html = ([kicker, title, sub]) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fontFaces}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;font-family:B;background:#fff;color:#14181f;position:relative;overflow:hidden}
.bar{position:absolute;left:0;top:0;bottom:0;width:16px;background:#c2410c}.wm{position:absolute;right:-90px;bottom:-110px;opacity:.07}
.in{position:absolute;inset:64px 80px 56px 96px;display:flex;flex-direction:column}.br{display:flex;align-items:center;gap:16px;font-size:34px;font-weight:700;margin-bottom:20px}
.k{margin-top:auto;align-self:flex-start;background:#fdebe5;color:#9a3412;font-weight:600;font-size:28px;padding:8px 20px;border-radius:10px}
h1{margin-top:20px;font-size:76px;line-height:1.1;font-weight:700;letter-spacing:-.01em;max-width:900px}
p{margin-top:20px;font-size:34px;line-height:1.35;color:#5b6472;max-width:860px}.u{margin-top:auto;padding-top:32px;font-size:28px;font-weight:600;color:#c2410c}
</style></head><body><div class="bar"></div><div class="wm">${logo(520)}</div><div class="in"><div class="br">${plate(1.6)}</div>
<span class="k">${esc(kicker)}</span><h1>${esc(title)}</h1><p>${esc(sub)}</p><div class="u">${new URL(site.url).host}</div></div></body></html>`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = new URL('_og.html', OUT);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  // npm run og -- o-to tra-gop-o-to: chỉ tạo các ảnh có tên này
  const only = process.argv.slice(2);
  const all = Object.fromEntries(Object.entries({ ...PAGES, ...carPages() }).filter(([name]) => !only.length || only.includes(name)));
  for (const [name, text] of Object.entries(all)) {
    fs.writeFileSync(tmp, html(text));
    await p.goto(tmp.href);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: new URL(`${name}.jpg`, OUT).pathname, type: "jpeg", quality: 85 });
  }
  await b.close();
  fs.rmSync(tmp);
  console.log(`Đã tạo ${Object.keys(all).length} ảnh trong public/img/og/`);
}
