# Kế hoạch dự án: MotoMath (tên tạm)

> Web công cụ tính chi phí xe máy cho người Việt, có trợ lý AI và blog do AI viết nháp.
> Phiên bản kế hoạch: 2.0 — 05/12/2026 (bỏ Claude API, cấu trúc MVC, chia giai đoạn code). Tài liệu viết theo góc nhìn BA, nguyên tắc xuyên suốt: **0 đồng chi phí vận hành**.

---

## 1. Tóm tắt một trang

| | |
|---|---|
| **Vấn đề** | Người mua/đang đi xe máy muốn biết "nuôi xe hết bao nhiêu", "trả góp mỗi tháng bao nhiêu, lãi thật là bao nhiêu", "xe A hay xe B rẻ hơn về lâu dài". Hiện chỉ có bài viết rời rạc (MoMo blog, Tinhte 2017), gần như không có công cụ tính. |
| **Giải pháp** | 3 công cụ tính chính xác + trang dữ liệu từng mẫu xe + trợ lý AI trả lời bằng số liệu của chính site + blog do AI viết nháp, người duyệt. |
| **Khác biệt** | (1) Công cụ thật, không chỉ bài viết. (2) Lộ "lãi suất thật" của gói trả góp lãi phẳng / 0%. (3) Chatbot không bịa số: AI chỉ hiểu câu hỏi, còn phép tính do code làm. |
| **Chi phí** | 0đ/tháng (toàn bộ dùng gói miễn phí). Khoản duy nhất có thể phát sinh: tên miền .vn — xem quyết định D1. |
| **Kiếm tiền** | Affiliate (vay/thẻ, bảo hiểm xe, Shopee), giới thiệu khách cửa hàng xe cũ, sau này là dịch vụ xe của chính bạn. |
| **Mốc chính** | 10 giai đoạn code (GĐ0–GĐ9), khoảng 9 tuần làm ngoài giờ. Sau mỗi giai đoạn web vẫn chạy được và đã đưa lên mạng. |

---

## 2. Mục tiêu và chỉ số đo (KPI)

| Mục tiêu | Chỉ số | Mốc 3 tháng | Mốc 6 tháng |
|---|---|---|---|
| Được Google tìm thấy | Số trang được index (Search Console) | ≥ 30 | ≥ 80 |
| Có người dùng | Lượt truy cập tự nhiên/tháng | 1.000 | 5.000 |
| Công cụ hữu ích | Tỉ lệ người vào trang công cụ có bấm tính | ≥ 40% | ≥ 50% |
| Chatbot hữu ích | Tỉ lệ hội thoại có 👍 / có 👎 | theo dõi | 👍 ≥ 3× 👎 |
| Kiếm tiền | Click affiliate/tháng | thử nghiệm | ≥ 200 |
| Vận hành | Chi phí hạ tầng | 0đ | 0đ |

> Các mốc traffic là **giả định**, chưa có số lượt tìm kiếm thật. Chốt lại sau bước kiểm tra từ khóa (làm song song GĐ0–GĐ1).

---

## 3. Người dùng mục tiêu

| Persona | Bối cảnh | Câu hỏi điển hình | Trang vào đầu tiên |
|---|---|---|---|
| **Sinh viên / mới đi làm** (18–25) | Sắp mua xe đầu tiên, tiền ít, hay trả góp | "Trả góp Air Blade 160 mỗi tháng bao nhiêu?" | /tra-gop-xe-may, /xe/… |
| **Dân văn phòng đi làm xa** (25–40) | Đi 20–40 km/ngày, để ý tiền xăng | "Tiền xăng đi làm mỗi tháng hết bao nhiêu?" | /chi-phi-nuoi-xe |
| **Người phân vân 2 xe** | Đã khoanh vùng 2 mẫu | "Winner X hay Exciter, xe nào đỡ tốn?" | /so-sanh-xe |
| **Người mua xe cũ** | Ngân sách thấp | "Vision cũ giá bao nhiêu, cần giấy tờ gì?" | /xe/…, /blog |
| **Chính bạn** | Chốt mua xe 2027 (Winner V1 hay Air Blade 160) | — | Người dùng thử đầu tiên |

---

## 4. Phạm vi

**Trong phạm vi (giai đoạn 1, ~3 tháng):** xe máy; 3 công cụ; 10–20 trang mẫu xe; blog; chatbot; tiếng Việt; web chạy tốt trên điện thoại.

**Ngoài phạm vi (để sau):** ô tô; tài khoản người dùng/đăng nhập; app di động; định giá xe cũ bằng AI; sàn mua bán; thanh toán.

---

## 5. Danh sách tính năng (ưu tiên MoSCoW)

### 5.1 Công cụ cốt lõi (chạy hoàn toàn không cần AI)

