# Nhật ký SEO kỹ thuật — camnangxeviet.com

Lệnh `/seo-ky-thuat` (`.claude/commands/seo-ky-thuat.md`) đọc file này đầu mỗi lần chạy và ghi khối mới **ở trên cùng** phần "Nhật ký". Lịch: lệnh `/seo-executive` (11:13 giờ VN mỗi ngày) gọi chế độ NHANH mỗi ngày, SÂU vào thứ Hai.
Công cụ rà: `npm run build && node scripts/kiem-seo.js` (thêm `--chi-tiet` để xem mọi trang, `--json` cho máy đọc). Test chặn lỗi quay lại: phần "SEO kỹ thuật" cuối `tests/build.test.js` (không cho phép lỗi P0/P1).

## Đang mở

| Mức | Lỗi | Số trang | Ghi chú |
|---|---|---|---|
| P2 | Title tự viết > 60 ký tự | 5 | `/` (66), `/luat-xe-may` (65), `/muc-phat-xe-may` (63), `/muc-phat-o-to` (62), `/xe/wave-alpha-phien-ban-co-dien` (72). Ba trang thi bằng lái và /mua-xe-tra-gop đã hết quá dài (18/12). Trang chương "Văn hóa giao thông"/"Cấu tạo, sửa chữa" đã sửa 13/12. Đổi title trang chủ/trụ cột là thử nghiệm thứ hạng: ghi `seo/thu-nghiem.md` trước khi đổi. |
| P2 | Description ngoài 120–160 ký tự | 286 | Đa số trang câu hỏi thi (câu hỏi ngắn + đáp án < 120 ký tự, viết thêm chữ đệm không có ích); còn ~20 trang công cụ/chương dài 165–218 hoặc ngắn < 100. |
| P2 | Anchor "chi tiết" → `/chinh-sach-bao-mat#tro-ly` | 969 | Ở chân khung trợ lý AI (`app/views/partials/chat.html`). Đổi chữ là đổi giao diện → cần PR chờ duyệt; giá trị SEO thấp. |
| P2 | Ảnh > 200 KB | 1 | `img/blog/gui-xe-may-o-ha-noi-moi-thang-het-bao-nhieu/1-1200.webp` 224 KB (ảnh nhiều chi tiết; chất lượng 0,5 vẫn > 200 KB; chỉ màn hình lớn tải). Gốc: `scripts/anh-bai.js` chụp JPEG chất lượng cố định 80 → ảnh Commons nhiều chi tiết vượt 200 KB. |

## Đo lại

| Ngày sửa | Thay đổi | Đo lại từ | Chỉ số |
|---|---|---|---|
| 2026-12-11 | Title ≤ 60 (bỏ đuôi tên web khi quá dài; câu hỏi thi cắt ở 60), description giá lăn bánh ≤ 160 | 2027-01-08 (dời từ 25/12: GSC mới có số đến 20/12) | CTR/hiển thị nhóm `/thi-bang-lai-*/cau-*` và `/gia-lan-banh/*` (hiện gần 0, site mới) |

## Nhật ký

### 2027-01-02 — NHANH (SEO Executive, thứ Bảy)
- **Build/test**: `main` 62bc803, `npm test` 360 test, 0 lỗi (1 bỏ qua), 1.336 file HTML, sitemap 1.066 URL, 7 redirect, sâu nhất 3 click.
- **Rà toàn site**: P0 0 · P1 0 · P2 81 (ảnh xoay 360° ô tô > 200 KB, như hôm qua).
- **GSC** (Windsor): 25–31/12 lần lượt 3, 0, 2, 0, 3, 1, 0 hiển thị (31/12 có thể chưa đủ), chưa hồi. Gmail không có thư Search Console trong 7 ngày qua.
- **Lập chỉ mục** (`inspect_url`, 3 URL): trang chủ "Submitted and indexed" (đọc 30/12), canonical đúng; bài bỏ tem kiểm định "Discovered, not indexed"; bài xe máy bị triệu hồi Google chưa biết.
- **Việc tự động**: lỗi 24 giờ qua chỉ ở nhánh nháp, đã sửa trước khi đăng.
- **Chờ duyệt**: PR #170 (số tổng đài trong kiểm bài), PR #160 (câu sai ở /kiem-dinh-khi-thai), PR #152 (/bang-so-lieu).

### 2027-01-01 — NHANH (SEO Executive, thứ Sáu)
- **Build/test**: `main` dda3428, `npm test` 360 test, 0 lỗi (1 bỏ qua), 1.333 file HTML, sitemap 1.063 URL, 7 redirect, sâu nhất 3 click.
- **Rà toàn site**: P0 0 · P1 0 · P2 81 (ảnh xoay 360° ô tô > 200 KB, như hôm qua).
- **GSC** (Windsor): 24–30/12 lần lượt 2, 3, 0, 2, 0, 3, 1 hiển thị, chưa hồi. Gmail không có thư Search Console trong 12 ngày qua.
- **Lập chỉ mục** (`inspect_url`, 2 URL): bài quy định 1/1/2027 "Submitted and indexed", đọc lần cuối 25/12; bài nồng độ cồn đăng sáng nay Google chưa biết.
- **Việc tự động**: giá xăng trễ với kỳ đổi giá lúc 0h (lịch chỉ chạy 15:05) → đã chạy tay. Kỳ 0h rất hiếm nên chưa đổi lịch.
- **Chờ duyệt**: PR #160 (câu sai ở /kiem-dinh-khi-thai), PR #152 (/bang-so-lieu).

