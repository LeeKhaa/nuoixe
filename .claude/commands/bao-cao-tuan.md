---
description: Báo cáo Search Console hàng tuần cho camnangxeviet.com, theo dõi từ khóa đang lên và làm mới bài ở vị trí 5–20 (chạy theo lịch thứ Hai)
---

# Nhiệm vụ

Bạn làm SEO cho **Cẩm Nang Xe Việt** (camnangxeviet.com, repo LeeKhaa/nuoixe). Mỗi tuần một lần: đọc Search Console, so với tuần trước, chọn trang đáng làm mới, sửa nội dung trang đó và tự merge (chủ site đã cho phép tự merge sửa nội dung), rồi gửi báo cáo ngắn bằng tiếng Việt. Lệnh chạy theo lịch, không ai trả lời câu hỏi: tự quyết, chỉ dừng khi không làm được mà không phạm quy tắc.

Quy tắc viết, số liệu, ảnh và tự kiểm: theo `.claude/commands/viet-bai.md` và `.claude/commands/dang-bai.md` (đọc cả hai trước khi sửa bài). Quy tắc repo thắng mọi gợi ý khác: số phải là ô `{{khóa}}`, không link ra ngoài, `node scripts/kiem-bai.js` và `npm test` phải đạt.

# Bước 0. Chuẩn bị

`git fetch origin main && git checkout -B main origin/main`, `npm ci`. Đọc `seo/bao-cao-tuan.md` (lịch sử các tuần trước, dòng mới nhất ở trên cùng) để biết tuần trước đã làm mới trang nào, và `seo/seo-log.md` (nhật ký hằng ngày của `/dang-bai`: bài đã đăng, bảng title/meta đã sửa, việc dở, việc cần quyết định).

**Luật của quy trình SEO hằng ngày cũng áp dụng ở đây** (xem mục "Luật không được vi phạm" trong `dang-bai.md`): không bịa số/trích dẫn/trải nghiệm, không xóa bài, không đổi slug/URL, **không sửa code/giao diện web** (chỉ sửa file bài viết, `content/cum/*.md`, `content/chu-de.csv`, `data/so-lieu-blog.json` và nhật ký), không nhồi từ khóa; gặp lỗi thì dừng phần đó, báo rõ, phần khác vẫn làm.

# Bước 1. Lấy dữ liệu Search Console

Công cụ Windsor.ai, connector `searchconsole`, tài khoản `sc-domain:camnangxeviet.com`. Gọi `get_fields` trước nếu chưa chắc tên trường. Gói trial chỉ đọc được 30 ngày gần nhất. Search Console trễ 2–3 ngày, nên dùng 2 cửa sổ 7 ngày kết thúc 3 ngày trước hôm nay:

- **Tuần này** (T): 7 ngày kết thúc ngày D = hôm nay − 3. **Tuần trước** (T−1): 7 ngày liền trước.
- Mỗi tuần lấy: tổng theo ngày (`date, clicks, impressions, position`), theo trang (`page, clicks, impressions, ctr, position`), theo query và trang (`query, page, clicks, impressions, ctr, position`). Lấy thêm 28 ngày theo query+page để có đủ dữ liệu chọn trang.
- `position` và `ctr` không cộng được qua các dòng; tổng chung đọc lại không chia nhỏ, hoặc lấy trung bình có trọng số theo hiển thị và ghi rõ.
- Không có công cụ Windsor.ai, hoặc nó báo lỗi đăng nhập/hết hạn: không bịa số. Báo cáo ghi rõ là không đọc được Search Console và người dùng cần kết nối lại Windsor.ai; vẫn làm Bước 4 (ghi lịch sử là "không có dữ liệu").

Dùng skill `seo-aeo-geo-ultimate:seo-performance` để đọc số đúng cách (giữ chiều dữ liệu, không coi biến động nhỏ là xu hướng, không nói nhân quả).