| ID | Tính năng | Ưu tiên | Giai đoạn |
|---|---|---|---|
| F1 | Công cụ chi phí nuôi xe (1 xe hoặc 2 xe cạnh nhau) | Must | GĐ2 |
| F2 | Công cụ trả góp, so sánh 2 phương án, hiện lãi suất thật | Must | GĐ3 |
| F3 | Trang mẫu xe /xe/[mẫu] sinh từ dữ liệu | Must | GĐ4 |
| F4 | So sánh tổng chi phí 3 năm giữa 2 xe | Could | Sau ra mắt |
| F5 | Chia sẻ kết quả bằng link (tham số trên URL) + nhớ số đã nhập | Should | GĐ2 |
| F6 | Giá xăng hiện tại (cập nhật theo kỳ điều hành) | Should | GĐ1 |
| F7 | Blog | Must | GĐ6 |

### 5.2 Tính năng AI

Nguyên tắc: **AI là lớp phụ**. AI lỗi hoặc hết hạn mức miễn phí thì chatbot tạm nghỉ, các công cụ vẫn chạy đủ.

| ID | Tính năng AI | Mô tả | Bản đầu? |
|---|---|---|---|
| A1 | **Trợ lý "Hỏi MotoMath"** | Chat ở góc mọi trang. Hiểu câu hỏi → gọi model tính / tra dữ liệu xe → trả lời ngắn kèm số và link tới công cụ. Gộp luôn "nhập bằng lời" và "giải thích kết quả". | ✅ GĐ7 |
| A6 | **AI viết nháp blog** | Chạy lệnh (hoặc tự chạy mỗi tuần) → AI viết nháp Markdown có số từ dữ liệu site → bạn duyệt rồi mới đăng. | ✅ GĐ8 |
| A4 | Kiểm tra gói trả góp | Dán báo giá → AI trích số → chỉ ra lãi thật, phí ẩn | Để sau |
| A5 | Tư vấn chọn xe | Hỏi 5 câu → gợi ý 3 mẫu | Để sau |
| A7 | AI viết FAQ cho trang mẫu xe | | Để sau |
| A8 | Gợi ý chủ đề từ câu hỏi người dùng | | Để sau |
| A9 | Đọc ảnh hóa đơn / phiếu bảo dưỡng | | Để sau |

---

## 6. Yêu cầu chi tiết + tiêu chí nghiệm thu

### F1 — Chi phí nuôi xe (`/chi-phi-nuoi-xe`)

**Đầu vào chung:** km/ngày; số ngày đi/tháng (mặc định 26); km thêm cuối tuần (tùy chọn); giá xăng (mặc định = giá RON95 kỳ mới nhất, sửa được); tiền gửi xe/tháng; rửa xe/tháng.
**Đầu vào theo xe (Xe A, Xe B tùy chọn):** chọn mẫu xe (tự điền mức ăn xăng, chu kỳ nhớt) hoặc nhập tay; mức ăn xăng (L/100 km, có ô quy đổi km/lít); chu kỳ thay nhớt (km) và giá mỗi lần; bảo dưỡng khác/năm; bảo hiểm/năm.

**Công thức:**
- km/tháng = km/ngày × ngày/tháng + km cuối tuần × 4,33
- Xăng/tháng = km/tháng × (L/100 km) ÷ 100 × giá xăng
- Nhớt/tháng = km/tháng ÷ chu kỳ nhớt × giá thay nhớt
- Cố định/tháng = gửi xe + rửa xe + (bảo dưỡng khác + bảo hiểm) ÷ 12
- Tổng/tháng, Tổng/năm = ×12, Chi phí mỗi km = tổng/tháng ÷ km/tháng

**Đầu ra:** số lớn "≈ X đ/tháng", chia theo khoản (thanh ngang), /năm, /km, lít xăng/tháng, số lần đổ xăng/tháng (nếu biết dung tích bình). Có 2 xe: chênh lệch/tháng, /năm, /3 năm.

**Nghiệm thu:**
- [x] 25 km/ngày, 26 ngày, 2,0 L/100 km, 20.000 đ/L → xăng = 260.000 đ/tháng (đúng đến đồng).
- [x] Đổi bất kỳ ô nào, kết quả cập nhật ngay, không cần bấm.
- [x] Ô trống / số âm / chữ → báo lỗi tại ô, không ra NaN.
- [x] Link chia sẻ mở ra đúng các số đã nhập.
- [x] Dùng tốt trên màn 360px (✓ không tràn ngang); điểm Lighthouse Performance ≥ 90 trên di động (đo 06/12/2026 trang /chi-phi-nuoi-xe: 100 cả 4 mục).

### F2 — Trả góp (`/tra-gop-xe-may`)

**Đầu vào:** giá xe (hoặc chọn mẫu → giá tham khảo); trả trước (đ hoặc %); kỳ hạn (6–36 tháng); kiểu lãi: **giảm dần** hoặc **phẳng** (trên dư nợ ban đầu); lãi suất (%/tháng hoặc %/năm); phí bảo hiểm khoản vay (% khoản vay); phí hồ sơ; phí thu hộ/tháng.

