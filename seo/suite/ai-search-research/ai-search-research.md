# Nghiên cứu tìm kiếm AI — camnangxeviet.com (19/12/2026)

- Trạng thái: hoàn tất phần làm được. `research-pack.json` (1.1.0) và `query-corpus.json` đều qua bộ kiểm tra
  (`validate_ai_search_research.py`, `validate_query_corpus.py`).
- Phạm vi: vi-VN, 10 truy vấn, 5 bề mặt AI: Google AI Overview, Google AI Mode, ChatGPT search, Copilot search, Perplexity.

## Sự thật (quan sát trực tiếp lúc 10:06 UTC)

- robots.txt cho mọi bot vào mọi trang trừ /admin.
- Gửi tới /gia-xang với chuỗi User-Agent của Googlebot, OAI-SearchBot, GPTBot, PerplexityBot, bingbot, ClaudeBot:
  đều trả 200 với cùng 29616 byte. Đây là UA giả từ IP container. Cloudflare nhận bot thật theo IP nên vẫn phải xem
  Cloudflare → AI Crawl Control để chắc bot thật không bị chặn.
- 10 trang đích đều trả 200 và có câu trả lời ngay trong HTML (không cần chạy JS). Ví dụ /gia-xang có "18.040",
  bài A1 có cả "25 câu" (đề hiện tại) và "40 câu" (từ 01/03/2027).

## Chưa có (khoảng trống, không bịa)

- **Chưa có quan sát nào từ 5 máy AI.** Mạng phiên làm việc không vào được các máy đó, cũng không có tài khoản đăng nhập.
  Chưa biết web có được nhắc tên hay trích dẫn không, và đối thủ nào đang được trích.
- Không có số lượng tìm kiếm; nhu cầu chỉ dựa vào số hiển thị Search Console đã ghi trong `seo/`.
- Chưa đọc lượt vào từ chatgpt.com / perplexity.ai và nhật ký bot AI trong Cloudflare.
- Chưa lưu tài liệu chính thức của Google/OpenAI/Bing về bot AI (mạng chặn).
- "cẩm nang xe" / "camnangxe" có thể là người tìm một site khác có tên gần giống.

## Suy luận (chưa kiểm chứng)

- Câu hỏi về đề A1 có đáp án **đổi theo ngày** (25 → 40 câu ngày 01/03/2027). Đây là chỗ câu trả lời AI dễ sai
  hoặc lỗi thời; nên ưu tiên khi đo.
- "lãi suất vay mua xe máy trả góp" đang có 3 trang cùng nhắm tới (xem [question-map](question-map.md)).

## Giao tiếp
- Đo câu trả lời AI định kỳ → `ai-visibility-monitor` (cần người chạy câu hỏi trên từng máy AI và lưu ảnh/chữ trả lời).
- Đầy đủ / dễ trích của câu trả lời → `seo-aeo`; thực thể, nguồn → `seo-geo`; dùng chung bộ này.
