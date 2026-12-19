# Hiện trạng hệ SEO có sẵn và cách bộ SEO nối vào

- Trạng thái: hoàn tất. Ngày 19/12/2026. Chủ: `/seo-executive`.

## Đã có trong repo (không làm lại)

| Việc | Ở đâu |
|---|---|
| Chiến lược, KPI, cụm chủ đề | `seo/chien-luoc.md`, `seo/cum-chu-de.md`, `seo/ke-hoach.md` |
| Đo Search Console (Windsor.ai) | skill `bao-cao-tuan`, `ra-soat-3-ngay`; `seo/bao-cao-tuan.md`, `seo/thu-nghiem.md` |
| Kiểm kỹ thuật tự động | `scripts/kiem-seo.js` (title, mô tả 120–160, canonical, P0/P1/P2), skill `seo-ky-thuat`, `seo/ky-thuat-log.md` |
| Viết bài + từ khóa | skill `dang-bai`, `viet-bai`, `scripts/tu-khoa-hot.js` |
| Schema | Organization (có logo), WebSite, BreadcrumbList, FAQPage, ItemList, CollectionPage, WebPage cho trang thi |
| Sitemap / robots / RSS / IndexNow | `app/controllers/seo.controller.js`, `scripts/build.js`, workflow IndexNow |
| Favicon | `public/favicon.svg` |

## Phân vai khi dùng `/seo` (bộ SEO/AEO/GEO)

- `/seo` là cửa vào chung, đọc các tệp trên làm bằng chứng gốc; không ghi đè `seo/*.md` của skill nhà.
- Mọi ghi chép của bộ vào `seo/suite/` (`index.md` liệt kê từng bước). Repo công khai → không ghi số liệu riêng tư mới
  ngoài mức `seo/` đang ghi; không ghi token, URL admin chi tiết.
- Đo AI (nhắc tên/trích dẫn trong câu trả lời AI) chưa có nguồn quan sát → để trống, không bịa.