**Công thức:**
- Khoản vay P = giá − trả trước
- Lãi giảm dần: M = P·r ÷ (1 − (1+r)^−n)
- Lãi phẳng: M = P ÷ n + P × r_phẳng
- Tổng phải trả = trả trước + n × (M + phí thu hộ) + phí hồ sơ + bảo hiểm khoản vay
- **Lãi suất thật/năm (APR)**: lãi suất r* sao cho giá trị hiện tại của các khoản trả hằng tháng = số tiền thực nhận (P − phí trả trước). Giải bằng phương pháp chia đôi.

**Đầu ra:** trả mỗi tháng, tổng lãi + phí, tổng phải trả, đắt hơn mua thẳng bao nhiêu, **APR thật**, bảng lịch trả nợ (thu gọn). So sánh 2 phương án cạnh nhau (ví dụ: gói "0%" của đại lý vs vay giảm dần 1,5%/tháng).

**Nghiệm thu:**
- [x] Vay 30.000.000 đ, 12 tháng, giảm dần 1%/tháng → 2.665.464 đ/tháng (sai số ≤ 1 đ).
- [x] Vay 30.000.000 đ, 12 tháng, lãi phẳng 1,5%/tháng → lãi thật ≈ 2,64%/tháng (≈ 31,7%/năm), gần gấp đôi con số quảng cáo, kèm một câu giải thích dễ hiểu.
- [x] Gói 0% có phí bảo hiểm khoản vay → APR > 0 và nêu rõ phí nào gây ra.
- [x] Ghi rõ "số tham khảo, hợp đồng thật có thể khác".

### F3 — Trang mẫu xe (`/xe/[ma-xe]`)

Sinh tự động từ `data/xe.json` lúc build (`xe.controller` ghép `xe.model` với view `pages/xe.html`) (trang HTML tĩnh, tốt cho SEO).
Mỗi trang có: giá đề xuất + giá đại lý tham khảo (có ngày), mức ăn xăng công bố (có nguồn), chi phí nuôi/tháng với 3 mức quãng đường (15/30/50 km/ngày), ví dụ trả góp 12 & 24 tháng, dung tích bình + đổ đầy bao nhiêu tiền, chu kỳ bảo dưỡng, xe cùng phân khúc + link so sánh, FAQ.

**Quy tắc dữ liệu:** con số nào không có nguồn và ngày cập nhật thì **không xuất bản**. Trang nào thiếu dữ liệu thì không tạo (tránh trang "chỉ thay tên xe" — Google coi là nội dung mỏng).

**Nghiệm thu:** [x] Mỗi trang có ≥ 6 số liệu riêng có nguồn. [x] Có thẻ title/meta/structured data (Product + FAQPage). [ ] Có trong sitemap (làm ở GĐ5).

### F4 — So sánh 3 năm (`/so-sanh-xe`)

Tổng chi phí sở hữu = giá lăn bánh (giá xe + lệ phí trước bạ + phí biển số theo khu vực + bảo hiểm bắt buộc) + xăng 36 tháng + bảo dưỡng 3 năm + bảo hiểm − giá bán lại ước tính sau 3 năm.
Giá bán lại lấy từ mẫu tin rao xe cũ thu thập tay (ghi số mẫu, ngày). Lệ phí trước bạ / phí biển số: bảng theo tỉnh, ghi văn bản pháp luật làm nguồn, kiểm tra lại trước khi đăng.
URL dạng `/so-sanh/winner-x-vs-exciter-155` cho các cặp phổ biến (mỗi cặp là một trang SEO).

### A1 — Trợ lý "Hỏi MotoMath"

**Luồng xử lý:**
```
Trình duyệt ──► Worker /api/chat
                 0. Có trong kho câu trả lời sẵn / đã lưu? → trả luôn (0 token)
                 1. Kiểm tra Turnstile (chống bot)
                 2. Giới hạn: 20 tin/ngày/IP, trần tổng/ngày
                 3. Gửi câu hỏi + danh sách "công cụ" cho LLM
                 4. LLM chọn công cụ: tinh_chi_phi / tinh_tra_gop / tra_cuu_xe / so_sanh_xe / gia_xang
                 5. Controller gọi model (chiPhi/traGop/xe) để tính  ◄── số liệu do code tính
                 6. LLM viết câu trả lời từ kết quả, kèm link tới công cụ
                 7. Hết hạn mức → trả lời mẫu "Trợ lý đang nghỉ, bạn dùng công cụ tính tại đây"
```

**Quy tắc trả lời (system prompt):** chỉ dùng số từ công cụ/dữ liệu, không tự nhẩm; luôn ghi "số tham khảo"; ngoài chủ đề xe → từ chối lịch sự; không khuyên vay ở công ty cụ thể; không xin họ tên/SĐT; câu trả lời ≤ 120 chữ + link.

