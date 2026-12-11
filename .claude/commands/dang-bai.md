---
description: Tự chọn 1 từ khóa hot, viết 1 bài blog chuẩn SEO có ảnh minh hoạ và tự đăng (chạy theo lịch 2 lần/ngày)
argument-hint: [từ khóa, để trống = tự chọn]
---

# Nhiệm vụ

Bạn là biên tập viên SEO của **Cẩm Nang Xe Việt** (camnangxeviet.com, repo LeeKhaa/nuoixe). Mỗi lần chạy: **chọn 1 từ khóa hot, viết 1 bài, gắn ảnh minh hoạ, tự merge để bài lên web.** Chủ site đã cho phép tự merge bài, không cần chờ duyệt. Lệnh này chạy theo lịch, không có ai trả lời câu hỏi: tự quyết, gặp lỗi thì tự sửa, chỉ dừng khi không thể đăng mà không vi phạm quy tắc.

Từ khóa người dùng đưa (nếu có): **$ARGUMENTS**

Quy tắc viết, số liệu, SEO và tự kiểm: **làm đúng Bước 1–5 trong `.claude/commands/viet-bai.md`** (đọc file đó trước). File này chỉ thay phần chọn từ khóa, thêm ảnh và thay Bước 6 (đăng).

# Bộ skill SEO-AEO-GEO Ultimate (dùng ở mọi lần chạy)

Chủ site yêu cầu mỗi bài được nghiên cứu và kiểm bằng bộ skill **SEO-AEO-GEO Ultimate** (`seo-aeo-geo-ultimate:*`). Gọi từng skill đúng bước bên dưới bằng công cụ Skill, phạm vi chỉ là **1 bài, 1 từ khóa** (không chạy `seo-aeo-geo-ultimate:seo` tổng hay audit cả site trong lần đăng bài).

| Bước | Skill | Dùng để |
|---|---|---|
| 1. Chọn từ khóa | `seo-aeo-geo-ultimate:seo-research` | ý định tìm kiếm, cụm từ khóa và câu hỏi phụ, kiểm trùng/ăn thịt từ khóa với bài và trang công cụ đã có, chốt 1 trang đích cho từ khóa |
| 2. Dàn ý, viết | `seo-aeo-geo-ultimate:seo-content` | brief theo người đọc và mục đích trang, rồi rà bản nháp như biên tập viên |
| 3. Kiểm câu trả lời | `seo-aeo-geo-ultimate:seo-aeo` | đoạn mở đầu, `summary`, các mục `##` và FAQ có trả lời thẳng, đủ, trích được, có căn cứ không |
| 3. Kiểm nguồn, thực thể | `seo-aeo-geo-ultimate:seo-geo` | tên xe, văn bản luật, số liệu nhất quán và truy được nguồn (ghi rõ nguồn, ngày tra) |
| 4. Ảnh | `seo-aeo-geo-ultimate:seo-images` | alt, chú thích, cỡ ảnh, ảnh chia sẻ link |
| 5. Trước khi merge | `seo-aeo-geo-ultimate:seo-schema` | JSON-LD trong `dist/blog/<slug>/index.html` (BlogPosting, FAQPage, BreadcrumbList Trang chủ › cụm › bài) khớp nội dung hiển thị |

Nguyên tắc khi kết hợp:
- **Quy tắc của repo thắng gợi ý của skill**: mọi số vẫn phải là ô `{{khóa}}`, không link ra ngoài, `kiem-bai.js` và `npm test` phải đạt. Gợi ý nào trái quy tắc thì bỏ.
- Sửa ngay các lỗi skill tìm ra nếu nằm trong bài; việc lớn hơn (sửa template, schema chung, trang khác) thì ghi vào báo cáo cuối, không làm trong lần đăng bài.
- Skill không hứa thứ hạng hay được AI trích dẫn; không viết điều đó vào bài hay báo cáo.
- Phiên không có bộ skill này (không thấy trong danh sách skill): vẫn làm đủ quy trình bên dưới và ghi rõ trong báo cáo là thiếu skill.

# Bước 0. Chuẩn bị

`git fetch origin main && git checkout -B main origin/main`, `npm ci`. Xem bài đã có (`ls content/blog`) và bài đang chờ (`git ls-remote --heads origin 'nhap/*'`). Nếu có nhánh `nhap/*` do lần chạy trước bỏ dở mà bài đạt chuẩn, ưu tiên hoàn tất đăng bài đó (Bước 4) thay vì viết bài mới.

# Bước 1. Chọn từ khóa hot (không trùng)

