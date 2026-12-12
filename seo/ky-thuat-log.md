# Nhật ký SEO kỹ thuật — camnangxeviet.com

Lệnh `/seo-ky-thuat` (`.claude/commands/seo-ky-thuat.md`) đọc file này đầu mỗi lần chạy và ghi khối mới **ở trên cùng** phần "Nhật ký". Lịch: lệnh `/seo-executive` (11:13 giờ VN mỗi ngày) gọi chế độ NHANH mỗi ngày, SÂU vào thứ Hai.
Công cụ rà: `npm run build && node scripts/kiem-seo.js` (thêm `--chi-tiet` để xem mọi trang, `--json` cho máy đọc). Test chặn lỗi quay lại: phần "SEO kỹ thuật" cuối `tests/build.test.js` (không cho phép lỗi P0/P1).

## Đang mở

| Mức | Lỗi | Số trang | Ghi chú |
|---|---|---|---|
| P1 | URL http:// nhận hiển thị trên GSC | 1 | `http://camnangxeviet.com/thi-bang-lai-xe-may/thi-thu`. Chờ chủ web bật Always Use HTTPS ở Cloudflare; sau đó kiểm GSC không còn URL http. |
| P2 | Title tự viết > 60 ký tự | 9 | `/` (66), `/luat-xe-may` (65), `/thi-bang-lai-xe-may` (64), `/thi-bang-lai-o-to` (63), `/muc-phat-xe-may` (63), `/thi-bang-lai-o-to/on-tap`, `/thi-bang-lai-*/van-hoa-giao-thong`, `/xe/wave-alpha-phien-ban-co-dien` (72), 1 bài blog (61, do đuôi tên web — sửa ở `/dang-bai`). Đổi title trang chủ/trụ cột là thử nghiệm thứ hạng: ghi `seo/thu-nghiem.md` trước khi đổi. |
| P2 | Description ngoài 120–160 ký tự | 286 | Đa số trang câu hỏi thi (câu hỏi ngắn + đáp án < 120 ký tự, viết thêm chữ đệm không có ích); còn ~20 trang công cụ/chương dài 165–218 hoặc ngắn < 100. |
| P2 | Anchor "chi tiết" → `/chinh-sach-bao-mat#tro-ly` | 969 | Ở chân khung trợ lý AI (`app/views/partials/chat.html`). Đổi chữ là đổi giao diện → cần PR chờ duyệt; giá trị SEO thấp. |
| P2 | Ảnh > 200 KB | 1 | `img/blog/gui-xe-may-o-ha-noi-moi-thang-het-bao-nhieu/1-1200.webp` 224 KB (ảnh nhiều chi tiết; chất lượng 0,5 vẫn > 200 KB; chỉ màn hình lớn tải). Gốc: `scripts/anh-bai.js` chụp JPEG chất lượng cố định 80 → ảnh Commons nhiều chi tiết vượt 200 KB. |

## Đo lại

| Ngày sửa | Thay đổi | Đo lại từ | Chỉ số |
|---|---|---|---|
| 2026-12-11 | Title ≤ 60 (bỏ đuôi tên web khi quá dài; câu hỏi thi cắt ở 60), description giá lăn bánh ≤ 160 | 2026-12-25 | CTR/hiển thị nhóm `/thi-bang-lai-*/cau-*` và `/gia-lan-banh/*` (hiện gần 0, site mới) |

## Nhật ký

