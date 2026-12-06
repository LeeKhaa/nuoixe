# Nuôi Xe

Công cụ tính chi phí nuôi xe máy, trả góp và so sánh xe. Kế hoạch đầy đủ: [PLAN.md](PLAN.md).

## Chạy trên máy

```bash
npm install
npm run dev      # build rồi mở http://localhost:8080
npm test         # build + kiểm tra
```

## Cấu trúc (MVC)

```
app/
  routes.js        Bảng URL → controller
  controllers/     Nhận yêu cầu → gọi model → chọn view
  models/          Dữ liệu + công thức (không biết gì về giao diện)
                   xe.model.js · chiphi.model.js · tragop.model.js
  views/           Khuôn HTML (Mustache): layouts/, partials/, pages/
  services/        Gọi dịch vụ ngoài (AI)
  core/render.js   Ghép view + dữ liệu
  config.js        Tên web, tên miền
data/              Dữ liệu xe, giá xăng (JSON)
design/tokens.json Màu, chữ, khoảng cách — nguồn duy nhất, build sinh ra css/tokens.css
content/blog/      Bài viết (Markdown)
public/            CSS, ảnh, JS trình duyệt — chép nguyên sang dist/
                   css/components.css (design system) · css/main.css (riêng từng trang)
functions/api/     API chạy trên Cloudflare (chatbot, GĐ7)
scripts/           build.js (xuất HTML tĩnh ra dist/), serve.js (xem thử), tokens.js
tests/             Kiểm tra tự động (node:test)
```

**Quy tắc:** model không gọi view · view không chứa công thức · controller không tự tính · chỉ `services/ai.service.js` được gọi AI.

**Thêm một trang:** viết hàm trong controller trả `{ view, data }` → tạo file view trong `app/views/pages/` → thêm 1 dòng vào `app/routes.js`.

## Giao diện

Theo **Nuôi Xe Design System** (bản máy tính trước). Dùng class có sẵn trong `components.css` (`.btn--primary`, `.field`, `.result`, `.table`…), CSS trang chỉ dùng `var(--token)`, không viết mã màu. Đổi màu/chữ: sửa `design/tokens.json` (và cập nhật design system cho khớp).

## Dữ liệu xe (`data/xe.json`)

- Mỗi số phải có nguồn (link https) và ngày tra. Chưa có nguồn thì để `null`, không đoán.
- `fuel.method`: `cu` hoặc `udc` (cách đo mới của Honda, vd. Winner R). Hai xe khác cách đo: trang phải cảnh báo, không so trực tiếp.
- `status`: `dang-ban` / `ngung-ban`. Xe đang bán bắt buộc có mức ăn xăng, bình xăng, giá.
- `verified: false` = đã tra qua kết quả tìm kiếm, chưa mở trang gốc đối chiếu. Đối chiếu xong thì đổi `true`.
- `npm test` tự kiểm tra các quy tắc trên.

## Deploy (Cloudflare Workers, miễn phí)

Cấu hình nằm trong `wrangler.jsonc` (web tĩnh từ thư mục `dist`, trang lỗi `404.html`).

Cài một lần:
1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Import a repository** → chọn repo `nuoixe`.
2. Cấu hình:
   - Project name: `nuoixe`
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy` (để mặc định)
3. **Deploy** → web chạy ở `https://nuoixe.<tên-tài-khoản>.workers.dev`. Sửa `url` trong `app/config.js` cho khớp (hoặc tên miền riêng nếu có).

**Thống kê, Search Console, liên hệ:** điền trong `app/config.js`, đẩy lên là xong.
- `analyticsToken`: Cloudflare → Analytics & Logs → Web Analytics → Add a site → chép token trong đoạn mã.
- `googleVerification`: Search Console → thêm thuộc tính "Tiền tố URL" → xác minh bằng "Thẻ HTML" → chép phần `content`. Sau đó gửi `sitemap.xml`.
- `contactEmail`: email hiện trên trang Liên hệ (để `null` nếu chưa muốn công khai).

`sitemap.xml` và `robots.txt` tự sinh lúc build từ `app/routes.js`.

Sau đó: mỗi lần đẩy code lên `main`, Cloudflare tự build + deploy; nhánh khác có link xem trước riêng. GitHub Actions chạy test cho mọi lần đẩy.
