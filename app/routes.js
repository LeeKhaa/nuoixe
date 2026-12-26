// Bảng URL → controller. Đọc file này là biết web có những trang nào.
import * as page from './controllers/page.controller.js';
import * as chiphi from './controllers/chiphi.controller.js';
import * as tragop from './controllers/tragop.controller.js';
import * as sosanh from './controllers/sosanh.controller.js';
import * as congcu from './controllers/congcu.controller.js';
import * as thongtin from './controllers/thongtin.controller.js';
import * as xeCtrl from './controllers/xe.controller.js';
import * as xe from './models/xe.model.js';
import * as otoCtrl from './controllers/oto.controller.js';
import * as otoTools from './controllers/oto-congcu.controller.js';
import { NHOM } from './models/oto-loc.model.js';
import * as oto from './models/oto.model.js';
import * as otoAnh from './models/oto-anh.model.js';
import * as legal from './controllers/legal.controller.js';
import * as blogCtrl from './controllers/blog.controller.js';
import * as blog from './models/blog.model.js';
import * as gplx from './controllers/gplx.controller.js';
import * as cumCtrl from './controllers/cum.controller.js';
import * as cum from './models/cum.model.js';

export const routes = [
  { path: '/', handler: page.home },
  // Trang trụ cột của từng cụm chủ đề (content/cum/*.md): gom công cụ + bài blog cùng chủ đề
  ...cum.pages().map((h) => ({ path: h.path, handler: () => cumCtrl.hub(h.slug) })),
  { path: '/chi-phi-nuoi-xe', handler: chiphi.chiPhi },
  { path: '/tra-gop-xe-may', handler: tragop.traGop },
  { path: '/so-sanh-xe', handler: sosanh.soSanh },
  { path: '/gia-lan-banh', handler: congcu.giaLanBanh },
  ...xe.withPage().filter((m) => m.status === 'dang-ban').map((m) => ({ path: `/gia-lan-banh/${m.slug}`, handler: () => congcu.giaLanBanhXe(m.slug) })),
  { path: '/tim-xe', handler: congcu.timXe },
  { path: '/kiem-dinh-khi-thai', handler: () => congcu.khiThai() },
  { path: '/gia-xang', handler: () => thongtin.giaXang() },
  { path: '/xe-dien-hay-xe-xang', handler: thongtin.xeDien },
  { path: '/phi-sang-ten-xe', handler: thongtin.sangTen },
  { path: '/muc-phat-xe-may', handler: thongtin.mucPhat },
  { path: '/muc-phat-o-to', handler: thongtin.mucPhatOto },
  // Thi bằng lái A1, A: tổng quan, thi thử, 6 chương học, 250 trang từng câu
  { path: gplx.LANDING, handler: gplx.chung },
  ...gplx.KINDS.flatMap((g) => [
    // Trang ôn tập từng hạng: hạng đầu ở trang gốc; hạng khác dùng chung bộ câu nên không đưa lên Google
    ...g.K.hangs.map((h, i) => ({ path: i ? `${g.BASE}/hang-${h.toLowerCase()}` : g.BASE, handler: () => g.hub(h), ...(i ? { noindex: true } : {}) })),
    { path: `${g.BASE}/${g.bankIds().length}-cau`, handler: g.bank },
    { path: `${g.BASE}/thi-thu`, handler: g.thiThu },
    { path: `${g.BASE}/on-tap`, handler: () => g.onTap('sai'), noindex: true },
    { path: `${g.BASE}/luyen-sa-hinh`, handler: () => g.onTap('sa-hinh'), noindex: true },
    { path: `${g.BASE}/meo-nho`, handler: g.meoNho },
    ...g.CHAPTERS.map((c) => ({ path: c.href, handler: () => g.chapter(c.slug) })),
    // Câu trùng với bộ xe máy: trang vẫn có nhưng canonical về bản xe máy, không vào sitemap
    ...g.questionIds().map((id) => ({ path: `${g.BASE}/cau-${id}`, handler: () => g.cau(id), nositemap: !!g.dupOf(id) })),
  ]),
  { path: '/le-phi-thi-bang-lai', handler: gplx.lePhi },
  { path: '/xe', handler: xeCtrl.list },
  // Mỗi xe đủ dữ liệu một trang /xe/[ma]
  ...xe.withPage().map((m) => ({ path: `/xe/${m.slug}`, handler: () => xeCtrl.detail(m.slug) })),
  // Ô tô (data/o-to.json): danh sách, mỗi hãng một trang, mỗi mẫu xe một trang, công cụ, các cặp so sánh
  { path: '/o-to', handler: otoCtrl.list, lastmod: oto.updated() },
  ...oto.brands().map((b) => oto.brandSlug(b.name)).map((slug) => ({ path: `/o-to/hang/${slug}`, handler: () => otoCtrl.brand(slug), lastmod: oto.updated() })),
  ...NHOM.map(({ slug }) => ({ path: `/o-to/loai/${slug}`, handler: () => otoCtrl.group(slug), lastmod: oto.updated() })),
  { path: '/gia-lan-banh-o-to', handler: otoTools.lanBanh },
  { path: '/tra-gop-o-to', handler: otoTools.traGop },
  { path: '/tim-o-to', handler: otoTools.timXe },
  { path: '/chi-phi-nuoi-o-to', handler: otoTools.chiPhi },
  { path: '/so-sanh-o-to', handler: () => otoTools.soSanh() },
  ...otoTools.pairList().map((p) => ({ path: otoTools.pairPath(p), handler: () => otoTools.soSanh(p), lastmod: oto.updated() })),
  ...oto.all().map((m) => ({ path: `/o-to/${m.slug}`, handler: () => otoCtrl.detail(m.slug), lastmod: oto.updated(), images: otoAnh.bySlug(m.slug)?.colors.map((c) => c.img) })),
  { path: '/blog', handler: () => blogCtrl.list() },
  // Quá 30 bài: /blog/trang/2, /blog/trang/3… (trang 1 là /blog)
  ...Array.from({ length: blogCtrl.pageCount() - 1 }, (_, i) => ({ path: blogCtrl.pagePath(i + 2), handler: () => blogCtrl.list(i + 2) })),
  // lastmod trong sitemap = ngày sửa bài (updated), để Google/Bing biết bài nào mới đổi
  ...blog.all().map((p) => ({ path: `/blog/${p.slug}`, handler: () => blogCtrl.post(p.slug), lastmod: p.updated.slice(0, 10) })),
  ...blog.drafts().map((p) => ({ path: `/blog/${p.slug}`, handler: () => blogCtrl.post(p.slug), draft: true })),
  // Trang ẩn cho người viết bài: tra ô số liệu {{khóa}} (noindex, không vào sitemap)
  { path: '/bang-so-lieu', handler: blogCtrl.soLieu, draft: true },
  { path: '/gioi-thieu', handler: legal.gioiThieu },
  { path: '/lien-he', handler: legal.lienHe },
  { path: '/chinh-sach-bao-mat', handler: legal.baoMat },
  { path: '/dieu-khoan', handler: legal.dieuKhoan },
];

// Trang lỗi 404 (xuất ra dist/404.html, Cloudflare tự dùng)
export const notFound = page.notFound;

