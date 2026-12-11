# Cụm chủ đề và trang trụ cột (12/2026)

Mỗi cụm có một trang trụ cột (pillar). Bài blog và trang công cụ cùng chủ đề link về trang trụ cột, trang trụ cột link xuống tất cả.

| Cụm | Trang trụ cột | Công cụ thuộc cụm | Bài blog vào cụm |
|---|---|---|---|
| Chọn xe máy | /chon-xe-may | /xe (và /xe/*), /so-sanh-xe, /tim-xe | category `chon-xe` |
| Mua xe trả góp | /mua-xe-tra-gop | /tra-gop-xe-may, /gia-lan-banh (và /gia-lan-banh/*) | category `tra-gop` |
| Nuôi xe máy | /nuoi-xe-may | /chi-phi-nuoi-xe, /gia-xang, /xe-dien-hay-xe-xang | category `chi-phi`, `kien-thuc` |
| Luật xe máy | /luat-xe-may | /muc-phat-xe-may, /phi-sang-ten-xe, /kiem-dinh-khi-thai | category `luat-xe` |
| Thi bằng lái | /thi-bang-lai-xe-may (trang có sẵn) | thi thử, chương, câu hỏi, lệ phí | bài có `cum: thi-bang-lai` |

## Liên kết
- Bài blog: breadcrumb `Trang chủ › <cụm> › bài` (hiển thị + BreadcrumbList), nhãn chuyên mục trên thẻ bài trỏ về trang trụ cột, khối "Bài này thuộc cẩm nang" cuối bài.
- Công cụ: breadcrumb tự thêm cấp cụm (`meta()` trong app/controllers/shared.js), cuối trang link về trang trụ cột.
- Trang trụ cột: Trả lời nhanh (FAQPage), công cụ, nội dung hướng dẫn có bảng số liệu sống, mọi bài của cụm (CollectionPage + ItemList), cụm khác.
- Toàn site: trang chủ "Cẩm nang theo chủ đề", cột "Cẩm nang" ở chân trang, tab trên /blog.
- Trang /blog/chuyen-muc/* cũ chuyển 301 về trang trụ cột (public/_redirects).

## Sửa nội dung
`content/cum/<slug>.md`: số dùng ô `{{khóa}}` (xem `node scripts/kiem-bai.js --khoa`, thêm các ô `top.*`, `phat.*`, `khithai.*`, `lephi.*`, `nam` trong app/controllers/cum.controller.js); bảng sống chèn bằng dòng `[[chon-xe]]`, `[[ngan-sach]]`, `[[tien-xang]]`, `[[tra-truoc]]`, `[[phat]]`, `[[khi-thai]]`.

## Việc sau
- Khi `kien-thuc` có ≥ 4 bài: tách cụm "Kiến thức xe máy" riêng.
- Theo dõi Search Console sau 2–4 tuần: hiển thị của 4 URL trụ cột và query đầu ngành ("chọn xe máy", "mua xe máy trả góp", "luật xe máy 2026", "chi phí nuôi xe máy").