### 2026-12-31 — NHANH (SEO Executive, thứ Năm)
- **Build/test**: `main` 3996725, `npm test` 360 test, 0 lỗi (1 bỏ qua), 1.330 file HTML, sitemap 1.060 URL, 7 redirect, sâu nhất 3 click.
- **Rà toàn site**: P0 0 · P1 0 · P2 81 (ảnh xoay 360° ô tô > 200 KB, như hôm qua).
- **GSC** (Windsor): 23–29/12 lần lượt 0, 2, 3, 0, 2, 0, 3 hiển thị, chưa hồi. Gmail không có thư Search Console mới sau 17/12.
- **Lập chỉ mục** (`inspect_url`, 4 URL): trang chủ và bài kiểm định khí thải "Submitted and indexed", canonical đúng (trang chủ đọc 30/12, bài khí thải đọc lần cuối 11/12). /o-to Google chưa biết; bài xe máy vào cao tốc "Discovered, currently not indexed". Sitemap được tải 30/12, 0 lỗi.
- **Đã sửa**: 3 bài mới còn 0 link vào từ thân bài khác → thêm 3 link.
- **Chờ duyệt**: /kiem-dinh-khi-thai ghi sai "Chu kỳ kiểm định và giá dịch vụ: văn bản chưa quy định", trong khi chu kỳ đã có ở Thông tư 30/2026/TT-BXD và cơ chế giá ở Thông tư 90/2026/TT-BXD. Chữ người dùng nhìn thấy trên trang công cụ nên mở PR riêng.