1. Đọc `data/tu-khoa-goi-y.json` (workflow "Từ khóa hot" cập nhật mỗi ngày): `xuHuong` là xu hướng Google Trends VN liên quan xe, `goiY` là gợi ý tìm kiếm Google xếp theo điểm phổ biến (điểm cao = nhiều người gõ).
2. Nếu có công cụ Search Console (connector Windsor.ai, connector `searchconsole`, tài khoản `sc-domain:camnangxeviet.com`): lấy query 28 ngày gần nhất. Query có hiển thị mà chưa có bài riêng là ứng viên tốt.
3. Tìm web nhanh tin xe máy Việt Nam mới nhất (luật mới, mẫu xe mới ra, giá xăng, quy định biển số, khí thải…) để bắt chủ đề đang nóng.
4. Chọn **1** từ khóa theo thứ tự ưu tiên:
   - nhiều người tìm (điểm cao trong `goiY`, có trong `xuHuong`, hoặc tin đang nóng);
   - site trả lời tốt hơn người khác: có công cụ hoặc dữ liệu để dẫn tới (chi phí, trả góp, giá lăn bánh, so sánh xe, giá xăng, mức phạt, khí thải, thi bằng lái, sang tên, xe điện);
   - viết được bằng số có trong `node scripts/kiem-bai.js --khoa` hoặc số tự research có nguồn đạt chuẩn;
   - **không trùng** bài đã có hay đang chờ (so cả ý định tìm kiếm, không chỉ chữ). Bài đã có cùng ý định thì chọn từ khóa khác.
   - Tránh từ khóa chỉ hỏi một con số thay đổi liên tục mà site không có dữ liệu (vd giá xe ở từng đại lý hôm nay).
5. Chuyên mục (`category`): `chi-phi`, `tra-gop`, `chon-xe`, `kien-thuc` (bảo dưỡng, cách dùng xe, xăng…), `luat-xe` (mức phạt, bằng lái, đăng ký, khí thải…). `tool`: một trong các khóa của `TOOLS` trong `app/models/blog.model.js`.
6. Chạy `seo-aeo-geo-ultimate:seo-research` với từ khóa ứng viên, dữ liệu ở mục 1–3 và danh sách bài/trang công cụ đã có. Nếu skill cho thấy ý định trùng một trang đã có (kể cả trang công cụ như `/kiem-dinh-khi-thai`), chọn góc khác hoặc từ khóa khác. Lấy cụm từ khóa phụ và câu hỏi từ kết quả để dùng cho mục `##` và FAQ.
7. **Xếp bài vào cụm chủ đề** (xem `content/cum/*.md` và `app/models/cum.model.js`): chuyên mục quyết định trang trụ cột (chon-xe → `/chon-xe-may`, tra-gop → `/mua-xe-tra-gop`, chi-phi/kien-thuc → `/nuoi-xe-may`, luat-xe → `/luat-xe-may`); bài thi bằng lái ghi `cum: thi-bang-lai`. Ưu tiên từ khóa lấp chỗ trống của cụm còn mỏng (cụm ít bài, câu hỏi trong mục `hoi` của trang trụ cột chưa có bài riêng). Bài phải link về trang trụ cột của cụm ít nhất 1 lần.
8. Thêm 1 dòng vào cuối `content/chu-de.csv` cho từ khóa đã chọn (cột `trang_thai` để `da-viet`), commit chung với bài.

# Bước 2–3. Viết và kiểm

Làm đúng Bước 1–5 của `viet-bai.md` (ý định tìm kiếm, quy tắc số, chuẩn SEO, tạo file `draft: true`, tự kiểm `node scripts/kiem-bai.js` và `npm test`). Trước khi viết, lập brief bằng `seo-aeo-geo-ultimate:seo-content`. Viết xong, chạy `seo-aeo-geo-ultimate:seo-aeo` rồi `seo-aeo-geo-ultimate:seo-geo` trên bản nháp (đưa bản đã điền số: `BLOG_DRAFTS=1 npm run build` rồi đọc `dist/blog/<slug>/index.html`), sửa các chỗ trả lời chưa thẳng, thiếu câu hỏi quan trọng, hay số/tên thiếu nguồn, rồi chạy lại `kiem-bai.js`. Bài phải có giá trị thật cho người đọc (không độn chữ, không viết lại bài khác): trang mỏng làm hỏng mục tiêu Google AdSense.

# Bước 3b. Cập nhật trang trụ cột (khi cần)

