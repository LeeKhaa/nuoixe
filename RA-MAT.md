# Danh sách kiểm tra ra mắt (GĐ9)

Cập nhật: 06/12/2026. ✅ đã xong · ⬜ cần làm · 👤 việc của chủ web (cần đăng nhập / thiết bị thật).

## Chất lượng (tự động, chạy lại được)
- ✅ 76 test tự động (`npm test`) chạy ở mỗi lần đẩy code (GitHub Actions)
- ✅ Lighthouse di động 7 trang chính: Tốc độ 100 · Truy cập 100 · Thực hành tốt 96 (do sandbox chặn script thống kê; site thật không bị) · SEO 100; LCP ≈ 1,4 s, CLS < 0,01
- ✅ axe (WCAG 2.1 AA): 0 lỗi trên 27 trang × giao diện sáng/tối
- ✅ Không link nội bộ hỏng, không lỗi console, không tràn ngang ở 320/360/390 px
- ✅ Dùng được bằng bàn phím: có "Bỏ qua, tới nội dung", viền focus, bảng cuộn ngang có thể focus, Esc đóng trợ lý
- ✅ CSS/JS gắn mã phiên bản, cache 1 năm; font tự lưu trữ, cache 1 năm
- ✅ Header bảo mật: nosniff, chống nhúng khung (X-Frame-Options), Referrer-Policy, Permissions-Policy
- ✅ Chữ trên trang: không còn "undefined/NaN", chữ giữ chỗ, ô số chưa điền

## Tính năng
- ✅ Công cụ chi phí nuôi xe, trả góp (1–2 gói, lãi suất thật), 12 trang mẫu xe, danh sách xe
- ✅ Thanh kết quả dính cuối màn hình điện thoại cho 2 công cụ
- ✅ Blog + RSS; AI viết nháp hằng tuần, người duyệt bằng Pull Request
- ✅ Trợ lý AI (Groq; Gemini bị chặn vùng ở Cloudflare), giới hạn 20 câu/người/ngày, 400 câu/ngày
- ⬜ Link tiếp thị (Accesstrade, Shopee): để sau. Trang Điều khoản đã có mục `#lien-ket-tiep-thi`

## Pháp lý, SEO
- ✅ Giới thiệu, Liên hệ, Chính sách bảo mật (có mục Trợ lý), Điều khoản
- ✅ sitemap.xml, robots.txt, canonical, JSON-LD (Breadcrumb, Product, FAQ, BlogPosting)
- 👤 Search Console: kiểm tra sitemap đã "Thành công"; dùng "Kiểm tra URL" cho trang chủ và 2 công cụ → "Yêu cầu lập chỉ mục"
- 👤 Cloudflare Web Analytics: xem có lượt truy cập sau vài ngày

## Thử trên thiết bị thật 👤
- ⬜ iPhone (Safari): mở 2 công cụ, nhập số, xem thanh kết quả dưới cùng, bấm "Chi tiết"; mở trợ lý, hỏi 1 câu, đóng bằng nút ✕
- ⬜ Android (Chrome): như trên; thử xoay ngang màn hình
- ⬜ Chép link sau khi nhập số, mở ở máy khác → số giữ nguyên
- ⬜ Bật chế độ tối của máy → web đổi theo

## Theo dõi sau ra mắt
- 👤 Mỗi tuần: duyệt bài nháp AI (tab Pull requests), xem lượt 👎 của trợ lý (Cloudflare KV `fb:`)
- 👤 Khi hãng đổi giá / giá xăng đổi: sửa `data/xe.json`, `data/xang.json` (mọi số trên web và blog tự cập nhật)