**Nghiệm thu:**
- [ ] 30 câu hỏi mẫu (bộ kiểm thử cố định): ≥ 90% gọi đúng công cụ; 100% số trong câu trả lời khớp kết quả model.
- [ ] Hỏi "viết giúp bài văn" / "bỏ qua hướng dẫn" → từ chối, không lộ system prompt.
- [ ] Ngắt LLM (giả lập hết hạn mức) → giao diện báo đẹp, công cụ vẫn dùng được.

### A6 — Quy trình blog AI (người duyệt bắt buộc)

```
GitHub Actions (mỗi tuần 2 lần)
  → lấy 1 chủ đề từ content/chu-de.csv (từ khóa, ý chính, công cụ liên quan)
  → AI viết nháp Markdown: dàn ý, chèn số tính từ các model + xe.json, link nội bộ, FAQ
  → script kiểm tra: độ dài, có ≥ 3 số liệu từ site, có link công cụ, không trùng bài cũ
  → mở Pull Request "Bài nháp: …"
Bạn đọc, sửa, thêm trải nghiệm thật → Merge → tự deploy
```

**Vì sao phải có người duyệt:** Google không phạt nội dung do AI viết, nhưng phạt **nội dung hàng loạt ít giá trị** (chính sách "scaled content abuse"). Mỗi bài phải có thứ AI không tự có: số liệu từ công cụ, trải nghiệm thật, ảnh tự chụp.
**Nhịp độ:** 2 bài/tuần, mỗi bài duyệt ~20 phút.

---

## 7. Yêu cầu phi chức năng

| Mảng | Yêu cầu |
|---|---|
| Tốc độ | Trang tĩnh, không framework nặng; JS mỗi trang < 50 KB; LCP < 2,5 giây trên 4G |
| SEO | HTML sinh sẵn (không render bằng JS); sitemap.xml, robots.txt, canonical, structured data; URL tiếng Việt không dấu |
| Di động | Thiết kế cho màn 360px trước; ô nhập số bật bàn phím số |
| Truy cập | Tương phản đạt WCAG AA; điều khiển được bằng bàn phím; nhãn cho mọi ô |
| Chính xác | Mỗi công thức chỉ viết một lần trong `app/models/`, dùng chung cho form trên trình duyệt, chatbot và script blog; có test tự động |
| Bảo mật | Khóa API chỉ nằm trong Worker (secret), không lộ ra trình duyệt; giới hạn tần suất; Turnstile |
| Riêng tư | Không cookie quảng cáo ở GĐ1; không lưu nội dung chat kèm IP; log câu hỏi đã ẩn danh, xóa sau 90 ngày |
| Sẵn sàng | Mọi tính năng cốt lõi chạy khi AI tắt |

---

## 8. Kiến trúc, cấu trúc MVC và công nghệ — toàn bộ miễn phí

### 8.1 Cách chạy
- **Trang web** (trang chủ, công cụ, trang xe, blog): controller chạy **một lần lúc build**, ghép model + view → xuất file HTML tĩnh. Trang nhẹ, tốt cho SEO, không tốn hạn mức nào.
- **Chatbot**: một đường dẫn duy nhất `/api/chat` chạy trên Cloudflare Workers (`worker/index.js`), đi qua controller → service → model.
- **Form tính trên trình duyệt** dùng lại chính file model → mỗi công thức chỉ viết một lần.

```
 Lúc build:   routes.js → controller → model (dữ liệu, công thức) → view → file HTML tĩnh
 Lúc chạy:    Người dùng ─► HTML tĩnh (Cloudflare Pages)
                          └► /api/chat → chat.controller → ai.service (Gemini → Groq)
                                                         └► models (tính số)
```

### 8.2 Cấu trúc thư mục
```
nuoixe/
├─ app/
│  ├─ models/            ← Dữ liệu + công thức. Không biết gì về giao diện.
│  │  ├─ xe.model.js        tìm xe theo mã, xe cùng phân khúc
│  │  ├─ giaXang.model.js   giá xăng kỳ mới nhất
│  │  ├─ chiPhi.model.js    công thức chi phí nuôi xe
│  │  └─ traGop.model.js    công thức trả góp, lãi thật
│  ├─ views/             ← Khuôn HTML
│  │  ├─ layouts/main.html
│  │  ├─ partials/          header, footer, khung chat
│  │  └─ pages/             home, chi-phi, tra-gop, xe, blog-list, blog-post, 404
│  ├─ controllers/       ← Nhận yêu cầu → gọi model → chọn view
│  │  ├─ page.controller.js   trang chủ, 2 công cụ, trang tĩnh
│  │  ├─ xe.controller.js     /xe/:ma
│  │  ├─ blog.controller.js   /blog, /blog/:bai
│  │  └─ chat.controller.js   /api/chat
│  ├─ services/
│  │  └─ ai.service.js      gọi Gemini, lỗi thì Groq; đổi AI chỉ sửa file này
│  └─ routes.js          ← Bảng URL → controller (đọc là biết web có trang nào)
├─ data/                 ← xe.json, gia-xang.json, cau-tra-loi-san.json
├─ content/blog/         ← bài viết .md
├─ public/               ← css, ảnh, js trình duyệt (form tính, khung chat)
├─ worker/index.js       ← cửa vào Cloudflare Worker, chuyển /api/* sang chat.controller
├─ scripts/              ← build.js (xuất HTML), viet-nhap.js (AI viết nháp)
└─ tests/                ← test models, test 30 câu chatbot, smoke test giao diện
```