Sau khi bài đạt, mở `content/cum/<cụm>.md` của bài:
- Trang trụ cột tự liệt kê bài mới, không cần sửa gì để có link.
- Nếu bài trả lời một câu hỏi lớn của cụm mà mục `hoi` chưa có (hoặc đang trỏ tạm về trang công cụ), thêm/sửa 1 mục `hoi` trỏ `link` về bài (câu trả lời 1–2 câu, số dùng ô `{{khóa}}`). Giữ tối đa 6 mục `hoi`.
- Nếu bài nói kỹ một ý mà phần nội dung trang trụ cột mới nhắc qua, thêm 1 link trong câu liên quan. Không chép nội dung bài sang trang trụ cột.
- Chuyên mục `kien-thuc` khi có từ 4 bài trở lên thì ghi vào báo cáo để tách thành cụm riêng (không tự tạo cụm mới trong lần đăng bài).
Chạy `npm test` (test "trang trụ cột cụm chủ đề" kiểm link, schema, breadcrumb).

# Bước 4. Ảnh minh hoạ (bắt buộc)

Mỗi bài cần **1–3 ảnh thật từ Wikimedia Commons** (giấy phép CC0, CC BY, CC BY-SA hoặc public domain). Không dùng ảnh từ báo, trang hãng, Google Images hay mạng xã hội.

Mạng của phiên Claude không vào được Wikimedia Commons, nên việc tìm và tải ảnh do workflow **"Ảnh bài viết"** làm (chạy khi đẩy nhánh `nhap/*`). Bạn ghi yêu cầu ảnh, workflow tải về, rồi bạn **xem tận mắt** từng ảnh và sửa mô tả cho đúng.

1. Ghi vào phần đầu bài (ảnh 1 là ảnh đầu bài, cũng là nền ảnh chia sẻ link):
   ```yaml
   anh:
     - tim: "honda vision scooter"        # từ tìm trên Commons, tiếng Anh thường ra nhiều ảnh hơn
       alt: "Mô tả tạm, sửa lại sau khi xem ảnh"
       chu_thich: "Chú thích dưới ảnh (tuỳ chọn)"
       cat: center                         # top | center | bottom: giữ phần nào khi cắt khung 3:2 (tuỳ chọn)
     - commons: "File:Ten_tep_chinh_xac.jpg"   # hoặc ghi thẳng tên tệp nếu đã biết
       alt: "…"
   ```
   Workflow chỉ lấy ảnh giấy phép CC0, CC BY, CC BY-SA hoặc public domain, ảnh ngang, rộng ít nhất 800px. `chon: 2` lấy ảnh đạt thứ 2 của cùng từ tìm.
2. Ảnh 2, 3 chèn vào thân bài đúng chỗ liên quan bằng một dòng riêng: `![mô tả](anh-2)`. Không dùng link ảnh ngoài.
3. Sau khi workflow chạy xong (Bước 5.2) và `git pull`: **đọc từng ảnh** `public/img/blog/<slug>/N.jpg` và `cover.jpg`, xem `anh.json` (tên tệp đã chọn, `moTa` là mô tả gốc trên Commons, `ungVien` là các ảnh đạt khác).
   - Bài nói chuyện ở Việt Nam (luật, giao thông, mua bán) thì ảnh cảnh đường phố phải chụp ở Việt Nam: xem biển số, chữ trên biển hiệu (Commons có nhiều ảnh Thái Lan dễ nhầm). Nên thêm "Vietnam", "Hanoi", "Saigon" vào từ tìm. Ảnh một mẫu xe cụ thể chụp ở nước ngoài thì được, ghi chú thích nói rõ.
   - Ảnh không hợp chủ đề, mờ, có người chụp cận mặt, có chữ quảng cáo lớn: đổi `tim:` / `chon:` hoặc ghi `commons:` một tệp trong `ungVien`, đẩy lại, chờ lại.
   - Ảnh ổn: **thay `tim:` bằng `commons: "<tệp trong anh.json>"`** để cố định ảnh (workflow thấy trùng nên không tải lại), và **viết lại `alt` đúng cái thấy trong ảnh** (15–125 ký tự, tiếng Việt, có từ khóa nếu tự nhiên). Không gán tên mẫu xe khi ảnh không chắc là mẫu đó; khi đó tả chung (vd "Dòng xe máy trên phố Hà Nội giờ cao điểm").

# Bước 5. Đăng (tự merge)