### 2026-12-12 — NHANH
- **Build/test**: `main` 18732ad qua (216 test), build 721 trang + 404, 973 file HTML.
- **Trang đổi 24 giờ qua**: bài mới `/blog/bao-hiem-xe-may-bat-buoc` (link trụ cột Luật xe máy, BlogPosting + FAQ + Breadcrumb, ô số đã thay hết, dòng "Nguồn ảnh" cuối bài); bỏ dòng ghi công dưới ảnh (PR #35); `/blog/cach-tinh-tien-xang-di-lam` cập nhật (PR của SEO Executive hôm nay).
- **GSC**: Windsor vẫn chỉ có số đến 09/12 (7 ngày 82 hiển thị / 2 nhấp), không có dữ liệu mới để so; không thấy URL lạ mới.
- **Rà dist/**: P0 0 · P1 0 · P2 1.267 (không đổi so với 11/12: anchor "chi tiết" 971, mô tả ngoài 120–160 286, title tự viết > 60 9, ảnh > 200 KB 1). Không sửa thêm: các P2 còn lại hoặc là thử nghiệm title (chờ đủ số GSC), hoặc đổi giao diện (cần PR chờ duyệt, giá trị thấp).
- **Chờ chủ web**: Always Use HTTPS (Cloudflare) chưa xác nhận.

### 2026-12-11 — SÂU (lần đầu)
- **Build/test**: `main` 05ac6a5 qua (182 test), build 719 trang + 404, 971 file HTML (252 trang không vào sitemap là trang câu hỏi ô tô dùng chung với bộ xe máy, canonical về trang xe máy — đúng thiết kế).
- **GSC** (30 ngày, gói trial chỉ 30 ngày nên chưa so được 28 vs 28): 9 hiển thị, 0 nhấp; `/gia-xang` 6 hiển thị vị trí 8,7; `/thi-bang-lai-xe-may/bien-bao` 3 hiển thị vị trí 8. Không có URL lạ (www, workers.dev, `?`, `/` cuối). Chưa trang nào đủ 14 ngày để kết luận "0 hiển thị = chưa index" (bài cũ nhất đăng 06/12). Không có ăn thịt từ khóa. Không có file Page indexing/PageSpeed trong `seo/du-lieu/`.
- **Rà dist/** (script mới `scripts/kiem-seo.js`): **P0: 0 · P1: 0**. Canonical (1/trang, tuyệt đối, không www, khớp sitemap), sitemap (719 URL, không noindex/redirect/404), robots, 6 redirect (không chuỗi/vòng, đích tồn tại), link nội bộ + anchor (0 gãy), H1 (đúng 1), JSON-LD (parse được, trang chủ có WebSite/Organization, bài có BlogPosting + BreadcrumbList, FAQ khớp nội dung hiện), ảnh (đủ alt/width/height, ảnh đầu bài fetchpriority=high không lazy), og:image tồn tại; mọi trang đi tới được từ trang chủ, sâu nhất 3 click, 0 trang mồ côi. P2 trước sửa: 1.953.
- **Đã sửa** (PR ghi bên dưới): (1) thêm `scripts/kiem-seo.js` + 3 test chặn lỗi quay lại; (2) `TITLE_MAX` 65 → 60 (`app/controllers/shared.js`): quá 60 thì bỏ đuôi " – Cẩm Nang Xe Việt"; (3) title câu hỏi thi cắt ở 60 (`gplx.controller.js`); (4) title/description giá lăn bánh tự rút gọn cho vừa 60/160 (`congcu.controller.js`, 31 trang mô tả 199 ký tự); (5) nén lại 8 ảnh blog > 200 KB. P2 sau sửa: 1.265 (title dài 659 → 9, mô tả 316 → 286, ảnh nặng 9 → 1).
- **Việc cần quyết định**: (a) GSC 28 ngày (theo luồng SEO Executive) có hiển thị cho `http://camnangxeviet.com/thi-bang-lai-xe-may/thi-thu` (http, không https). Trang có canonical https nên Google sẽ gộp về https, nhưng nên để Cloudflare chuyển 301 http → https: chủ web bật **SSL/TLS → Edge Certificates → Always Use HTTPS** (cấu hình Cloudflare, Claude không đụng). Chưa kiểm được trực tiếp vì mạng phiên cloud chặn tên miền. (b) Không có việc P0/P1 khác. Đề xuất (chờ SEO Executive xếp lịch): `scripts/anh-bai.js` hạ chất lượng JPEG tự động khi ảnh > 200 KB (thuộc quy trình ảnh của `/dang-bai`).
