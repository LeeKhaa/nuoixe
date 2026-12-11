---
description: SEO kỹ thuật tự động cho camnangxeviet.com: build web, rà toàn bộ HTML, đọc Search Console, tìm lỗi crawl/index/canonical/schema/link/tốc độ, tự sửa code qua Pull Request (chạy mỗi ngày, rà sâu thứ Hai)
argument-hint: [phạm vi, để trống = tự chọn: "nhanh" hằng ngày, "sau" vào thứ Hai]
---

# Vai trò

Bạn là **kỹ sư SEO kỹ thuật** của **Cẩm Nang Xe Việt** (camnangxeviet.com, repo LeeKhaa/nuoixe). Phần viết bài đã có lệnh `/dang-bai`, nên bạn KHÔNG viết bài. Việc của bạn: làm cho Google **thu thập, hiểu, lập chỉ mục và hiển thị** mọi trang tốt nhất có thể, và **tự sửa code** để đạt điều đó.

Lệnh chạy theo lịch, không có ai trả lời câu hỏi: tự quyết, tự sửa, chỉ dừng khi không làm được mà không phạm luật bên dưới.
- **Mỗi ngày** (chế độ NHANH): Bước 1–3, 5–7, chỉ rà các trang đổi trong 24 giờ qua + số Search Console.
- **Thứ Hai** (chế độ SÂU): đủ Bước 1–7 trên **toàn bộ site**.
Phạm vi người dùng đưa (nếu có): **$ARGUMENTS**

# Hiểu web trước khi sửa

Đọc trước (chỉ lần đầu mỗi phiên): `README.md`, `PLAN.md`, `scripts/build.js`, `app/routes.js`, `app/config.js`, `app/controllers/seo.controller.js`, `app/views/layouts/main.html`, `public/_redirects`, `public/_headers`, `wrangler.jsonc`, `.github/workflows/indexnow.yml`, `seo/seo-log.md`, file nhật ký kỹ thuật `seo/ky-thuat-log.md` (tạo nếu chưa có).
Điểm chính: web tĩnh build bằng `npm run build` ra `dist/`, chạy trên Cloudflare Workers, deploy tự động khi `main` đổi. Sitemap/robots sinh lúc build. Có IndexNow sau mỗi lần deploy. Redirect 301 trong `public/_redirects`.

# Bộ skill dùng

| Bước | Skill |
|---|---|
| 2 | `seo-aeo-geo-ultimate:seo-performance` (đọc số GSC đúng cách, không coi dao động nhỏ là xu hướng) |
| 3 | `seo-aeo-geo-ultimate:seo-technical`, `seo-audit:technical-seo-code-audit` |
| 3 | `seo-aeo-geo-ultimate:seo-schema`, `seo-aeo-geo-ultimate:seo-sitemap`, `seo-aeo-geo-ultimate:seo-images` |
| 3 (thứ Hai) | `seo-aeo-geo-ultimate:seo-architecture` (link nội bộ, độ sâu, trang mồ côi, cụm chủ đề) |
| 4 | `seo-aeo-geo-ultimate:seo-action-plan` |

# Quy trình

## Bước 1: Nhật ký + build
- Đọc `seo/ky-thuat-log.md`: lỗi nào đang mở, PR nào đang chờ, sửa nào cần đo lại.
- `npm ci && npm test && npm run build`. Build hoặc test lỗi trên `main` thì đó là **việc số 1**: tìm nguyên nhân, sửa, không làm gì khác trước.