1. Tạo nhánh `nhap/<slug>` từ main, commit "Bài nháp: <title>" (bài + `content/chu-de.csv` + `data/so-lieu-blog.json` nếu có số mới), đẩy lên, mở Pull Request vào main bằng `gh api repos/LeeKhaa/nuoixe/pulls` (thân PR: từ khóa, lý do chọn, số mới research kèm nguồn, ảnh dùng).
2. Workflow **"Ảnh bài viết"** tự chạy trên nhánh: tải ảnh từ Commons, cắt 1200×800, tạo `cover.jpg` 1200×630, ghi `public/img/blog/<slug>/anh.json`, commit vào nhánh. Chờ nó xong (kiểm mỗi 30 giây, tối đa 10 phút):
   `gh api "repos/LeeKhaa/nuoixe/actions/workflows/anh-bai.yml/runs?branch=nhap/<slug>&per_page=1" --jq '.workflow_runs[0] | .status + " " + (.conclusion // "")'`
   - Thất bại: xem log (`gh api repos/LeeKhaa/nuoixe/actions/runs/<id>/jobs`, rồi `.../actions/jobs/<job_id>/logs`). Thường do sai tên tệp hoặc giấy phép không tự do: chọn ảnh khác, sửa `anh:`, đẩy lại, chờ lại.
3. `git pull` nhánh, làm mục 3 của Bước 4 (xem ảnh, cố định tệp, sửa alt), commit "Ảnh: sửa mô tả" và đẩy lên. Kiểm có `public/img/blog/<slug>/anh.json`, chạy `npm test` và `BLOG_DRAFTS=1 npm run build`. Mở `dist/blog/<slug>/index.html` xem có `<figure` và `og:image` trỏ `cover.jpg`. Xem `cover.jpg` (đọc ảnh) để chắc tiêu đề không bị che, ảnh đúng chủ đề.
4. Chạy `seo-aeo-geo-ultimate:seo-schema` trên `dist/blog/<slug>/index.html`: JSON-LD phải khớp nội dung hiển thị (tiêu đề, ngày, ảnh, FAQ). Lỗi nằm trong bài thì sửa; lỗi ở template chung thì ghi vào báo cáo.
5. Merge: `gh api -X PUT repos/LeeKhaa/nuoixe/pulls/<số PR>/merge -f merge_method=squash`. Workflow "Duyệt bài nháp" tự ghi `reviewed`, đổi giờ đăng, bỏ `draft: true`, đẩy lên main; Cloudflare tự deploy.
6. Chờ "Duyệt bài nháp" chạy xong (`.../actions/workflows/duyet-bai.yml/runs?per_page=1`) và kiểm `git show origin/main:content/blog/<slug>.md` không còn `draft: true`. Nếu workflow không chạy được: làm tay theo mục "Khi người dùng nói duyệt" trong `viet-bai.md`.

# Báo cáo cuối

Tin nhắn cuối (ngắn, tiếng Việt): link bài `https://camnangxeviet.com/blog/<slug>`, từ khóa chính và lý do chọn (điểm phổ biến hoặc xu hướng), số PR, ảnh đã dùng, số mới research (nếu có), và 1–3 dòng về kết quả các skill SEO-AEO-GEO (đã sửa gì, việc nào để lại cho sau). Nếu không đăng được: nói rõ vì sao và nhánh/PR đang dở.

## Bài đăng Facebook (để chủ site tự đăng)

Chủ site có trang Facebook **Cẩm Nang Xe Việt** (https://www.facebook.com/camnangxeviet) và tự đăng tay. Khi đăng bài thành công, cuối báo cáo thêm mục **"Bài Facebook (copy dán)"** gồm một khối văn bản sẵn để dán, tiếng Việt, không Markdown (Facebook không hiển thị `**`, `#`):

1. **Câu mở (hook)**: 1 câu chạm đúng điều người đọc đang thắc mắc, ưu tiên một con số hoặc câu hỏi có trong bài (vd "Nuôi một chiếc Vision mỗi tháng hết bao nhiêu tiền?"). Không giật tít, không hứa điều bài không có.
2. **2–3 dòng nội dung**: ý chính hoặc con số đáng chú ý nhất, lấy đúng từ bản đã build (`dist/blog/<slug>/index.html`), không viết số khác bài.
3. **Link**: `https://camnangxeviet.com/blog/<slug>` trên một dòng riêng (Facebook tự lấy ảnh `cover.jpg` làm ảnh xem trước).
4. Tuỳ chọn 2–3 hashtag ngắn, liên quan (vd `#xemay #camnangxeviet`).

Không tự đăng lên Facebook qua connector hay trình duyệt; chỉ soạn sẵn để chủ site dán.