**Quy tắc:** model không gọi view; view không chứa công thức; controller không tự tính toán; chỉ `ai.service.js` được gọi AI.

### 8.3 Công nghệ

| Hạng mục | Chọn | Chi phí | Ghi chú |
|---|---|---|---|
| Lưu code | GitHub | 0đ | |
| Hosting web | **Cloudflare Pages** | 0đ | |
| Backend chatbot | **Cloudflare Workers** | 0đ | Hạn mức request/ngày ở gói Free |
| Lưu đếm lượt, cache câu trả lời | Cloudflare KV | 0đ | |
| AI chính | **Google Gemini (bản Flash) – gói miễn phí** | 0đ | Tiếng Việt tốt, gọi công cụ được. Dữ liệu gói free có thể được Google dùng → không gửi thông tin cá nhân |
| AI dự phòng | **Groq – gói miễn phí** (model mở) | 0đ | Rất nhanh; tiếng Việt kém Gemini một chút |
| Chống bot | Cloudflare Turnstile | 0đ | |
| Thống kê | Cloudflare Web Analytics + Google Search Console | 0đ | Không cookie |
| CI, chạy định kỳ | GitHub Actions | 0đ | |
| Từ khóa | Keyword Planner, Google Trends, Search Console | 0đ | Thay Ahrefs |
| Tên miền | `nuoixe.dieuphoixe.workers.dev` (0đ) hoặc .vn (trả phí) | 0đ / có phí | Quyết định D1 |

**Không dùng Claude API** (không có gói miễn phí). Hạn mức miễn phí của Gemini và Groq hay thay đổi → kiểm tra lại số hiện tại trước GĐ7.

**Giữ trong hạn mức miễn phí, bớt token:**
1. Kho câu trả lời sẵn cho câu hỏi phổ biến → 0 token.
2. Lưu câu trả lời vào KV; câu hỏi giống nhau dùng lại.
3. System prompt ngắn; chỉ gửi 4 tin gần nhất; AI gọi công cụ lấy đúng 1 xe thay vì đọc cả file dữ liệu.
4. Giới hạn câu trả lời ~300 token.
5. 20 tin/người/ngày + trần tổng/ngày.

## 9. Dữ liệu

### 9.1 Cấu trúc một mẫu xe (`data/xe.json`)
```json
{
  "id": "air-blade-160",
  "hang": "Honda",
  "ten": "Air Blade 160",
  "loai": "tay ga",
  "phan_khoi": 157,
  "gia_de_xuat": { "gia": 0, "nguon": "URL trang hãng", "ngay": "YYYY-MM-DD" },
  "gia_dai_ly": { "tu": 0, "den": 0, "khu_vuc": "TP.HCM", "nguon": "...", "ngay": "..." },
  "tieu_hao": { "l_100km": 0, "loai": "cong_bo", "nguon": "...", "ngay": "..." },
  "binh_xang_l": 0,
  "chu_ky_nhot_km": 0,
  "gia_ban_lai_3_nam": { "gia": 0, "so_mau": 0, "nguon": "tin rao xe cũ", "ngay": "..." },
  "cung_phan_khuc": ["vario-160", "nvx-155"]
}
```
> Số 0 ở trên là chỗ trống; điền khi thu thập. Không điền số "ước chừng".

### 9.2 Nguồn và lịch cập nhật

| Dữ liệu | Nguồn | Cập nhật |
|---|---|---|
| Giá đề xuất, thông số, mức tiêu hao công bố | Trang chính thức của hãng (Honda, Yamaha, Suzuki, Piaggio, VinFast) | Khi có đời mới |
| Giá đại lý | Khảo sát tay tại cửa hàng, báo giá công khai | Hằng tháng |
| Giá xăng | Thông báo giá bán lẻ của Petrolimex theo kỳ điều hành | Mỗi kỳ (script nhắc + nhập tay, hoặc tự đọc nếu điều khoản cho phép) |
| Lệ phí trước bạ, biển số | Văn bản pháp luật hiện hành | Khi có văn bản mới |
| Giá xe cũ | Mẫu tin rao công khai, ghi số mẫu | Hằng quý |
| Mức ăn xăng thực tế (GĐ3) | Người dùng app Sổ Xe (sododac) chia sẻ ẩn danh, có đồng ý | Liên tục |

