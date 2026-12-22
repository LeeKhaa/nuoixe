# Cẩm Nang Xe Việt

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
  controllers/     Gom dữ liệu cho trang (loader React gọi lúc dựng)
  models/          Dữ liệu + công thức (không biết gì về giao diện)
                   xe.model.js · chiphi.model.js · tragop.model.js
  services/        Gọi dịch vụ ngoài (AI)
  config.js        Tên web, tên miền
web/               Giao diện React Router + TypeScript (mọi trang dựng sẵn HTML)
data/              Dữ liệu xe, giá xăng (JSON)
design/tokens.json Màu, chữ, khoảng cách — nguồn duy nhất, build sinh ra css/tokens.css
content/blog/      Bài viết (Markdown)
public/            CSS, ảnh, JS trình duyệt — chép nguyên sang dist/
                   css/components.css (design system) · css/main.css (riêng từng trang)
worker/index.js    Cửa vào Cloudflare Worker: /api/chat, /api/feedback → controller; còn lại là file tĩnh
scripts/           build.js (xuất HTML tĩnh ra dist/), serve.js (xem thử), tokens.js
tests/             Kiểm tra tự động (node:test)
```

**Quy tắc:** model không gọi view · view không chứa công thức · controller không tự tính · chỉ `services/ai.service.js` được gọi AI.

**Thêm một trang:** viết hàm trong controller trả `{ data }` → thêm 1 dòng vào `app/routes.js` → tạo `web/app/routes/<tên>.tsx` (loader gọi controller + component) và 1 dòng ở `web/app/routes.ts`.

## Giao diện

Theo **Cẩm Nang Xe Việt Design System** (bản máy tính trước). Dùng class có sẵn trong `components.css` (`.btn--primary`, `.field`, `.result`, `.table`…), CSS trang chỉ dùng `var(--token)`, không viết mã màu. Đổi màu/chữ: sửa `design/tokens.json` (và cập nhật design system cho khớp).

## Dữ liệu xe (`data/xe.json`)

- Mỗi số phải có nguồn (link https) và ngày tra. Chưa có nguồn thì để `null`, không đoán.
- `fuel.method`: `cu` hoặc `udc` (cách đo mới của Honda, vd. Winner R). Hai xe khác cách đo: trang phải cảnh báo, không so trực tiếp.
- `status`: `dang-ban` / `ngung-ban`. Xe đang bán bắt buộc có mức ăn xăng, bình xăng, giá.
- `verified: false` = đã tra qua kết quả tìm kiếm, chưa mở trang gốc đối chiếu. Đối chiếu xong thì đổi `true`.
- `npm test` tự kiểm tra các quy tắc trên.

## Blog (`content/blog/*.md`)

- Số liệu viết dạng `{{khóa}}`, điền lúc build từ `app/models/blog.numbers.js` (khóa sai thì build báo lỗi).
- **Bài phải có người duyệt mới lên site:** đọc kỹ rồi thêm `reviewed: YYYY-MM-DD` vào phần đầu. Bài chưa duyệt để `draft: true` (không build ra trang).
- Mỗi mẫu xe có sẵn khóa số `{{<mã-xe>.ten|gia|l100|xang30|gop12…}}` (xem `CAR_KEYS` trong `blog.numbers.js`).

### AI viết nháp (GĐ8)

1. Chủ đề nằm trong `content/chu-de.csv` (từ khóa, chủ đề, chuyên mục, mã xe, công cụ). Ghi `bo` ở cột `trang_thai` để bỏ một chủ đề.
2. GitHub Action **"Viết nháp bài blog"** chạy sáng thứ Hai (hoặc tự bấm ở tab Actions → Run workflow, điền từ khóa nếu muốn chủ đề riêng):
   AI viết → `app/models/blog.check.js` kiểm tra (SEO, độ dài, ≥ 3 ô số, không số tự viết, chỉ link nội bộ có thật, không trùng bài) → sai thì gửi lỗi cho AI sửa, tối đa 3 lần → mở Pull Request nhánh `nhap/<slug>` với bài `draft: true` và bản đọc thử đã điền số.
3. **Duyệt:** đọc trong Pull Request, sửa nếu cần, bấm **Merge** → Action **"Duyệt bài nháp"** tự ghi `reviewed` và bỏ `draft` → bài lên web. Không dùng thì **Close** (tuần sau AI viết lại chủ đề đó, trừ khi ghi `bo`).

Cài một lần:
- GitHub repo → Settings → Secrets and variables → Actions → **New repository secret**: `GEMINI_API_KEY`, `GROQ_API_KEY`.
- GitHub repo → Settings → Actions → General → Workflow permissions: chọn **Read and write permissions** và tích **Allow GitHub Actions to create and approve pull requests**.

Chạy trên máy: `.dev.vars` có khóa → `npm run viet-nhap` (hoặc `-- --tu-khoa "…" --xe "vision lead-125"`). Xem bài nháp: `BLOG_DRAFTS=1 npm run dev`.

**Viết bài bằng Claude Code (tài khoản Pro):** mở phiên Claude Code với repo này, gõ `/viet-bai <chủ đề>`. Claude soạn theo `.claude/commands/viet-bai.md` (chuẩn SEO, số qua ô `{{…}}`; số chưa có thì tự tra nguồn và ghi vào `data/so-lieu-blog.json` kèm link, trích dẫn, ngày tra), kiểm bằng `node scripts/kiem-bai.js`, đẩy nhánh `nhap/<slug>` và mở Pull Request. Nói "duyệt" trong chat → Claude merge, bài lên web. Xem các khóa số: `node scripts/kiem-bai.js --khoa`.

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

## Trợ lý AI (`/api/chat`)

Luồng: câu trả lời sẵn (chào hỏi, câu lạc đề, câu lừa AI: không gọi AI) → bộ nhớ đệm KV → giới hạn lượt → Turnstile (nếu bật) → AI chọn công cụ, **code tính số** → kiểm mọi con số trong câu trả lời phải có trong kết quả công cụ, không thì dùng câu tóm tắt do code soạn. AI lỗi / hết lượt → "Trợ lý đang nghỉ", các công cụ vẫn chạy.

Cài trên Cloudflare (Workers & Pages → `nuoixe` → **Settings → Variables and Secrets**). **Khóa API chỉ đặt ở đây, không dán vào chat, không commit.**

| Tên | Loại | Ghi chú |
|---|---|---|
| `GEMINI_API_KEY` | Secret | aistudio.google.com → Get API key (miễn phí) |
| `GROQ_API_KEY` | Secret | console.groq.com → API Keys (miễn phí), dự phòng khi Gemini lỗi |
| `TURNSTILE_SECRET` | Secret | Tùy chọn, chống bot. Kèm `turnstileSiteKey` trong `app/config.js` |
| `GEMINI_MODEL`, `GROQ_MODEL`, `LIMIT_PER_USER`, `LIMIT_TOTAL` | Biến thường | Đặt sẵn trong `wrangler.jsonc` |

Bộ nhớ KV (đệm câu trả lời, đếm lượt, 👍/👎): Storage & Databases → **KV** → Create (tên `nuoixe-chat`) → chép **ID** vào dòng `kv_namespaces` trong `wrangler.jsonc` (bỏ `//`). Chưa có KV thì trợ lý vẫn chạy nhưng không giới hạn lượt và không đệm.

Chấm trợ lý với AI thật (30 câu trong `tests/chat-cases.json`): tạo file `.dev.vars` (đã gitignore) chứa `GEMINI_API_KEY=...` / `GROQ_API_KEY=...`, rồi `npm run chat:eval` (thêm `-- --groq` hoặc `-- --gemini` để thử riêng). Tắt trợ lý: `chatEnabled: false` trong `app/config.js`.

Sau đó: mỗi lần đẩy code lên `main`, Cloudflare tự build + deploy; nhánh khác có link xem trước riêng. GitHub Actions chạy test cho mọi lần đẩy.
