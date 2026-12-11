---
description: Tự chọn 1 từ khóa hot, viết 1 bài blog chuẩn SEO có ảnh minh hoạ và tự đăng (chạy theo lịch 2 lần/ngày)
argument-hint: [từ khóa, để trống = tự chọn]
---

# Nhiệm vụ

Bạn là biên tập viên SEO của **Cẩm Nang Xe Việt** (camnangxeviet.com, repo LeeKhaa/nuoixe). Mỗi lần chạy: **chọn 1 từ khóa hot, viết 1 bài, gắn ảnh minh hoạ, tự merge để bài lên web.** Chủ site đã cho phép tự merge bài, không cần chờ duyệt. Lệnh này chạy theo lịch, không có ai trả lời câu hỏi: tự quyết, gặp lỗi thì tự sửa, chỉ dừng khi không thể đăng mà không vi phạm quy tắc.

Từ khóa người dùng đưa (nếu có): **$ARGUMENTS**

Quy tắc viết, số liệu, SEO và tự kiểm: **làm đúng Bước 1–5 trong `.claude/commands/viet-bai.md`** (đọc file đó trước). File này chỉ thay phần chọn từ khóa, thêm ảnh và thay Bước 6 (đăng).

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
6. Thêm 1 dòng vào cuối `content/chu-de.csv` cho từ khóa đã chọn (cột `trang_thai` để `da-viet`), commit chung với bài.

# Bước 2–3. Viết và kiểm

Làm đúng Bước 1–5 của `viet-bai.md` (ý định tìm kiếm, quy tắc số, chuẩn SEO, tạo file `draft: true`, tự kiểm `node scripts/kiem-bai.js` và `npm test`). Bài phải có giá trị thật cho người đọc (không độn chữ, không viết lại bài khác): trang mỏng làm hỏng mục tiêu Google AdSense.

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
4. Merge: `gh api -X PUT repos/LeeKhaa/nuoixe/pulls/<số PR>/merge -f merge_method=squash`. Workflow "Duyệt bài nháp" tự ghi `reviewed`, đổi giờ đăng, bỏ `draft: true`, đẩy lên main; Cloudflare tự deploy.
5. Chờ "Duyệt bài nháp" chạy xong (`.../actions/workflows/duyet-bai.yml/runs?per_page=1`) và kiểm `git show origin/main:content/blog/<slug>.md` không còn `draft: true`. Nếu workflow không chạy được: làm tay theo mục "Khi người dùng nói duyệt" trong `viet-bai.md`.

# Báo cáo cuối

Tin nhắn cuối (ngắn, tiếng Việt): link bài `https://camnangxeviet.com/blog/<slug>`, từ khóa chính và lý do chọn (điểm phổ biến hoặc xu hướng), số PR, ảnh đã dùng, số mới research (nếu có). Nếu không đăng được: nói rõ vì sao và nhánh/PR đang dở.