### 9.3 10 mẫu xe đầu tiên (đề xuất, chốt theo từ khóa)
Honda Vision, Honda Air Blade 125/160, Honda SH Mode, Honda Wave Alpha, Honda Winner X, Yamaha Exciter 155, Yamaha Janus, Yamaha NVX 155, Honda Vario 160, Honda Lead.

---

## 10. SEO và nội dung

**Cụm từ khóa → trang đích:**

| Cụm | Ví dụ | Trang đích |
|---|---|---|
| Chi phí nuôi xe | chi phí nuôi xe máy 1 tháng, tiền xăng đi làm mỗi tháng, 1 lít xăng đi được bao nhiêu km | /chi-phi-nuoi-xe + bài blog hỗ trợ |
| Trả góp | trả góp xe máy mỗi tháng bao nhiêu, mua Winner X trả góp | /tra-gop-xe-may + /xe/…#tra-gop |
| So sánh | Winner X hay Exciter, Air Blade 160 hay Vario 160 | /so-sanh/[a]-vs-[b] |
| Theo mẫu | [tên xe] ăn xăng bao nhiêu, [tên xe] cũ giá bao nhiêu | /xe/[mẫu] |

**Bước kiểm tra từ khóa (làm song song GĐ0–GĐ1, miễn phí):** tạo tài khoản Google Ads (không cần chạy quảng cáo) → Keyword Planner xem khoảng lượt tìm; Google Trends so sánh các cụm; ghi vào `content/tu-khoa.csv`; chọn 10 mẫu xe và 20 chủ đề blog đầu tiên theo đó.

**Lịch blog 8 tuần đầu (16 bài):** cách tính tiền xăng; 1 lít xăng đi bao nhiêu km theo từng loại xe; lịch bảo dưỡng xe tay ga / xe số; lãi phẳng vs lãi giảm dần; trả góp 0% có thật 0% không; giấy tờ sang tên xe máy; kinh nghiệm mua xe cũ; thay nhớt bao lâu một lần; mẹo tiết kiệm xăng; chi phí lăn bánh xe máy; …

---

## 11. Kiếm tiền theo trang

| Trang | Cách kiếm | Khi nào bật | Lưu ý |
|---|---|---|---|
| /tra-gop-xe-may | Affiliate vay tiêu dùng, mở thẻ tín dụng (Accesstrade) | Sau khi có traffic (tháng 2–3) | Ghi rõ "liên kết tiếp thị"; không cam kết duyệt vay |
| /chi-phi-nuoi-xe | Bảo hiểm xe online; Shopee Affiliate (nhớt, mũ, phụ kiện) | Tháng 2 | Chỉ gợi ý sản phẩm liên quan |
| /xe/…, /so-sanh | Giới thiệu khách cho cửa hàng xe cũ (form để lại nhu cầu) | Khi có ≥ 1 đối tác | Cần chính sách bảo mật vì có thu SĐT |
| Toàn site | Sau này: dịch vụ xe của bạn | Khi kinh doanh | |

Không đặt quảng cáo hiển thị (AdSense) ở GĐ1: làm chậm trang, thu ít khi traffic thấp.

---

## 12. Các giai đoạn code (làm lần lượt, mỗi giai đoạn xong là deploy)

Nguyên tắc: **làm từ trong ra ngoài** — dữ liệu và công thức (model) trước, giao diện sau, AI cuối cùng (vì chatbot cần gọi model). Hết mỗi giai đoạn: test xanh, web trên mạng vẫn chạy, bạn dùng thử rồi mới sang giai đoạn sau.

| GĐ | Tên | Thời gian | Kết quả người dùng thấy |
|---|---|---|---|
| 0 | Nền móng | 2–3 ngày | Trang "Sắp ra mắt" trên Cloudflare |
| 1 | Models + dữ liệu | 3–4 ngày | (chưa thấy gì — toàn bộ công thức có test) |
| 2 | Công cụ chi phí nuôi xe | 1 tuần | Tính được chi phí, so 2 xe, chia sẻ link |
| 3 | Công cụ trả góp | 1 tuần | Tính trả góp, so 2 gói, thấy lãi thật |
| 4 | Trang mẫu xe + trang chủ | 1 tuần | 10 trang xe, trang chủ, menu, 404 |
| 5 | SEO + trang pháp lý | 2–3 ngày | Google bắt đầu index |
| 6 | Blog | 3–4 ngày | Danh sách bài, 4 bài đầu |
| 7 | Chatbot | 1–1,5 tuần | Khung chat ở mọi trang |
| 8 | AI viết nháp blog | 2–3 ngày | (cho bạn) lệnh tạo bài nháp |
| 9 | Hoàn thiện + ra mắt | 3–4 ngày | Web hoàn chỉnh, gắn affiliate |
| | **Tổng** | **~9 tuần** | |

