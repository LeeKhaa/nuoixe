# Tiến độ (cập nhật 19/12/2026)

## Đang làm dở
- Không có việc code nào dở. Commit gần nhất: rút 5 title > 60 ký tự, sửa mô tả /bang-so-lieu, xoá ảnh chụp thử ở gốc repo
  → `kiem-seo.js` P0/P1/P2 đều = 0.

## Sửa 24/12: /admin sửa bài làm CI đỏ
- `finish()` trong worker/admin.js từng ghi `updated:` khi sửa bài đã đăng, trái quy tắc giữ ngày gốc (chủ web 14/12) nên test đỏ.
  Nay không ghi `updated`, chỉ cập nhật `reviewed`; bài cũ còn `updated` thì lần lưu sau tự bỏ.

## Đổi 23/12: chuẩn E-E-A-T cho bài viết
- `viet-bai.md` mục "Chuẩn E-E-A-T" + cổng chất lượng 4c ở `dang-bai.md`; nguồn nêu bằng chữ, không link (chủ web chốt 23/12).
- `checkTrust()` trong blog.check.js chặn bài nháp của bot: không nêu tên nguồn, nguồn mơ hồ, giả trải nghiệm, tự điền `trai_nghiem`,
  số research thiếu ngày. Bài chủ web tự viết không bị xét. Prompt viet-nhap.js, sua-bai.js thêm cùng luật.

## Đổi 21/12: nhận diện thương hiệu (AI Overview đoán nhầm sang camnangxe.com)
- `site.alternateName`, `site.about`, `site.founded` (config.js). `websiteLd()` + `organizationLd({ full })` ở shared.js:
  trang chủ, Giới thiệu dùng bản đủ (mô tả, năm, knowsAbout, contactPoint); bài blog vẫn bản gọn.
- /gioi-thieu: mục "Trên Cẩm Nang Xe Việt có gì", FAQ 5 câu ("là trang gì", "có phải camnangxe.com không"…) + AboutPage, FAQPage.
- Ngoài site (chủ web tự làm): mô tả fanpage ghi link web, Google Business Profile nếu muốn, nhắc tên đầy đủ kèm link khi đăng ở nơi khác.

## Đổi 19/12 (tối): thiết lập bộ SEO `/seo` (seo-aeo-geo-ultimate)
- Khu làm việc `seo/suite/` (index.md, sổ phủ 27 kỹ năng, kiểm kê 751 URL đủ điều kiện / 271 loại, bản đồ hệ SEO có sẵn).
- Chờ chủ web: có làm hồ sơ Markdown công khai (/llms.txt, /sitemap.md, bản .md mỗi trang) không — xem `seo/suite/ho-so-markdown.md`.

## Đổi 19/12 (chiều): sửa theo báo cáo SEOAUDIT + PageSpeed
- Ảnh thẻ bài: `blog.card()` / `row()` ghi rõ `eager: false` (Mustache lấy eager của bài đầu trong `{{#lead}}` → 8 ảnh trang chủ,
  4 ảnh /blog đều fetchpriority="high", không lazy). Ảnh cột bên trang chủ `small` → sizes 112px.
- `fonts.css`: khối vietnamese khai báo sau latin-ext (trình duyệt xét khối sau trước) → hết tải 5 tệp latin-ext ~67 KB/trang.
- Build rút gọn CSS vào dist/ (`minCss` trong scripts/build.js; nguồn public/ giữ nguyên). main.css gzip 23 → 18 KB.
- Organization có `logo`; trang thi bằng lái (hạng, bộ câu, chương, mẹo) có WebPage author/publisher + citation bộ đề;
  dòng "Biên soạn: Cẩm Nang Xe Việt" trong khung nguồn; `<meta name="author">` mọi trang.
- Không sửa (đúng thiết kế): câu ô tô trùng bộ 250 không ở sitemap vì canonical về trang xe máy; câu hỏi gần giống nhau là
  nguyên văn bộ đề; "cau-2" là câu số 2 chứ không phải trang trùng. Chờ chủ web: địa chỉ/điện thoại cho Organization (nếu muốn).

## Đổi 19/12: đa dạng chủ đề bài, nới rà soát số liệu
- Chủ web: bài quanh xăng nhiều quá; muốn từ khóa hot đa dạng + số liệu mới từ bên ngoài, nới rà soát.
- `scripts/tu-khoa-hot.js`: thêm seed (xe điện, cấm xe xăng, phạt nguội, sửa chữa, an toàn, ô tô…), gắn `nhom` cho gợi ý, `theoNhom`, `tinMoi` (RSS chuyên mục xe 5 báo, 7 ngày).
- `dang-bai.md`: luật đa dạng (3 bài/ngày 3 nhóm, xăng ≤ 1 bài/3 ngày, ≥ 1 bài thời sự/ngày), tiêu chí "Đa dạng" thay "Liên kết công cụ".
- `viet-bai.md` Bước 2: 1 nguồn báo chính thống là đủ, được lấy số từ web, số đề xuất ghi rõ. Vẫn giữ: không bịa, số qua `{{sl.*}}` có link + trích dẫn.
- `blog.check.js`: ngày, giờ, số hiệu QCVN/TCVN không còn bị coi là số tự viết.
- `seo/ke-hoach.md`: "Ngân hàng chủ đề đa dạng" (17 từ khóa, 6 nhóm).

## Việc tiếp theo
1. **Chủ web kiểm tra GH_TOKEN**: mở https://camnangxeviet.com/api/nhac-gio, phải thấy `coToken: true`
   (cần cho nhắc giờ dự phòng, trong đó có việc dựng lại web ngày 01/03/2027).
2. **Theo dõi văn bản đề thi mới (Thông tư 108/2026)**: khi có số câu từng chương hoặc bộ câu hỏi mới chính thức,
   điền `structure` vào rule `tt108` trong `data/thi-bang-lai.json` (khi đó hết chế độ tạm `provisional`).
   Có số liệu đủ mọi hạng ô tô / B1 thì điền `data/thi-bang-lai-b.json`, `-b1.json`. Không bịa.
3. **Sáng 01/03/2027**: xem workflow "Dựng lại web ngày đổi quy định" đã chạy và web hiện đề 40 câu cho A1/A.
4. Dùng trang /admin → "Lượt dùng" + Search Console để quyết định bỏ/gộp trang ít người dùng (đã đề xuất, chưa làm).
5. Nội dung: chủ web viết thêm bài blog (không đề xuất AI viết nháp).

## Bug / tồn tại
- Từ 01/03/2027 hạng B đã biết số liệu mới (50 câu, 33 phút, đạt 45) nhưng thi thử ô tô vẫn đề cũ,
  vì quy tắc áp cho cả loại bằng; chuyển riêng từng hạng chưa làm.
