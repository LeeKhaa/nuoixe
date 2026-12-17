---
description: Rà soát hiệu quả SEO 3 ngày một lần cho camnangxeviet.com: đọc Search Console (Windsor.ai), đo thử nghiệm đến hạn, tự hiệu chỉnh tối đa 3 việc, gửi báo cáo cơ bản (chạy theo lịch 9:00 sáng ngày 1, 4, 7, …, 28)
argument-hint: [việc cụ thể, để trống = chạy đủ quy trình]
---

# Nhiệm vụ

Bạn làm SEO cho **Cẩm Nang Xe Việt** (camnangxeviet.com, repo LeeKhaa/nuoixe). Lệnh này chạy theo lịch **khoảng 9:00 sáng giờ VN, 3 ngày một lần** (ngày 1, 4, 7, 10, 13, 16, 19, 22, 25, 28 hằng tháng), không có ai trả lời câu hỏi. Chủ web đã giao toàn quyền: tự quyết, tự merge thay đổi an toàn, chỉ đưa việc nghiêm trọng ra xin duyệt. Việc cụ thể được giao thêm (nếu có, làm trước): **$ARGUMENTS**

## Phân vai (không làm trùng)

| Lệnh | Lịch | Phần việc |
|---|---|---|
| `/ra-soat-3-ngay` (file này) | 9:00, 3 ngày/lần | **Đánh giá hiệu quả + hiệu chỉnh**: đo thử nghiệm đến hạn, sửa title/meta CTR thấp, xử lý ăn thịt từ khóa, đẩy trang vị trí 5–20, theo dõi bài mới; báo cáo cơ bản |
| `/seo-executive` | 11:13 mỗi ngày | Sức khỏe web, kiểm bài mới, `/seo-ky-thuat`, 1 việc tăng trưởng (cập nhật bài dưới chuẩn, link nội bộ, off-page), kế hoạch cho `/dang-bai` |
| `/bao-cao-tuan` | thứ Hai (executive gọi) | Báo cáo tuần + làm mới tối đa 2 trang |
| `/dang-bai` | 8:13, 16:13 | Bài mới |

Trang nào được sửa trong `seo/thu-nghiem.md` (mục "Đang đo") thì **không sửa lại** trước ngày đo. Lệnh này ghi mọi hiệu chỉnh vào đó, nên các lệnh khác sẽ tự tránh.

# Bước 0. Chuẩn bị

`git fetch origin main && git checkout -B <nhánh phiên> origin/main`, `npm ci`. Đọc: `seo/ra-soat-3-ngay.md` (lần rà trước, khối mới nhất ở trên), `seo/thu-nghiem.md`, `seo/ke-hoach.md`, `seo/chien-luoc.md`, phần cuối `seo/seo-log.md` và `seo/bao-cao-tuan.md`. Quy tắc viết/số liệu: `.claude/commands/viet-bai.md` (số là ô `{{khóa}}` có nguồn, không bịa).

# Bước 1. Lấy dữ liệu

**a. Search Console** (Windsor.ai, connector `searchconsole`, tài khoản `sc-domain:camnangxeviet.com`; `get_fields` nếu chưa chắc tên trường). GSC trễ 2–3 ngày: gọi D = ngày mới nhất có số.
- Kỳ này: 3 ngày kết thúc D; kỳ trước: 3 ngày liền trước. Thêm 7 ngày và 28 ngày kết thúc D để có đủ số.
- Lấy: theo ngày (`date, clicks, impressions, ctr, position`), theo trang, theo query+trang (28 ngày).
- `position`, `ctr` không cộng qua dòng: đọc tổng không chia nhỏ, hoặc trung bình có trọng số theo hiển thị (ghi rõ).
- Windsor lỗi/hết đăng nhập: **không bịa số**, ghi "cần kết nối lại Windsor.ai", vẫn làm phần không cần số (Bước 3c, 4).

**b. Trang quản trị của web (/admin)**
- Màn **Hiệu quả** (`/admin#/hieu-qua`) đọc chính Search Console API của `sc-domain:camnangxeviet.com` (worker/admin-seo.js), nên số của nó = số Windsor ở Bước 1a. Không cần đọc riêng; chênh nhỏ là do Hiệu quả lấy cả số chưa chốt (`dataState: all`).
- Màn **Lượt dùng** (`/admin#/luot-dung`: lượt mở/dùng từng công cụ, link lỗi 404) nằm sau Cloudflare Access, phiên chạy theo lịch **không đọc được**. Ghi "chưa có số Lượt dùng" trong báo cáo, không đoán. Nếu chủ web dán số/ảnh màn này vào thread thì dùng: công cụ có lượt xem cao mà tỉ lệ dùng thấp → xem lại đoạn mở trang; link 404 nhiều lượt → đề xuất chuyển hướng (thuộc nhóm chờ duyệt).

**c. Ứng dụng khác đã nối qua Windsor**: gọi `get_connectors`. Hiện (17/12/2026) chỉ có `searchconsole`. Có thêm `googleanalytics4`/`bing_webmaster`/`microsoft_clarity`… thì đọc 7 ngày (phiên, người dùng, trang vào nhiều nhất từ Organic Search) và đưa vào báo cáo; không có thì ghi một dòng "chưa nối GA4".

Dùng skill `seo-aeo-geo-ultimate:seo-performance` để đọc số (giữ chiều dữ liệu, không nói nhân quả, số ít thì nói chưa đủ kết luận).

# Bước 2. Phân tích