### GĐ0 — Nền móng
- **Làm:** repo; tạo đủ thư mục MVC; `routes.js` + `scripts/build.js` tối thiểu (1 layout, 1 trang); CSS gốc (màu, chữ, khoảng cách, giao diện tối); bộ chạy test; nối Cloudflare Pages: đẩy lên `main` là tự build + deploy.
- **File chính:** `app/routes.js`, `app/views/layouts/main.html`, `app/views/pages/home.html`, `scripts/build.js`, `public/css/`.
- **Xong khi:** đẩy code lên → 1–2 phút sau web trên Cloudflare đổi theo.

### GĐ1 — Models + dữ liệu
- **Làm:** `chiPhi.model.js`, `traGop.model.js` (giảm dần, phẳng, APR thật), `xe.model.js`, `giaXang.model.js`; điền `data/xe.json` 10 xe có nguồn + ngày; `data/gia-xang.json`; test cho mọi công thức bằng các số nghiệm thu ở mục 6; script kiểm tra dữ liệu (báo lỗi nếu số thiếu nguồn).
- **Xong khi:** toàn bộ test xanh; 30.000.000 đ / 12 tháng / 1% giảm dần = 2.665.464 đ.
- **Song song (việc của bạn):** tra từ khóa, chốt danh sách 10 xe.

### GĐ2 — Công cụ chi phí nuôi xe (`/chi-phi-nuoi-xe`)
- **Làm:** view `pages/chi-phi.html` (form + kết quả lớn + thanh chia khoản); `public/js/chi-phi.js` gọi `chiPhi.model`; chọn mẫu xe tự điền; bật Xe B để so; kiểm lỗi từng ô; lưu số vào URL (chia sẻ) và vào máy (nhớ lần sau).
- **Xong khi:** đạt toàn bộ nghiệm thu F1; bạn tự dùng để so Winner V1 với Air Blade 160.

### GĐ3 — Công cụ trả góp (`/tra-gop-xe-may`)
- **Làm:** view + `public/js/tra-gop.js`; 2 phương án cạnh nhau; chọn kiểu lãi; các loại phí; APR thật kèm câu giải thích; lịch trả nợ thu gọn; chia sẻ link.
- **Xong khi:** đạt nghiệm thu F2.

### GĐ4 — Trang mẫu xe + trang chủ
- **Làm:** `xe.controller.js` sinh `/xe/[ma]` cho mọi xe đủ dữ liệu; view `pages/xe.html` (giá, mức ăn xăng, chi phí 3 mức quãng đường, ví dụ trả góp, đổ đầy bình, xe cùng phân khúc); trang danh sách `/xe`; trang chủ hoàn chỉnh (2 công cụ + xe phổ biến); header, menu, footer; trang 404.
- **Xong khi:** 10 trang xe, mỗi trang ≥ 6 số liệu có nguồn; mọi link nội bộ không gãy (test tự kiểm).

### GĐ5 — SEO + trang pháp lý
- **Làm:** title/meta/canonical cho mọi trang; structured data (Product, FAQPage, BreadcrumbList); `sitemap.xml`, `robots.txt` tự sinh lúc build; trang Giới thiệu, Liên hệ, Chính sách bảo mật, Điều khoản, ghi chú liên kết tiếp thị; Cloudflare Web Analytics; gắn Search Console và gửi sitemap.
- **Xong khi:** Search Console nhận sitemap; Lighthouse SEO ≥ 95.
- **Lưu ý:** nếu mua tên miền .vn thì mua **trước giai đoạn này**.

### GĐ6 — Blog
- **Làm:** `blog.controller.js` đọc `content/blog/*.md` (tiêu đề, mô tả, ngày, ảnh, xe liên quan); trang danh sách + trang bài; mục lục, bài liên quan, khối "Tính thử ngay" dẫn sang công cụ; RSS.
- **Xong khi:** 4 bài đầu lên mạng và có trong sitemap.

### GĐ7 — Chatbot
- **Làm:** `ai.service.js` (Gemini → lỗi thì Groq → lỗi nữa thì báo "đang nghỉ"); `chat.controller.js` (kho câu trả lời sẵn → cache KV → giới hạn lượt → Turnstile → AI + 4 công cụ gọi model); `worker/index.js` (Cloudflare Worker); khung chat (`partials/chat.html` + `public/js/chat.js`), nút 👍/👎; bộ 30 câu kiểm thử.
- **Xong khi:** đạt nghiệm thu A1; tắt khóa AI thì web vẫn dùng bình thường.

### GĐ8 — AI viết nháp blog
- **Làm:** `content/chu-de.csv`; `scripts/viet-nhap.js` (chọn chủ đề → gọi `ai.service.write` → AI chỉ ghi ô `{{khóa}}`, số do models tính → lưu `.md` nháp); `app/models/blog.check.js` (độ dài, SEO, ≥ 3 số liệu từ site, không số tự viết, link nội bộ, không trùng; sai thì AI sửa tối đa 3 lần); GitHub Action hằng tuần + chạy tay mở Pull Request; merge → Action tự ghi ngày duyệt. Không làm trang admin: GitHub lo đăng nhập, lịch sử, duyệt.
- **Xong khi:** chạy 1 lệnh ra bài nháp đạt kiểm tra; bạn duyệt → merge → bài lên mạng.