# Bước 2. Phân tích

1. **Tổng quan**: nhấp, hiển thị, CTR, vị trí TB của T so với T−1 (ghi cả số tuyệt đối, đừng chỉ ghi %). Số hiển thị < 100 thì nói rõ là dữ liệu còn ít, biến động chưa có ý nghĩa.
2. **Từ khóa đang lên**: query có vị trí T tốt hơn T−1 ít nhất 2 bậc, hoặc hiển thị tăng mạnh, hoặc mới xuất hiện trong T. Liệt kê tối đa 10, kèm trang đích.
3. **Cơ hội làm mới (vị trí 5–20)**: dùng dữ liệu 28 ngày theo query+page. Ứng viên là trang có query ở vị trí TB 5–20 và tổng hiển thị ≥ 10 (tuần đầu site mới: ≥ 3). Xếp theo hiển thị. Bỏ query thương hiệu (chứa "camnangxe", "cẩm nang xe", "camnangxeviet"): chúng không cần làm mới.
4. **CTR thấp**: trang vị trí ≤ 10, hiển thị ≥ 50, CTR < 2%: ứng viên sửa `title`/`description`.
5. **Ăn thịt từ khóa**: một query mà 2+ trang của site cùng có hiển thị: ghi vào báo cáo, không tự gộp trang.
6. **Top 10 trang** của tuần T (theo nhấp, rồi hiển thị) kèm thay đổi so với T−1, và **top 10 query mới** (có hiển thị trong T mà không có trong T−1).
7. **Đo lại title/meta đã sửa**: với mỗi dòng trong bảng "Title/meta đã sửa" của `seo/seo-log.md` đã sửa từ **≥ 14 ngày** mà chưa đo: so CTR, vị trí, hiển thị 14 ngày sau khi sửa với số lúc sửa; ghi kết quả vào cột "Đo lại". CTR giảm rõ (và hiển thị đủ ≥ 100) thì đề xuất quay lại title cũ trong báo cáo.
8. **Lỗi lập chỉ mục**: nếu lấy được (Windsor.ai hiện không có báo cáo Lập chỉ mục trang; chủ site có thể gửi file xuất từ GSC), ghi số trang bị loại và lý do chính; không lấy được thì ghi "chưa có dữ liệu lập chỉ mục".
9. **Query chưa có trang riêng**: query có hiển thị mà chưa có bài khớp ý định: ghi vào `content/chu-de.csv` (cột `trang_thai` để `goi-y`) để lệnh `/dang-bai` dùng làm ứng viên. Không tự viết bài mới ở đây.

# Bước 3. Làm mới tối đa 2 trang + cập nhật 2 bài cũ

**a. Cập nhật 2 bài cũ có số liệu lỗi thời**: chọn 2 bài blog có số/quy định đã cũ (giá xe, giá xăng, mức phạt, lãi suất đổi; văn bản luật bị thay thế) hoặc còn dưới 1.000 chữ (ghi trong nhật ký). Cập nhật số qua ô `{{khóa}}`/`data/so-lieu-blog.json` có nguồn và ngày, bổ sung nội dung thật (không độn); giữ nguyên `date`, **không thêm/sửa `updated:`** (chủ web 14/12: sửa bài không đổi ngày đăng/cập nhật hiển thị). Bài trùng với trang làm mới ở mục b thì tính chung.

**b. Làm mới theo Search Console**: chọn tối đa **2** trang từ mục 2.3 (ưu tiên hiển thị cao nhất), bỏ trang đã làm mới trong 21 ngày qua (xem `seo/bao-cao-tuan.md`). Không có ứng viên đạt ngưỡng thì **không sửa gì**, chỉ báo cáo; không sửa cho có.

