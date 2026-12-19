# Kế hoạch hồ sơ Markdown công khai (/llms.txt, /sitemap.md, bản .md) — CHỜ CHỦ WEB QUYẾT

- Trạng thái: nháp, chờ quyết định. Ngày 19/12/2026. Chủ thực hiện: `/seo-ky-thuat`; chủ quyết: chủ web.

## Bộ SEO yêu cầu gì

Với web công khai, bộ đòi: `/llms.txt`, `/sitemap.md`, bản đồ chủ đề, và bản `.md` cho **mỗi** trang canonical đủ điều kiện
(751 URL), kèm chú thích `#` trong robots.txt và chú thích XML trong sitemap.xml trỏ tới các tệp đó. Đây là yêu cầu của bộ
công cụ, không phải yêu cầu của Google: không có bằng chứng nó làm tăng thứ hạng hay được AI trích dẫn.

## Cách làm nếu chủ web đồng ý (phù hợp stack hiện tại)

1. Thêm bước trong `scripts/build.js`: sinh `.md` từ cùng dữ liệu controller (không chuyển HTML → MD), ghi `dist/<đường>.md`.
   - Blog + trụ cột: Markdown nguồn đã điền `{{khóa}}`.
   - Câu hỏi thi: đề, đáp án, giải thích, nguồn bộ đề. Trang xe / lăn bánh: bảng số liệu + nguồn + ngày tra.
   - Công cụ: mô tả, công thức chữ, số liệu mặc định + nguồn; ghi rõ "tính trực tiếp trên trang HTML".
2. `/llms.txt` + `/sitemap.md` + 6 bản đồ chủ đề (công cụ, tra cứu, thi xe máy, thi ô tô/B1, xe, blog).
3. `public/_headers`: `*.md` → `text/markdown; charset=utf-8`, `X-Robots-Tag: noindex` + `Link: rel=canonical` về trang HTML
   (tránh trùng nội dung với 751 trang HTML).
4. robots.txt / sitemap.xml: chỉ thêm dòng chú thích, giữ nguyên luật.
5. Test node:test: mỗi URL trong sitemap.xml có `.md`; không `.md` nào cho URL noindex/canonical khác/admin.
6. Kiểm bằng `manage_markdown_site.py validate`, rồi push main (deploy), kiểm thật sau khi Workers Builds xong.

## Rủi ro

- Thêm ~760 tệp vào dist/; build lâu thêm vài trăm ms. Nội dung trùng HTML → bắt buộc noindex + canonical cho `.md`.
- Mỗi lần đổi dữ liệu (giá xăng hằng ngày) `.md` đổi theo vì cùng build: không cần người cập nhật tay.

## Phương án nhỏ hơn

Chỉ `/llms.txt` + `/sitemap.md` + `.md` cho blog và 4 trụ cột (~40 tệp). Bộ SEO sẽ ghi là "phạm vi một phần", không nhận là đủ.
