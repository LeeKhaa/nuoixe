# Kiểm kê URL — camnangxeviet.com

- Trạng thái: hoàn tất cho bản dựng cục bộ (chưa đối chiếu web thật).
- Ngày: 19/12/2026. Nguồn: `npm run build` tại commit `b28845c` → `dist/sitemap.xml` + 1022 tệp HTML trong `dist/`.
- Chủ: `/seo-ky-thuat` (kỹ thuật), chủ web (nội dung).

## Sự thật (đếm từ dist/)

| Nhóm | Trong sitemap.xml | Ngoài sitemap | Lý do ngoài sitemap |
|---|---:|---:|---|
| /thi-bang-lai-o-to | 361 | 250 + 13 | 250 câu trùng bộ 250 → canonical về trang xe máy; 13 trang noindex |
| /thi-bang-lai-xe-may | 260 | 3 | noindex (trang thi thử, ôn câu sai…) |
| /blog | 35 | 0 | 33 bài + trang danh sách/chuyên mục |
| /xe | 32 | 0 | |
| /gia-lan-banh | 31 | 0 | |
| /thi-bang-lai-mo-to-b1 | 11 | 2 | noindex |
| Trang trụ cột (4) | 4 | 0 | nguồn `content/cum/*.md` |
| Công cụ, tra cứu, trang lẻ | 17 | 0 | |
| /admin, /bang-so-lieu, /404 | 0 | 3 | noindex, không công khai |
| **Tổng** | **751** | **271** | |

robots.txt: `Allow: /`, `Disallow: /admin`, 1 dòng `Sitemap:`. Không có `/llms.txt`, `/sitemap.md`, bản `.md` nào.

## Suy luận

- Tập "đủ điều kiện" cho bản Markdown công khai = đúng 751 URL trong sitemap.xml (canonical, indexable). 271 URL còn lại
  giữ ngoài: canonical nơi khác, noindex hoặc riêng tư (/admin).
- Chỉ blog (33 tệp) và 4 trang trụ cột có nguồn Markdown sẵn; ~714 trang còn lại sinh từ data/*.json + view Mustache
  (công cụ có JS tính toán, trang câu hỏi, trang xe). Bản Markdown cho chúng phải sinh từ model/dữ liệu, không chép HTML.

## Giới hạn

- Chưa kiểm web thật (container không vào được camnangxeviet.com). Chưa có danh sách "đã lập chỉ mục" từ Search Console.