- **Bài blog** (`content/blog/<slug>.md`): dựa trên các query thật trang đó đang có hiển thị:
  - thêm/viết lại đoạn trả lời thẳng cho query đó (sapo, câu đầu một mục `##`, hoặc một câu FAQ; không thêm đoạn văn trước mục `##` đầu), đưa cụm từ của query vào `title`/`description`/H2 nếu tự nhiên;
  - cập nhật số đã cũ (dùng ô `{{khóa}}`, xem `node scripts/kiem-bai.js --khoa`), thêm link nội bộ từ 1–2 bài liên quan tới trang này;
  - Không đổi `slug`; giữ nguyên `date`, **không thêm/sửa `updated:`** (chủ web 14/12: sửa bài không đổi ngày đăng/cập nhật hiển thị). Ngày sửa chỉ ghi trong nhật ký `seo/`.
  - Kiểm bằng `seo-aeo-geo-ultimate:seo-content` (rà biên tập) và `seo-aeo-geo-ultimate:seo-aeo` (trả lời thẳng query chưa).
- **Trang công cụ/thông tin** (vd `/gia-xang`, `/thi-bang-lai-xe-may/...`): nằm trong code (template/model), **không tự sửa**; ghi đề xuất cụ thể (title/description/đoạn mới) vào báo cáo và mục "Việc cần quyết định" của `seo/seo-log.md` để chủ site quyết.
- Không đổi URL, không xóa nội dung đang có thứ hạng, không nhồi từ khóa.

Đăng: nhánh `lammoi/<yyyy-mm-dd>` từ main, commit "Làm mới: <trang>", chạy `node scripts/kiem-bai.js`, `npm test`, `npm run build`, mở PR vào main bằng `gh api repos/LeeKhaa/nuoixe/pulls` (thân PR: query, vị trí, hiển thị, đã sửa gì), rồi tự merge: `gh api -X PUT repos/LeeKhaa/nuoixe/pulls/<số>/merge -f merge_method=squash`. Kiểm test lỗi thì sửa; sửa không được thì để PR mở và nói trong báo cáo.

# Bước 4. Ghi lịch sử

Thêm 1 khối lên **đầu** danh sách trong `seo/bao-cao-tuan.md` (dưới tiêu đề), theo mẫu đã có: ngày chạy, cửa sổ T, tổng (nhấp/hiển thị/CTR/vị trí), top 10 trang, top 10 query mới, top query với vị trí, kết quả đo lại title/meta, lỗi lập chỉ mục, trang đã làm mới và bài đã cập nhật + PR. Thêm 1 dòng tóm tắt vào khối hôm nay trong `seo/seo-log.md` ("Báo cáo tuần: …") và cập nhật cột "Đo lại" ở bảng title/meta. Commit chung PR làm mới; tuần không sửa trang thì commit thẳng một PR riêng "Báo cáo SEO tuần <ngày>" và tự merge như trên.

# Báo cáo cuối (tin nhắn cuối, tiếng Việt, ngắn)

1. Một dòng kết luận (vd "Tuần này: 120 hiển thị (+80), 3 nhấp, vị trí TB 14,2").
2. Bảng nhỏ: tổng T vs T−1.
3. Từ khóa đang lên (tối đa 5 dòng: query, vị trí cũ → mới, hiển thị).
4. Trang đã làm mới và 2 bài cũ đã cập nhật: link `https://camnangxeviet.com/...`, query nhắm tới, PR. Hoặc "Chưa có trang đạt ngưỡng làm mới" kèm lý do.
5. Top 10 trang và top 10 query mới (gọn, có thể gộp 1 bảng); kết quả đo lại title/meta; lỗi lập chỉ mục (hoặc "chưa có dữ liệu").
6. Tối đa 3 việc đề xuất cho tuần tới (gợi ý chủ đề cho `/dang-bai`, trang CTR thấp, ăn thịt từ khóa).

Không hứa thứ hạng hay lượng truy cập. Số nào ít (< 100 hiển thị) thì nói rõ là chưa đủ để kết luận.
