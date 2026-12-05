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
  views/           Khuôn HTML (Mustache): layouts/, partials/, pages/
  services/        Gọi dịch vụ ngoài (AI)
  core/render.js   Ghép view + dữ liệu
  config.js        Tên web, tên miền
data/              Dữ liệu xe, giá xăng (JSON)
content/blog/      Bài viết (Markdown)
public/            CSS, ảnh, JS trình duyệt — chép nguyên sang dist/
functions/api/     API chạy trên Cloudflare (chatbot, GĐ7)
scripts/           build.js (xuất HTML tĩnh ra dist/), serve.js (xem thử)
tests/             Kiểm tra tự động (node:test)
```

**Quy tắc:** model không gọi view · view không chứa công thức · controller không tự tính · chỉ `services/ai.service.js` được gọi AI.

**Thêm một trang:** viết hàm trong controller trả `{ view, data }` → tạo file view trong `app/views/pages/` → thêm 1 dòng vào `app/routes.js`.

## Deploy (Cloudflare Pages, miễn phí)

Cài một lần:
1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → chọn repo `nuoixe`.
2. Cấu hình build:
   - Production branch: `main`
   - Framework preset: `None`
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Biến môi trường: `NODE_VERSION` = `22`
3. **Save and Deploy** → web chạy ở `https://nuoixe.pages.dev` (nếu tên đã có người dùng, Cloudflare thêm hậu tố; khi đó sửa `url` trong `app/config.js`).

Sau đó: mỗi lần đẩy code lên `main`, Cloudflare tự build + deploy; nhánh khác có link xem trước riêng. GitHub Actions chạy test cho mọi lần đẩy.