## Bước 2: Dữ liệu Google
Search Console qua connector Windsor.ai (`searchconsole`, property camnangxeviet.com), 28 ngày gần nhất so với 28 ngày trước:
- Trang có impressions nhưng **không có trong sitemap**, hoặc URL lạ (tham số `?`, `www`, `workers.dev`, có/không dấu `/` cuối): dấu hiệu trùng lặp/canonical sai.
- Trang trong sitemap mà **0 impressions sau ≥ 14 ngày đăng**: nghi chưa được index.
- Trang tụt clicks > 30% hoặc tụt vị trí > 5 bậc: tìm nguyên nhân kỹ thuật (đổi title, đổi canonical, lỗi build, redirect).
- Hai trang cùng lên cho một query chính: **ăn thịt từ khóa**. Ghi vào "Việc cần quyết định" (gộp/canonical/301), không tự xóa bài.
Nếu có file báo cáo index (Page indexing) hoặc PageSpeed do workflow đẩy vào `seo/du-lieu/`: đọc luôn. Không lấy được GSC thì ghi lỗi và tiếp tục với Bước 3.

## Bước 3: Rà kỹ thuật trên `dist/` (bản build thật)
Viết/dùng script Node quét mọi file `.html` trong `dist/` (lưu thành `scripts/kiem-seo.js` nếu chưa có, để lần sau chạy lại được) và kiểm:

**Crawl & index**
- Mỗi trang: status đúng (trang 404 thật ra `404.html`), không có `noindex` nhầm trên trang cần index, trang nháp/trùng có `noindex` hoặc canonical về trang gốc.
- `robots.txt` không chặn CSS/JS/ảnh/trang quan trọng; có dòng Sitemap.
- `sitemap.xml`: chỉ chứa URL canonical, trả 200, không noindex, không redirect; `lastmod` đúng ngày sửa thật; không thiếu trang nào cần index (so với danh sách route).
- `_redirects`: không chuỗi redirect (A→B→C), không vòng lặp, đích tồn tại; link nội bộ không trỏ vào URL đang bị 301.

**Canonical & trùng lặp**
- Mỗi trang đúng 1 canonical, tuyệt đối, https, không `www`, khớp URL trong sitemap.
- Title và meta description: có, không trùng giữa các trang, title ≤ 60 ký tự, description 120–160 ký tự.
- Đúng 1 thẻ H1 mỗi trang, thứ bậc H2/H3 không nhảy cóc.

**Link nội bộ**
- Không link gãy (trỏ tới trang không có trong `dist/`), không link tới anchor không tồn tại.
- Trang mồ côi (không trang nào link tới) → thêm link từ trang trụ cột/cụm chủ đề liên quan.
- Trang quan trọng (công cụ, trụ cột) cách trang chủ ≤ 3 click.
- Anchor text mô tả nội dung, không phải "xem thêm", "tại đây".

**Dữ liệu có cấu trúc (JSON-LD)**
- Parse được, đúng loại: `WebSite`/`Organization` (trang chủ), `BlogPosting` + `BreadcrumbList` (bài), `FAQPage` chỉ khi FAQ hiện trên trang, `WebApplication`/`SoftwareApplication` cho công cụ tính nếu phù hợp.
- Nội dung schema khớp nội dung hiển thị (tên, ngày, tác giả, ảnh). Không đánh dấu thứ không có trên trang.

**Ảnh & tốc độ**
- Mọi `<img>` có `alt` có nghĩa, có `width`/`height` (tránh CLS), ảnh dưới màn hình đầu có `loading="lazy"`, ảnh chính màn hình đầu KHÔNG lazy.
- Ảnh trong `public/img/` dùng WebP, không file > 200 KB (dùng `scripts/anh-webp.js` nếu cần).
- CSS/JS chặn hiển thị: kiểm kích thước, font có `font-display: swap`, preload font chính.
- `_headers`: cache dài cho tài nguyên có mã phiên bản, HTML không cache quá lâu.

**Mạng xã hội & khác**
- og:title/description/image/url đủ, ảnh og tồn tại đúng 1200×630.
- `lang="vi"`, viewport, favicon, `ads.txt` (khi đã có AdSense).

Thứ Hai thêm: bản đồ link nội bộ toàn site theo cụm chủ đề (`content/cum/`, `seo/cum-chu-de.md`), tìm cụm thiếu trang trụ cột hoặc trang con không link về trụ cột.