### 2026-12-30 — NHANH (SEO Executive, thứ Tư)
- **Build/test**: `main` 68c7862, `npm test` 358 test, 0 lỗi (1 bỏ qua), 1.327 file HTML, sitemap 1.057 URL, 7 redirect, sâu nhất 3 click.
- **Rà toàn site**: P0 0 · P1 0 · P2 81 (ảnh xoay 360° ô tô > 200 KB, như hôm qua).
- **GSC** (Windsor): 22–28/12 lần lượt 3, 0, 2, 3, 0, 2, 0 hiển thị, chưa hồi. Gmail không có thư Search Console mới sau 17/12.
- **Lập chỉ mục** (`inspect_url`, 5 URL): trang chủ "Submitted and indexed" (đọc 28/12 giờ VN), canonical đúng. Google chưa biết: /o-to, bài phanh ABS, bảo dưỡng theo km, xe điện tụt pin. Sitemap được tải 29/12, 0 lỗi.
- **Việc tự động**: "Kiểm giá ô tô" 29/12 đỏ (Issue #148) không phải do giá: test danh sách blog đọc nhầm tệp `2.data`, đã sửa ở PR #149. Đã cho chạy lại trưa 30/12.
- **Đã sửa**: 3 bài mới còn 0 link vào từ thân bài khác → thêm 3 link. Lượt này không mở PR chờ duyệt.

### 2026-12-29 — NHANH (SEO Executive, thứ Ba)
- **Build/test**: `main` 3d6402d, `npm test` 358 test, 0 lỗi (1 bỏ qua), 1.324 file HTML, sitemap 1.054 URL, 7 redirect, sâu nhất 3 click. Workers Builds xanh; việc tự động 24 giờ qua chỉ đỏ ở nhánh nháp, đã sửa trước khi đăng.
- **Rà toàn site**: P0 0 · P1 0 · P2 81 (ảnh xoay 360° ô tô > 200 KB, như hôm qua).
- **GSC** (Windsor): 21–27/12 lần lượt 19, 3, 0, 2, 3, 0, 2 hiển thị, chưa hồi. Gmail không có thư Search Console mới sau 17/12.
- **Lập chỉ mục** (`inspect_url`, 5 URL): trang chủ "Submitted and indexed" (Google đọc 28/12 giờ VN), canonical đúng. Chưa biết: /o-to và 3 bài đăng 28–29/12 (phanh ABS, phí đường bộ, bỏ tem kiểm định). /o-to có link từ trang chủ và có trong sitemap.
- **Đã sửa**: 2 bài mới còn 0 link vào từ thân bài khác (phanh ABS, bỏ tem kiểm định) → thêm 4 link. Không có PR chờ duyệt.

### 2026-12-28 — SÂU (SEO Executive, thứ Hai)
- **Build/test**: `main` 0156575, `npm test` 357 test, 0 lỗi (1 bỏ qua), 1.320 file HTML, sitemap 1.050 URL, 7 redirect, sâu nhất 3 click. Workers Builds và bao của `main` xanh; việc tự động 24 giờ qua không lỗi (2 lần "Kiểm tra" đỏ là ở nhánh nháp bài bugi, đã sửa trước khi đăng).
- **Rà toàn site**: P0 0 · P1 0 · P2 81 (ảnh xoay 360° ô tô > 200 KB, chờ chủ web nếu muốn đổi cách tải).
- **Link nội bộ theo cụm**: mọi bài blog có khối "Bài này thuộc cẩm nang" dẫn về trụ cột. 3 bài mới chưa có link vào từ thân bài khác (camera phạt nguội, bugi, Feliz 2027) → đã thêm.
- **GSC** (Windsor): 21–26/12 lần lượt 19, 3, 0, 2, 3, 0 hiển thị. Không thấy nguyên nhân kỹ thuật (kết luận ở `seo/ra-soat-3-ngay.md` cùng ngày). Gmail không có thư Search Console mới sau 17/12.
- **Lập chỉ mục** (`inspect_url`): 3 bài blog và /o-to Google chưa biết, chi tiết ở `seo/bao-cao-tuan.md`.
- **Đã sửa**: 3 link ngữ cảnh. Không có PR chờ duyệt từ lượt này.

### 2026-12-27 — NHANH (SEO Executive, Chủ nhật)
- **Build/test**: `main` a2121f8, `npm test` 357 test, 0 lỗi (1 bỏ qua), 1.317 file HTML, sitemap 1.047 URL, 7 redirect, sâu nhất 3 click. Check GitHub của `main` đều xanh.
- **Trang đổi 24 giờ**: 3 bài mới (đăng ký xe online, xe hao xăng nhất, SH350i 2027). Rà toàn site: P0 0 · P1 0 · P2 81 (ảnh xoay 360° ô tô, như hôm qua, cần chủ web duyệt nếu muốn đổi cách tải).
- **Lập chỉ mục** (`inspect_url`, 7 URL): trang chủ (Google đọc 24/12), cach-tinh-tien-xang (26/12), /tra-gop-xe-may (27/12 giờ VN), xe-may-bao-nhieu-kg (19/12) đều "Submitted and indexed", canonical đúng. lop-xe-may-bao-lau-thay và dang-ky-xe-may-online "Discovered - currently not indexed" (đã biết, chờ đọc). /o-to và sh350i-2027 (đăng sáng nay) Google chưa biết. Sitemap Google tải 26/12, 0 lỗi.
- **GSC** (Windsor): ngày đủ số mới nhất vẫn 20/12; 21–25/12 lần lượt 19, 3, 0, 2, 3 hiển thị. Không có thư Search Console mới sau 17/12. Tìm tin không thấy Google xác nhận sự cố số liệu cho các ngày này, nên không loại trừ được tụt thật: `/ra-soat-3-ngay` 28/12 kết luận.
- **Đã sửa**: không có lỗi kỹ thuật cần sửa.

### 2026-12-26 — NHANH (SEO Executive, thứ Bảy)
- **Build/test**: `main` b96d466, `npm test` 356 test, 0 lỗi (1 bỏ qua), 1.314 file HTML, sitemap 1.044 URL (hôm qua 767, thêm khu ô tô), 7 redirect, sâu nhất 3 click. Check GitHub của `main` đều xanh.
- **Trang đổi 24 giờ**: khu ô tô (/o-to, hãng, nhóm nhu cầu, từng mẫu, so sánh, 5 công cụ), tìm xe, giá dầu, SH350i, 3 bài mới. Rà toàn site: P0 0 · P1 0 · P2 81 (ảnh ghép xoay 360° ô tô 200–400 KB; chỉ tải sau khi trang nạp xong, mỗi lần mở một ảnh, không ảnh hưởng ảnh chính). Chưa sửa: muốn nhẹ hơn thì chỉ tải khi người xem chạm vào ảnh, là đổi giao diện nên cần chủ web duyệt.
- **Lập chỉ mục** (`inspect_url`): cả 9 bài hôm qua "unknown to Google" nay "Submitted and indexed", Google đọc 25/12. Chưa biết: /o-to, lop-xe-may-bao-lau-thay, gia-xe-o-to-nao-re-nhat. Sitemap Google tải 25/12, 0 lỗi.
- **GSC** (Windsor): ngày đủ số mới nhất vẫn 20/12; 21–24/12 lần lượt 19, 3, 0, 2 hiển thị. Không có thư Search Console mới sau 17/12, chưa thấy Google công bố sự cố số liệu tháng 12.
- **Đã sửa**: bài ô tô rẻ nhất ghi giá Kia Morning cũ (349 triệu), lệch với trang /o-to/kia-morning (325 triệu, giá hãng). Thêm ô `oto.morning.*`, `oto.i10.*` lấy thẳng từ `data/o-to.json` và công thức lăn bánh của web, có test, để bài và công cụ không lệch nhau nữa.

### 2026-12-25 — NHANH (SEO Executive, thứ Sáu)
- **Build/test**: `main` 162643c, `npm test` 308/308, 1.037 file HTML, sitemap 767 URL, 6 redirect, sâu nhất 3 click. Check GitHub của `main` đều xanh.
- **Trang đổi 24 giờ**: 3 bài mới (quy định 1/1/2027, mũ bảo hiểm, Honda ICON e), 32 xe máy điện Yadea, giao diện điện thoại giai đoạn 7, đổi tên trang /xe. Rà toàn site: P0 0 · P1 0 · P2 0.
- **GSC** (Windsor): ngày đủ số mới nhất vẫn là 20/12; 21/12 có 19 hiển thị, 22/12 có 3, 23/12 bằng 0. Robots thật trên web vẫn mở, bài mới tải được. Chưa rõ Google chậm số hay tụt thật: `/ra-soat-3-ngay` 28/12 kết luận (xem `seo/ra-soat-3-ngay.md`).
- **Đã sửa**: `blog.check.js` không còn coi số hiệu công văn (Công văn 20931/BTC-CST) là số tự viết, có test.

### 2026-12-24 — NHANH (SEO Executive, thứ Năm)
- **Build/test**: `main` 75014a9, `npm test` 302/302, 1.034 file HTML, sitemap 764 URL, 6 redirect, sâu nhất 3 click.
- **Trang đổi 24 giờ**: 3 bài mới (dây curoa, thuê pin VinFast, cửa chui), footer, mốc quy định. Rà toàn site: P0 0 · P1 0 · P2 0.
- **GSC** (Windsor): số vẫn dừng ở 20/12, ba ngày liền không thêm (21/12 mới 19 hiển thị). Chưa kết luận được về bản React; URL lạ chỉ là bản `http://` cũ.
- **Đã sửa**: `blog.check.js` không còn coi số hiệu biển báo (W.218, P.117…) là số tự viết, có test. Thêm link ngữ cảnh tới 3 bài mới còn 0 link vào (ghi `seo/thu-nghiem.md`).

### 2026-12-23 — NHANH (SEO Executive, thứ Tư)
- **Build/test**: `main` f621d7f, `npm test` 288/288, 1.031 file HTML, sitemap 761 URL, 6 redirect, sâu nhất 3 click.
- **Trang đổi 24 giờ**: 3 bài mới (ắc quy, bán chạy 2026, gửi xe tàu hỏa), logo + favicon mới, luồng Tìm xe ↔ So sánh, /admin sang React, mốc quy định. Rà toàn site: P0 0 · P1 0 · P2 0.
- **GSC** (Windsor, đủ số đến 20/12): URL lạ chỉ còn 3 bản `http://` của trang câu hỏi (dữ liệu cũ). Chưa có số 21–23/12 nên chưa kết luận thêm về bản React.
- **Đã sửa**: không có lỗi kỹ thuật. Thêm link ngữ cảnh tới 6 bài còn 0 link vào (ghi `seo/thu-nghiem.md`).

### 2026-12-22 — NHANH (SEO Executive, thứ Ba)
- **Build/test**: `main` fa26f04, `npm test` 282/282, build 758 trang + 404, 1.028 file HTML, sitemap 758 URL, 6 redirect, sâu nhất 3 click.
- **Trang đổi 24 giờ**: 3 bài mới (trẻ em ngồi trước, bằng B 2027, sửa đổi NĐ 168), /gioi-thieu + JSON-LD thương hiệu, title /gia-xang, bài khối lượng xe, câu 376, giá xe, mốc quy định. Rà toàn site: P0 0 · P1 0 · P2 0.
- **GSC** (Windsor, số đến 20/12): vị trí TB ngày 20/12 về 16,8 (19/12 là 25,5), hiển thị tăng lên 515: chưa thấy dấu hiệu bản React làm tụt hạng; tiếp tục xem số 21–23/12. URL lạ: chỉ bản `http://` cũ 1–2 hiển thị/trang.
- **Đã sửa**: không có lỗi kỹ thuật. Thêm link ngữ cảnh tới 6 bài chưa có link vào (ghi `seo/thu-nghiem.md`).

### 2026-12-21 — SÂU (SEO Executive, thứ Hai)
- **Build/test**: `main` 4ccb4f9, `npm test` 281/281, `npm run build` (bản cũ + React) 755 trang + 404, 1.025 file HTML, sitemap 755 URL, 6 redirect, sâu nhất 3 click, 1.023 trang đi tới được từ trang chủ (2 còn lại là 404 và trang dự phòng SPA).
- **Rà toàn site** (`kiem-seo.js` trên dist/ sau gộp React): P0 0 · P1 0 · P2 0.
- **Kiến trúc cụm**: 37 bài blog, bài nào cũng có link trụ cột cụm (`/chon-xe-may`, `/mua-xe-tra-gop`, `/nuoi-xe-may`, `/luat-xe-may`, `/thi-bang-lai-xe-may`) trong thân bài. Cụm Sửa chữa/bảo dưỡng chưa có trụ cột riêng (bài vào /nuoi-xe-may qua chuyên mục kien-thuc); khi đủ ~5 bài thì cân nhắc trụ cột mới (giao diện → PR chờ duyệt).
- **GSC** (Windsor, số đến 19/12): URL lạ chỉ còn bản `http://` 1 hiển thị/trang (dữ liệu cũ) và `/thi-thu?hang=A1` (canonical đúng). Vị trí TB ngày 19/12 25,5 (từ ~14) cùng ngày chuyển React: kiểm lại khi có số 20–23/12; nếu vị trí còn cao và hiển thị tụt thì so HTML trang chủ/bài cũ trước–sau React (title, canonical, JSON-LD).
- **Đã sửa**: không có lỗi kỹ thuật cần sửa.

### 2026-12-20 — NHANH (SEO Executive, Chủ nhật)
- **Build/test**: `main` 7a9b1bb, `npm test` 281/281, build 752 trang + 404, 1.022 file HTML, sitemap 752 URL, sâu nhất 3 click.
- **Trang đổi 24 giờ**: toàn bộ web chuyển sang bản React (19/12 tối, mọi trang dựng lại), trang 404 React, 3 bài mới, mốc quy định, bản thử tra phạt nguội đã gỡ. Rà toàn site trên `dist/` sau gộp React: P0 0 · P1 0 · P2 0. 4 check GitHub (Workers Builds, test, trinh-duyet, bao) của 7a9b1bb đều success.
- **GSC** (Windsor, số đến 18/12, trước ngày chuyển React): chưa đo được ảnh hưởng của bản React; xem lại số 20–23/12 khi Windsor có (vị trí TB, hiển thị theo ngày).

### 2026-12-19 — NHANH (SEO Executive, thứ Bảy)
- **Build/test**: `main` 4156b38, `npm test` 263/263, build 1.019 file HTML, sitemap 749 URL.
- **Trang đổi 24 giờ**: bài `xe-may-bao-nhieu-kg` (18/12 chiều), `xe-so-hay-xe-ga-tiet-kiem-xang-hon` (19/12 sáng), ảnh/alt nhiều bài cũ, CSS link trang thi, mốc quy định. Rà: P0 0 · P1 0 · P2 1.
- **Đã sửa (PR này)**: mô tả `/blog/trang/2` 107 ký tự (ngoài 120–160, xuất hiện khi blog sang trang 2) → ghi rõ dải bài "bài 31 trong 31 bài…" (`blog.controller.js`). P2 còn 0.
- **GSC** (Windsor, số đến 17/12): URL lạ chỉ còn bản `http://` 1 hiển thị/trang (dữ liệu cũ, canonical đúng). Không trang tụt. 263 trang có hiển thị trong 7 ngày.

### 2026-12-18 — NHANH (SEO Executive, thứ Sáu)
- **Build/test**: `main` dffb577, `npm test` 258/258, build 745 trang + 404, 1.015 file HTML, sâu nhất 3 click.
- **Trang đổi 24 giờ**: 3 bài mới `phat-nguoi-xe-may` (17/12 trưa), `thi-bang-lai-a1-hay-a` (17/12 chiều), `dau-gia-bien-so-xe-may` (18/12 sáng); giao diện GĐ5 (khung 1200px, trang thi/công cụ); title/mô tả 4 bài blog (PR #77). Rà: P0 0 · P1 0 · P2 1.334 (anchor "chi tiết" 1.036, mô tả 293, title > 60 còn 5: `/`, `/luat-xe-may`, `/muc-phat-xe-may`, `/muc-phat-o-to` (62, mới), `/xe/wave-alpha-phien-ban-co-dien`). Ba bài mới: `kiem-bai` đạt, 0 ô số chưa điền. Bài `thi-bang-lai-a1-hay-a` thiếu link về trụ cột /thi-bang-lai-xe-may → đã thêm.
- **GSC** (Windsor, có số đến 16/12): không URL lạ mới.

### 2026-12-17 — NHANH (SEO Executive, thứ Năm)
- **Build/test**: `main` 2e85326, `npm test` 258/258, build 739 trang + 404, 997 file HTML, sâu nhất 3 click.
- **Trang đổi 24 giờ**: bài mới `/blog/mua-xe-may-bao-nhieu-ngay-co-bien-so` (16/12 chiều) và `/blog/thi-bang-lai-a1-bao-lau-co-bang` (17/12 sáng); trang chủ đổi khối bài lớn (2e85326); test /bang-so-lieu nới giới hạn (PR #66). Rà: P0 0 · P1 0 · P2 1.298 (anchor "chi tiết" 995, mô tả 294, title 9; chỉ tăng theo số trang). Hai bài mới: 0 ô số chưa điền, có FAQ, link trụ cột/công cụ đúng.
- **GSC** (Windsor, vẫn số đến 15/12): không URL lạ mới. Xem nhật ký điều hành trong `seo/ke-hoach.md`.

### 2026-12-16 — NHANH (SEO Executive, thứ Tư)
- **Build/test**: `main` f5bc328, `npm test` 258/258, build 737 trang + 404, 995 file HTML, sâu nhất 3 click.
- **Trang đổi 24 giờ**: bài mới `/blog/lai-suat-mua-xe-may-tra-gop` (15/12 chiều, ~1.950 chữ) và `/blog/thi-bang-lai-a1-bao-nhieu-cau` (16/12 sáng, ~2.000 chữ); bỏ khung nguồn số liệu ở bài blog (f5bc328); bỏ breadcrumb hiển thị, giữ BreadcrumbList (84aca7d). Rà: P0 0 · P1 0 · P2 1.296 (anchor "chi tiết" 993, mô tả 294, title 9; chỉ tăng theo số trang). Hai bài mới: 0 ô số chưa điền, BlogPosting + FAQ, link trụ cột/công cụ đúng.
- **GSC** (Windsor, có số đến 14/12): xem nhật ký điều hành trong `seo/ke-hoach.md`.
- **Link vào công cụ**: /muc-phat-xe-may 6 → 7, /thi-bang-lai-xe-may/thi-thu 6 → 7 (2 link ngữ cảnh từ bài blog, xem `seo/thu-nghiem.md`).

### 2026-12-15 — NHANH (SEO Executive, thứ Ba)
- **Build/test**: `main` e363c78, `npm test` 254/254, build 735 trang + 404, 993 file HTML.
- **Trang đổi 24 giờ**: bài mới `/blog/thi-bang-lai-a1-bao-nhieu-tien` (14/12 chiều) và `/blog/dung-tich-binh-xang-xe-may` (15/12 sáng); cập nhật giá xe, mốc quy định, từ khóa hot (workflow). Rà: P0 0 · P1 0 · P2 1.294 (anchor "chi tiết" 991, mô tả 294, title 9; chỉ tăng theo số trang). Hai bài mới: 0 ô số chưa điền, BlogPosting + FAQ + Breadcrumb, link trụ cột đúng.
- Gỡ dòng "trang chương thi không link ngược bài blog" khỏi bảng Đang mở: khối "Bài viết về <chương>" (PR #51) đã merge 14/12.
- **GSC** (Windsor, vẫn chỉ có số đến 12/12, không có ngày mới): không URL lạ mới.
- **Link vào công cụ** (đếm link ngữ cảnh trong `<main>`, bỏ menu): ít nhất `/xe-dien-hay-xe-xang` 3, `/phi-sang-ten-xe` 4 → thêm 3 link ngữ cảnh từ bài blog (xem `seo/thu-nghiem.md`), nay 5/5.

### 2026-12-14 — Mail Search Console về Lập chỉ mục trang (đọc Gmail + màn hình GSC)
- **Nguồn**: 9 mail sc-noreply (10–14/12) + báo cáo Lập chỉ mục trang trên GSC (cập nhật 11/12): **698 đã lập chỉ mục**, 634 chưa.
- **Chưa lập chỉ mục, từng lý do**:
  - Đã phát hiện – chưa lập chỉ mục **313** (vd. `/gia-lan-banh/*`): Google biết URL, chưa tới lượt crawl. Site mới, không lỗi; link nội bộ đủ (giá lăn bánh ≥ 4 link, xe ≥ 5).
  - Trang có lệnh chuyển hướng **162**: bản `http://`, `www.` và `/so-sanh-xe?a=…&b=…`. Đúng thiết kế (HTTPS, www → gốc).
  - Trang thay thế có thẻ chính tắc thích hợp **156**: câu thi ô tô trùng bộ xe máy, bản `http://`, URL có tham số (`/tra-gop-xe-may?…`, `/gia-lan-banh?xe=…`). Đúng thiết kế.
  - Đã thu thập – chưa lập chỉ mục **2** (từ 33 hôm 12/12): `/blog/meo-hoc-bien-bao-giao-thong-thi-a1` (bài đăng 12/12, ~2.100 chữ, chỉ mới) và `/rss.xml`.
  - Trùng lặp, chưa chọn chính tắc **1**: `http://camnangxeviet.com/rss.xml`.
- **Đã sửa (PR này)**: `/rss.xml` thêm `X-Robots-Tag: noindex` (feed không cần index; hết 2 dòng lỗi lặp lại).
- **Chủ web**: đừng bấm "Xác thực bản sửa lỗi" cho 2 lý do đúng thiết kế (chuyển hướng, trang thay thế) — sẽ luôn "không thành công" và Google gửi mail lại.

### 2026-12-14 — SÂU (SEO Executive, thứ Hai)
- **Build/test**: `main` 4af0015, `npm test` 247/247, build 733 trang + 404, 991 file HTML.
- **Rà toàn site** (`kiem-seo.js`): P0 0 · P1 0 · P2 1.292 (anchor "chi tiết" 989, mô tả ngoài 120–160 294, title tự viết > 60 9). Canonical, sitemap 733 URL, robots, 6 redirect, link nội bộ + anchor, H1, JSON-LD, ảnh: đạt. Mọi trang đi tới được từ trang chủ, sâu nhất 3 click, 0 mồ côi.
- **Kiến trúc link**: công cụ/trụ cột đều có link từ menu toàn site (989 trang). Bài blog mới nhận ~18 link từ khối "bài mới"; bài cũ chỉ còn link ngữ cảnh: ít nhất `vi-sao-winner-r-an-xang-cao-hon-winner-x` (2), `cach-tinh-tien-xang-di-lam`, `lai-phang-va-lai-giam-dan`, `tra-gop-0-phan-tram-co-that-khong`, `mua-xe-may-cu-co-nen-sang-ten-khong` (3). Trang chương thi chưa có khối bài liên quan → PR chờ duyệt.
- **GSC** (Windsor, số đến 12/12): URL lạ chỉ có bản `http://` (thi-thu, xe/blade, xe/sirius-fi) và `?hang=A1`, đều canonical đúng, dữ liệu cũ. Không trang tụt. Ăn thịt nhẹ ở vị trí > 80 (xem báo cáo tuần), chưa cần quyết.
- **Không làm**: title trang trụ cột (chờ đủ số GSC, sau 26/12); mô tả trang câu thi (giá trị thấp).

### 2026-12-13 — NHANH (SEO Executive, Chủ nhật)
- **Build/test**: `npm test` 245/245, build 730 trang đạt.
- **Trang đổi 24 giờ**: trang chọn hạng /thi-bang-lai + đề mô tô B1 và ô tô C1…DE (commit e814040…bbd0567), bài `gan-dien-thoai-len-xe-may-co-bi-phat-khong`. Rà: P0 0, P1 0.
- **Đã sửa (PR này)**: title trang chương thi > 60 ký tự (4 trang: `/thi-bang-lai-{xe-may,o-to,mo-to-b1}/van-hoa-giao-thong`, `/thi-bang-lai-mo-to-b1/cau-tao-sua-chua`, 61–63 ký tự) → bỏ đuôi "có đáp án" khi quá 60 (`gplx.controller.js` hàm `chapter`). Title-dai 12 → 8.
- **GSC** (Windsor, số đến 11/12): ngày 9/12 73 hiển thị, 10/12 213, 11/12 285; 7 ngày 5–11/12: 7 nhấp, 580 hiển thị, vị trí TB ~15. Phần lớn hiển thị là query ẩn danh. URL có tham số trên GSC (`/thi-thu?hang=A1`, bản `http://`) đều có canonical đúng → không sửa.
- **Không làm**: title các trang trụ cột thi (cùng một hàm cho xe máy/ô tô/B1, trang xe máy đang có hiển thị) → để thử nghiệm sau 26/12.

### 2026-12-12 — Báo cáo "Đã thu thập dữ liệu – hiện chưa được lập chỉ mục" (33 URL, GSC chốt 07/12)
- **Dữ liệu**: file xuất GSC chủ web gửi (Coverage Drilldown). Cả 33 URL crawl ngày **09/12**, tức 1 ngày sau khi site lên và **trước** các PR nâng chất lượng 11/12 (giải thích câu thi, bài viết lại). Gồm cả trang chủ và mọi trang trụ cột/công cụ.
- **Phân loại**: 1 trang chủ · 12 trang công cụ/trụ cột (/chi-phi-nuoi-xe, /tra-gop-xe-may, /gia-xang, /gia-lan-banh, /so-sanh-xe, /xe, /muc-phat-xe-may, /kiem-dinh-khi-thai, /xe-dien-hay-xe-xang, /thi-bang-lai-xe-may, /thi-bang-lai-o-to, /chinh-sach-bao-mat) · 8 câu thi xe máy · 2 câu thi ô tô (cau-20, cau-34: canonical về bản xe máy, đúng thiết kế) · 2 trang ôn tập (/thi-bang-lai-xe-may/luyen-sa-hinh, /thi-bang-lai-o-to/on-tap) · 4 trang xe · 1 giá lăn bánh (/freego) · 2 bài blog · /chi-phi-nuoi-xe?xe=vision (canonical về /chi-phi-nuoi-xe, đúng) · /rss.xml (feed, không cần index).
- **Kết luận**: không có lỗi kỹ thuật (0 noindex, canonical đúng, có trong sitemap, 0 trang mồ côi). Khi cả trang chủ cũng "chưa index" ở lần crawl đầu thì nguyên nhân chính là **tên miền mới 1 ngày, chưa có tín hiệu tin cậy/liên kết ngoài**, không phải từng trang hỏng. Google sẽ crawl lại; cần thời gian + link ngoài + yêu cầu lập chỉ mục thủ công cho vài trang chính.
- **Đã sửa (PR này)**: (1) /thi-bang-lai-*/on-tap và /luyen-sa-hinh (4 URL) chỉ có khung, câu hỏi do JS lấy theo tiến độ trên máy, trùng ý định với trang chương Sa hình → `noindex, follow`, bỏ khỏi sitemap (cờ route `noindex`, layout biến `toolOnly`). (2) /gia-xang mỏng nhất trong nhóm trụ cột (244 chữ) mà đang có hiển thị → thêm 2 bảng dựng sẵn từ giá kỳ này: "đổ 20k/30k/50k/100k được bao nhiêu lít, Vision/Wave đi bao xa" và "đổ đầy bình từng xe hết bao nhiêu" (30 xe, link tới /xe/*; trang xe trước đó ít link vào: winner-x 4, wave-rsx 6).
- **Không làm**: không noindex trang câu thi (đã có giải thích riêng từ 11/12, chờ crawl lại); không đụng /rss.xml, ?xe= (đã canonical).
- **Đo lại**: 26/12 xin chủ web xuất lại báo cáo Lập chỉ mục trang; mong số "Đã thu thập – chưa index" giảm, trang chủ + trụ cột được index.

### 2026-12-12 — NHANH
- **Build/test**: `main` 18732ad qua (216 test), build 721 trang + 404, 973 file HTML.
- **Trang đổi 24 giờ qua**: bài mới `/blog/bao-hiem-xe-may-bat-buoc` (link trụ cột Luật xe máy, BlogPosting + FAQ + Breadcrumb, ô số đã thay hết, dòng "Nguồn ảnh" cuối bài); bỏ dòng ghi công dưới ảnh (PR #35); `/blog/cach-tinh-tien-xang-di-lam` cập nhật (PR của SEO Executive hôm nay).
- **GSC**: Windsor vẫn chỉ có số đến 09/12 (7 ngày 82 hiển thị / 2 nhấp), không có dữ liệu mới để so; không thấy URL lạ mới.
- **Rà dist/**: P0 0 · P1 0 · P2 1.267 (không đổi so với 11/12: anchor "chi tiết" 971, mô tả ngoài 120–160 286, title tự viết > 60 9, ảnh > 200 KB 1). Không sửa thêm: các P2 còn lại hoặc là thử nghiệm title (chờ đủ số GSC), hoặc đổi giao diện (cần PR chờ duyệt, giá trị thấp).
- **Chờ chủ web**: không còn. Chủ web xác nhận 12/12 đã bật Always Use HTTPS (từ 10–11/12); URL http còn trên GSC chỉ là dữ liệu cũ, không theo dõi nữa.

### 2026-12-11 — SÂU (lần đầu)
- **Build/test**: `main` 05ac6a5 qua (182 test), build 719 trang + 404, 971 file HTML (252 trang không vào sitemap là trang câu hỏi ô tô dùng chung với bộ xe máy, canonical về trang xe máy — đúng thiết kế).
- **GSC** (30 ngày, gói trial chỉ 30 ngày nên chưa so được 28 vs 28): 9 hiển thị, 0 nhấp; `/gia-xang` 6 hiển thị vị trí 8,7; `/thi-bang-lai-xe-may/bien-bao` 3 hiển thị vị trí 8. Không có URL lạ (www, workers.dev, `?`, `/` cuối). Chưa trang nào đủ 14 ngày để kết luận "0 hiển thị = chưa index" (bài cũ nhất đăng 06/12). Không có ăn thịt từ khóa. Không có file Page indexing/PageSpeed trong `seo/du-lieu/`.
- **Rà dist/** (script mới `scripts/kiem-seo.js`): **P0: 0 · P1: 0**. Canonical (1/trang, tuyệt đối, không www, khớp sitemap), sitemap (719 URL, không noindex/redirect/404), robots, 6 redirect (không chuỗi/vòng, đích tồn tại), link nội bộ + anchor (0 gãy), H1 (đúng 1), JSON-LD (parse được, trang chủ có WebSite/Organization, bài có BlogPosting + BreadcrumbList, FAQ khớp nội dung hiện), ảnh (đủ alt/width/height, ảnh đầu bài fetchpriority=high không lazy), og:image tồn tại; mọi trang đi tới được từ trang chủ, sâu nhất 3 click, 0 trang mồ côi. P2 trước sửa: 1.953.
- **Đã sửa** (PR ghi bên dưới): (1) thêm `scripts/kiem-seo.js` + 3 test chặn lỗi quay lại; (2) `TITLE_MAX` 65 → 60 (`app/controllers/shared.js`): quá 60 thì bỏ đuôi " – Cẩm Nang Xe Việt"; (3) title câu hỏi thi cắt ở 60 (`gplx.controller.js`); (4) title/description giá lăn bánh tự rút gọn cho vừa 60/160 (`congcu.controller.js`, 31 trang mô tả 199 ký tự); (5) nén lại 8 ảnh blog > 200 KB. P2 sau sửa: 1.265 (title dài 659 → 9, mô tả 316 → 286, ảnh nặng 9 → 1).
- **Việc cần quyết định**: (a) GSC 28 ngày (theo luồng SEO Executive) có hiển thị cho `http://camnangxeviet.com/thi-bang-lai-xe-may/thi-thu` (http, không https). Trang có canonical https nên Google sẽ gộp về https, nhưng nên để Cloudflare chuyển 301 http → https: chủ web bật **SSL/TLS → Edge Certificates → Always Use HTTPS** (cấu hình Cloudflare, Claude không đụng). Chưa kiểm được trực tiếp vì mạng phiên cloud chặn tên miền. (b) Không có việc P0/P1 khác. Đề xuất (chờ SEO Executive xếp lịch): `scripts/anh-bai.js` hạ chất lượng JPEG tự động khi ảnh > 200 KB (thuộc quy trình ảnh của `/dang-bai`).
