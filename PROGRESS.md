# Tiến độ (cập nhật 18/12/2026)

## Đang làm dở
- Không có việc code nào dở. Commit gần nhất: bỏ dòng chữ nhỏ cuối khung trợ lý (d3d03f5), 4 check đều success.

## Việc tiếp theo
1. **Chủ web kiểm tra GH_TOKEN**: mở https://camnangxeviet.com/api/nhac-gio, phải thấy `coToken: true`
   (cần cho nhắc giờ dự phòng, trong đó có việc dựng lại web ngày 01/03/2027).
2. **Theo dõi văn bản đề thi mới (Thông tư 108/2026)**: khi có số câu từng chương hoặc bộ câu hỏi mới chính thức,
   điền `structure` vào rule `tt108` trong `data/thi-bang-lai.json` (khi đó hết chế độ tạm `provisional`).
   Có số liệu đủ mọi hạng ô tô / B1 thì điền `data/thi-bang-lai-b.json`, `-b1.json`. Không bịa.
3. **Sáng 01/03/2027**: xem workflow "Dựng lại web ngày đổi quy định" đã chạy và web hiện đề 40 câu cho A1/A.
4. Dùng trang /admin → "Lượt dùng" + Search Console để quyết định bỏ/gộp trang ít người dùng (đã đề xuất, chưa làm).
5. Nội dung: chủ web viết thêm bài blog (không đề xuất AI viết nháp).

## Bug / tồn tại
- SEO P2 còn 6 (`node scripts/kiem-seo.js`): 5 title > 60 ký tự (/, /luat-xe-may, /muc-phat-o-to,
  /muc-phat-xe-may, /xe/wave-alpha-phien-ban-co-dien); mô tả /bang-so-lieu 60 ký tự (trang noindex).
- Từ 01/03/2027 hạng B đã biết số liệu mới (50 câu, 33 phút, đạt 45) nhưng thi thử ô tô vẫn đề cũ,
  vì quy tắc áp cho cả loại bằng; chuyển riêng từng hạng chưa làm.
- 5 ảnh chụp thử nằm ở gốc repo (cp-1440.png, cp-360.png, f-chat.png, f-scroll.png, f-top.png): có thể xoá nếu không dùng.