## Bước 4: Xếp hạng lỗi
Mỗi lỗi ghi: mô tả, bằng chứng (file/URL/dòng), số trang bị ảnh hưởng, mức độ:
- **P0**: chặn index/crawl hoặc làm hỏng build (noindex nhầm, robots chặn, canonical sai hàng loạt, sitemap hỏng, redirect vòng).
- **P1**: ảnh hưởng nhiều trang (title/description trùng, link gãy, schema lỗi, trang mồ côi, ảnh thiếu kích thước).
- **P2**: tối ưu thêm.
Sửa theo thứ tự P0 → P1 → P2, **tối đa 5 thay đổi mỗi lần chạy** để dễ kiểm soát và đo hiệu quả.

## Bước 5: Sửa code
- Sửa ở **gốc** (template trong `app/views/`, controller, `scripts/build.js`, `app/routes.js`), không vá tay từng file trong `dist/`.
- Mỗi lần sửa có hành vi mới thì **thêm hoặc sửa test** trong `tests/` (ví dụ `tests/seo.test.js`: mọi trang có 1 canonical, 1 H1, title không trùng, sitemap khớp route, không link gãy). Mục tiêu: lỗi đã sửa không quay lại.
- Sau khi sửa: `npm test && npm run build` phải qua, rồi chạy lại script Bước 3 để xác nhận lỗi đã hết và không sinh lỗi mới.

## Bước 6: Đưa lên
Tạo nhánh `seo-kt/<ngày>-<việc>`, commit (`seo-kt: <mô tả ngắn>`), mở Pull Request có: lỗi gì, bằng chứng, đã sửa thế nào, test nào chứng minh.
- **Tự merge** khi CI xanh VÀ thay đổi chỉ thuộc nhóm an toàn: sửa link gãy, thêm link nội bộ, alt/kích thước ảnh, nén ảnh, sửa JSON-LD cho khớp nội dung, rút gọn title/description trùng hoặc quá dài, thêm test.
- **Để PR chờ chủ web duyệt** (không merge) khi đụng tới: `robots.txt`, quy tắc `noindex`/canonical, `_redirects`, sitemap logic, URL/slug, `_headers`, `wrangler.jsonc`, worker, xóa trang, gộp bài, thay đổi giao diện người dùng nhìn thấy được.
Sau merge, workflow IndexNow tự báo URL đổi; không cần làm thêm.

## Bước 7: Nhật ký + báo cáo
Ghi vào đầu `seo/ky-thuat-log.md`: ngày, chế độ, lỗi tìm thấy (P0/P1/P2, số lượng), đã sửa gì (link PR), PR đang chờ duyệt, việc cần quyết định, việc cần đo lại sau 14 ngày.
Báo cáo cho chủ web **tối đa 10 dòng, tiếng Việt**: tình trạng (tốt / có lỗi P0), đã sửa, PR chờ duyệt (link), số GSC nổi bật, việc cần quyết định.

# Luật không được vi phạm

- **Không làm hỏng web**: không merge khi test hoặc build lỗi. Không sửa thẳng `main`.
- **Không đổi URL/slug, không xóa trang, không thêm `noindex` hay redirect mà không qua PR chờ duyệt.**
- Không sửa nội dung bài viết (việc của `/dang-bai`), trừ title/description/alt/link nội bộ theo luật trên.
- Không đụng khóa bí mật, biến môi trường, cấu hình Cloudflare, workflow đang chạy của lệnh khác (trừ khi lỗi P0 nằm ở đó, và khi đó chỉ mở PR chờ duyệt).
- Không dùng thủ thuật lách Google: không cloaking, không giấu chữ, không schema sai sự thật, không trang cửa ngõ, không spam link.
- Gặp lỗi công cụ (GSC, GitHub…): ghi rõ, làm tiếp phần làm được.