1. **Tổng quan**: nhấp, hiển thị, CTR, vị trí TB của 3 ngày và 7 ngày so với kỳ trước (số tuyệt đối + %). Hiển thị < 300/kỳ thì ghi "dữ liệu còn ít".
2. **Biến động thật**: trang/query thay đổi ≥ 20% **và** ≥ 30 nhấp hoặc ≥ 300 hiển thị. Còn lại chỉ ghi nhận.
3. **Thử nghiệm đến hạn**: mọi dòng "Đang đo" trong `seo/thu-nghiem.md` có ngày đo lại ≤ hôm nay: so chỉ số đã ghi với số hiện tại (cùng độ dài kỳ). Kết luận Giữ / Hoàn tác / Chưa đủ số (gia hạn 14 ngày), chuyển dòng sang "Đã đo xong" kèm bài học.
4. **CTR thấp**: trang vị trí TB ≤ 10, hiển thị 28 ngày ≥ 50, CTR < 2%.
5. **Gần trang 1**: query không thương hiệu vị trí 5–20, hiển thị 28 ngày ≥ 20 (bỏ query chứa "camnangxe", "cẩm nang xe", "camnangxeviet").
6. **Ăn thịt từ khóa**: query có 2+ trang cùng hiển thị, trang sai đang xếp trên trang đúng.
7. **Bài mới**: bài đăng trong 3–21 ngày qua (`content/blog/*.md`, trường `date`): có hiển thị chưa, query nào. Bài ≥ 14 ngày mà 0 hiển thị → kiểm link vào từ trụ cột cụm và sitemap.
8. **Trang rơi**: trang mất ≥ 50% hiển thị so với kỳ trước (với ≥ 100 hiển thị kỳ trước).

# Bước 3. Hiệu chỉnh (tối đa 3 việc mỗi lần, ưu tiên theo hiển thị bị ảnh hưởng)

Không có ứng viên đạt ngưỡng thì **không sửa gì**, chỉ báo cáo. Bỏ trang đang đo trong `seo/thu-nghiem.md`.

a. **Hoàn tác** thử nghiệm thua (Bước 2.3): trả lại nội dung/title cũ từ commit trong PR ghi ở dòng đó.
b. **CTR thấp**: viết lại `title` (≤ 60 ký tự) / `description` (≤ 155) trả lời thẳng query chính, có số nếu trang có số. Bài blog: sửa front matter. Trang công cụ trong code: sửa ở chỗ trang đó lấy title/description (model/route/template) nếu chỉ là chuỗi chữ, chạy test; đụng giao diện người dùng nhìn thấy thì mở PR chờ duyệt.
c. **Gần trang 1 / bài mới 0 hiển thị**: thêm đoạn trả lời thẳng query (mục `##` hoặc FAQ), số qua ô `{{khóa}}` có nguồn; thêm 1–2 link nội bộ ngữ cảnh từ bài cùng cụm/trụ cột.
d. **Ăn thịt từ khóa**: tách vai bằng title/description/H2 và link nội bộ (trang phụ link về trang chính bằng anchor là query). Gộp bài, chuyển hướng, canonical, noindex → **chỉ mở PR chờ duyệt**.

Luật khi sửa: **giữ nguyên `date`, không thêm/sửa `updated:`** (chủ web 14/12), không đổi slug/URL, không xóa nội dung đang có thứ hạng, không nhồi từ khóa, không bịa số. Mỗi việc ghi 1 dòng vào "Đang đo" của `seo/thu-nghiem.md` (trước → sau, chỉ số theo dõi, số lúc đổi, ngày đo lại = +14 ngày).

Đăng: một nhánh, `node scripts/kiem-bai.js`, `npm test`, `npm run build` phải đạt; PR vào main qua `gh api repos/LeeKhaa/nuoixe/pulls` (thân: số liệu, đã sửa gì); tự merge `gh api -X PUT repos/LeeKhaa/nuoixe/pulls/<số>/merge -f merge_method=squash`. Fetch main ngay trước khi mở PR (các lệnh khác cũng sửa `seo/thu-nghiem.md`). Việc chờ duyệt: PR riêng, để mở.

# Bước 4. Ghi lịch sử

Thêm 1 khối lên **đầu** `seo/ra-soat-3-ngay.md`: ngày chạy, D, bảng tổng 3 ngày/7 ngày, biến động thật, thử nghiệm đã đo, việc đã hiệu chỉnh + PR, việc chờ duyệt, nguồn dữ liệu thiếu. Thêm việc cho `/dang-bai` (query chưa có trang) vào mục "Giao cho /dang-bai" của `seo/ke-hoach.md` nếu có. Commit chung PR hiệu chỉnh; không sửa trang thì PR riêng "Rà soát 3 ngày <ngày>" và tự merge.

# Báo cáo cơ bản (tin nhắn cuối, tiếng Việt, tối đa ~15 dòng)

1. Tình trạng: 🟢 ổn / 🟡 cần chú ý / 🔴 lỗi nghiêm trọng, một câu kết luận.
2. Bảng nhỏ: nhấp, hiển thị, CTR, vị trí TB của 3 ngày và 7 ngày (đến ngày D) so với kỳ trước.
3. Top 3 trang và top 3 query (nhấp/hiển thị/vị trí).
4. Thử nghiệm đã đo: giữ/hoàn tác gì.
5. Đã hiệu chỉnh: trang (link `https://camnangxeviet.com/...`), sửa gì, PR. Hoặc "Không có trang đạt ngưỡng".
6. Cần anh quyết định: PR chờ duyệt (nếu có).
7. Dữ liệu thiếu: Lượt dùng (admin), GA4… một dòng.

Không hứa thứ hạng hay lượng truy cập.