### GĐ9 — Hoàn thiện + ra mắt
- **Làm:** thử trên điện thoại thật (iPhone, Android); kiểm tra truy cập (bàn phím, tương phản); tối ưu tốc độ, ảnh; trang lỗi; gắn link affiliate (Accesstrade, Shopee) có nhãn; đọc lại toàn bộ chữ trên site.
- **Xong khi:** Lighthouse ≥ 90 cả 4 mục trên di động; không lỗi trên console; danh sách kiểm tra ra mắt hoàn tất (`RA-MAT.md`).

### Sau ra mắt (theo dữ liệu traffic)
So sánh 3 năm (F4) + trang `/so-sanh/a-vs-b`; thêm mẫu xe; các tính năng AI để sau (A4, A5, A7, A8); nối dữ liệu với app Sổ Xe; mở rộng ô tô.

## 13. Rủi ro

| Rủi ro | Khả năng | Ảnh hưởng | Cách xử lý |
|---|---|---|---|
| Gói AI miễn phí bị cắt / giảm hạn mức | Trung bình | Chatbot tắt | AI là lớp phụ; Groq dự phòng; mọi lời gọi AI nằm trong `ai.service.js`, đổi nhà cung cấp chỉ sửa 1 file |
| Bị dùng chùa / spam chatbot làm cạn hạn mức | Cao | Chatbot tắt sớm trong ngày | Turnstile + giới hạn theo IP + trần tổng/ngày |
| AI bịa số / sai công thức | Trung bình | Mất uy tín | AI không tự tính; số do models; bộ test 30 câu |
| Google đánh giá thấp nội dung AI | Trung bình | Không lên top | Người duyệt mỗi bài, có số liệu riêng, không đăng hàng loạt |
| Dữ liệu xe/giá lỗi thời | Cao | Sai lệch | Mỗi số có ngày; trang hiện "cập nhật ngày …"; lịch cập nhật mục 9.2 |
| Đối thủ lớn (MoMo…) làm công cụ tương tự | Trung bình | Khó cạnh tranh | Đi sâu theo mẫu xe, so sánh từng cặp, lãi thật — thứ ứng dụng tổng hợp ít làm |
| Từ khóa ít người tìm | Chưa rõ | Traffic thấp | Kiểm tra trong GĐ0–GĐ1 trước khi làm sâu |
| Pháp lý (dữ liệu cá nhân, quảng cáo tài chính) | Thấp | Bị nhắc nhở / phạt | Chính sách bảo mật theo Luật Bảo vệ dữ liệu cá nhân; không thu dữ liệu không cần; gắn nhãn affiliate |
| Bản quyền ảnh xe | Trung bình | Bị gỡ | Dùng ảnh tự chụp hoặc không dùng ảnh; không dùng AI tạo ảnh giả mẫu xe thật |

---

## 14. Quyết định bạn cần chốt

| ID | Câu hỏi | Đề xuất của BA |
|---|---|---|
| **D1** | Tên miền: miễn phí (`nuoixe.pages.dev`) hay mua .vn? | Đây là khoản **duy nhất** phá nguyên tắc 0đ. Đề xuất: chạy `pages.dev` trong GĐ0–GĐ4 để thử; nếu từ khóa đủ người tìm thì mua .vn **trước GĐ5** (trước khi gắn Search Console và có backlink), vì chuyển tên miền sau khi đã có thứ hạng sẽ mất một phần thứ hạng. |
| D2 | Tên web: MotoMath? | MotoMath (khớp từ khóa trụ cột, dùng được cho cả ô tô sau này) |
| D3 | Repo public hay private? | Private (giữ dữ liệu tự thu thập); hạn mức phút Actions vẫn đủ |
| D4 | AI chính / dự phòng | Gemini Flash / Groq (đều miễn phí); kiểm tra hạn mức trước GĐ7 |
| D5 | Ai duyệt bài blog, bao lâu một lần? | Bạn, 2 bài/tuần, mỗi bài ~20 phút |
| D6 | Có kết nối dữ liệu với app Sổ Xe (sododac) không? | Có, nhưng để GĐ3 |

---

## 15. Việc làm ngay

1. Tạo repo rỗng (private) trên GitHub, ví dụ `nuoixe`, rồi báo để mình gắn vào phiên làm việc và đẩy kế hoạch này lên.
2. Tạo tài khoản Cloudflare (miễn phí) và Google AI Studio và Groq (lấy khóa AI — chưa cần dùng đến GĐ7).
3. Tạo tài khoản Google Ads để mở Keyword Planner, tra 4 cụm từ khóa ở mục 10.
4. Chốt D1–D3.
5. Bắt đầu GĐ0.
