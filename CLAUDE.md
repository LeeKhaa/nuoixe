# Cẩm Nang Xe Việt (repo nuoixe)

Web tiếng Việt https://camnangxeviet.com: công cụ tính chi phí nuôi xe máy, trả góp, giá lăn bánh, so sánh xe,
tra cứu (giá xăng, mức phạt, kiểm định khí thải), thi thử bằng lái A1/A/B1/B…E, blog. Repo: github.com/LeeKhaa/nuoixe.
Trả lời chủ web bằng tiếng Việt. Xem thêm README.md (chi tiết dữ liệu, blog), PLAN.md (kế hoạch gốc).

## Stack
- Node 22 (`.nvmrc`), ES modules, không framework. Phụ thuộc: mustache, marked, yaml.
- Trang tĩnh dựng sẵn (MVC → HTML vào `dist/`) + Cloudflare Worker (`worker/`) cho API và trang /admin.
- Cloudflare: KV `CHAT_KV`, Durable Object `SO_LIEU` (đếm lượt dùng), cron `*/5 * * * *` (gói miễn phí tối đa 5 cron).
- AI trợ lý chat: Gemini/Groq (miễn phí), chỉ gọi qua `app/services/ai.service.js`.

## Cấu trúc
```
app/routes.js            URL → controller (thêm trang: hàm controller trả {view,data} → view → 1 dòng routes)
app/controllers/         gom dữ liệu cho view; shared.js: meta(), formatDate, clip, fitDesc, MENU
app/models/              công thức + dữ liệu (không biết giao diện). gplx.model.js: quy tắc đề thi theo ngày
app/views/               Mustache: layouts/main.html, partials/, pages/, admin/
data/*.json              số liệu (xe, xăng, phạt, đề thi, mốc quy định…). Mỗi số có nguồn + ngày tra
content/blog/*.md        bài blog (chủ web viết); content/cum/*.md trang trụ cột chủ đề
design/tokens.json       màu/chữ/khoảng cách → build sinh dist/css/tokens.css
public/css               components.css (design system), main.css (trang), mobile.css (≤ 899px)
public/js                JS trình duyệt (nuoixe.js chung, gplx-thi.js thi thử, blog.js, chat.js…)
worker/                  index.js (cửa vào), admin*.js, nhac-gio.js (nhắc chạy workflow), sao-luu.js, so-lieu.js
scripts/                 build.js, serve.js, kiem-seo.js, kiem-trinh-duyet.mjs, cap-nhat-*.js, doi-ngay.js
tests/                   node:test (~263 test)
.github/workflows/       ci.yml + việc tự động (giá xăng, giá xe, mốc quy định, dựng lại ngày đổi, IndexNow…)
```

## Bản React (đang chạy trên web)
React Router 8 (chế độ framework) + TypeScript trong `web/`. Mọi trang prerender ra HTML. `npm run build` dựng bản cũ
vào `dist/` rồi dựng `web/` và chép đè trang đã chuyển (scripts/gop-react.js); `NO_REACT=1` chỉ dựng bản cũ (test dùng).
CSP nằm trong `<meta>` từng trang (React nhúng dữ liệu riêng từng trang), header chỉ còn frame-ancestors.
`?v=` của /css, /js do React gắn lúc dựng (lib/asset.ts, VITE_ASSET_V), không sửa HTML sau dựng (lệch hydrate).
```
web/react-router.config.ts  prerender danh sách trang
web/app/routes.ts           bảng đường dẫn (thêm trang: 1 dòng + MIGRATED ở web/prerender.ts)
web/app/root.tsx            khung HTML chung (head, header, footer, trợ lý)
web/app/routes/*.tsx        mỗi trang: loader (= controller, gọi model) + component (= view)
web/app/components/layout/  SiteHeader, SiteFooter, DocumentHead, ChatWidget…
web/app/hooks/              hành vi giao diện (menu ☰, thả xuống…), thay dần public/js/nuoixe.js
web/app/lib/legacy.ts       cầu nối tới controller/model cũ (app/), chỉ chạy lúc build
web/app/types/              kiểu dữ liệu dùng chung
```
- `npm run web:build`, `npm run web:typecheck`; `node scripts/so-sanh-react.js` so từng trang với `dist/` (có test).
- Không dùng Tailwind (đã có tokens.json + CSS). Trang đã chuyển không tải nuoixe.js (DOM do React quản).
- Đã chuyển: trang chủ, trang tĩnh, blog, 4 trang trụ cột, giá xăng, mức phạt, /xe, /xe/<mã> và mọi công cụ
  (chi phí, trả góp, so sánh, lăn bánh, tìm xe, xe điện, sang tên, khí thải). Hành vi chung của công cụ (đếm lượt dùng,
  thanh kết quả điện thoại, gập nguồn) ở hooks/useToolPage.ts, components/tool/. Thi bằng lái (~900 trang):
  1 route `routes/gplx.tsx` tìm trang trong app/routes.js rồi chọn giao diện ở components/gplx/; tiến độ lưu máy
  ở lib/gplx-store.ts (cùng khóa bản cũ), thi khi mất mạng ở hooks/useOffline.ts. /admin: khung React
  (routes/admin.tsx, hooks/useAdmin.ts), màn hình vẫn là mô-đun public/js/admin/*.js tải lúc chạy, dùng chung core.js.
  404: routes/not-found.tsx (route `*`, dựng ở /404 → dist/404.html; trang trụ cột khai từng đường dẫn, không dùng
  :hub). Worker không đổi (chỉ /api/*).
- Tra cứu phạt nguội (bản thử, trang ẩn /tra-cuu-phat-nguoi-thu, noindex, không menu/sitemap): Worker trung gian
  csgt.vn (`worker/phat-nguoi.js`, /api/phat-nguoi/ma|tra), người dùng tự gõ mã xác nhận, không lưu biển số;
  đọc kết quả ở `app/models/phatnguoi.model.js`. Tắt: biến Cloudflare PHAT_NGUOI=tat. Trang chỉ có ở React: REACT_ONLY.
- Trang controller cũ chưa khai kiểu: loader trả `ViewData` (types/page.ts), khai kiểu cục bộ khi dùng.
- Danh sách trang dựng sẵn: `web/prerender.ts` (MIGRATED lọc từ app/routes.js).

## Chạy, kiểm tra, deploy
```bash
npm ci
npm run build                         # ~745 trang + 404 vào dist/
npm run dev                           # build + http://localhost:8080
npm test                              # toàn bộ test (tự build)
node scripts/kiem-seo.js              # P0/P1 phải = 0
node scripts/kiem-trinh-duyet.mjs     # 81 trang điện thoại + máy tính + 3 luồng (~145 s, Playwright)
npx wrangler deploy --dry-run         # kiểm cấu hình Worker
```
- **Deploy = push lên `main`.** Cloudflare Workers Builds tự build + deploy. Chủ web cho phép đẩy thẳng main không cần hỏi.
- Trước khi push: `git fetch && git rebase origin/main` (bot và phiên khác cũng đẩy bài, giá xăng…).
- Sau push theo dõi 4 check: `gh api repos/LeeKhaa/nuoixe/commits/<sha>/check-runs --jq '.check_runs[] | "\(.name): \(.status) \(.conclusion)"'`
  → "Workers Builds: nuoixe", "test", "trinh-duyet", "bao" đều phải success.
- Container phiên làm việc không vào được web thật; dùng `gh api`, xem thử bằng `dist/` + Playwright.
- Chữ phụ thuộc ngày chỉ đổi khi web dựng lại: `doi-ngay.yml` (0:07 giờ VN) tự đẩy `data/ngay-doi.json` vào ngày đổi quy định.

## Quy ước code
- MVC nghiêm: model không gọi view, view không chứa công thức, controller không tự tính.
- CSS chỉ dùng `var(--token)`, không mã màu hex (có test cho main.css + mobile.css). Đổi màu → sửa tokens.json.
- CSP chặt: không style/script inline. Asset `/css`, `/js` được build gắn `?v=<hash>`, cache 1 năm.
- Font `font-display: optional` + preload tất cả font: cố ý, giữ nguyên.
- Desktop-first, "giao diện chuẩn phần mềm". Khung 1200px mọi trang. Mobile: lớp riêng `mobile.css`
  (`media="(max-width: 899px)"`), `--header-h` 56px, vùng chạm ≥ 40–44px, ô nhập 16px (iOS không zoom).
- Khóa cuộn khi mở menu ☰ chỉ đặt trên `<html>` (đặt trên body làm mất nút ✕ trên iPhone).
- Mô tả trang (meta description) 120–160 ký tự cho mọi trang trừ blog (có test); dùng `fitDesc()`.
- Code và chú thích viết tiếng Việt, gọn, như dev thật viết (không "vibecode").
- Commit: tiếng Việt, không email, không tên model. Kết thúc bằng 2 dòng:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` và dòng `Claude-Session: …` của phiên.

## Quyết định đã chốt (không làm ngược lại)
- Mọi thứ miễn phí; không dùng Claude API.
- **Không bịa số liệu.** Không bịa câu hỏi/cấu trúc đề thi. Chưa có nguồn thì để trống/null và ghi rõ.
- Không tự đề xuất AI viết nháp bài. Ngoại lệ chủ web chốt 19/12: lệnh "viết bài" qua bot Zalo (`worker/zalo.js`)
  → `viet-nhap.yml` (Gemini/Groq) với `dang_luon`: đạt `checkDraft` thì đẩy thẳng main, bot nhắn link bài.
- Bảo mật: không nhập mật khẩu hộ (chủ web tự đăng nhập); không xin/dán secret, token, private key trong chat;
  secret để ở Cloudflare (Worker nuoixe → Settings → Variables and Secrets) hoặc GitHub Secrets.
  CMS/công cụ đòi kết nối GitHub hoặc token → hỏi trước.
- Không sao chép thiết kế VnExpress.
- Giữ nút "Hỏi trợ lý"; khung trợ lý không có dòng chữ nhỏ cuối khung (đã xoá theo yêu cầu).
- Tác giả bài: "Admin". Không có nút "Báo sai số liệu". Đầu trang chỉ có tiêu đề.
- Bài admin tự viết (tạo ở /admin → `tu_viet: true`) đăng thẳng, không qua bộ luật bài AI (`checkPost`), chỉ chặn
  thiếu tiêu đề và ô `{{khóa}}` sai (làm hỏng build). Bài AI viết nháp vẫn kiểm tra đủ.
- Giá xăng cào 1 lần/ngày lúc 15:05 giờ VN (`cap-nhat-xang.yml` + `worker/nhac-gio.js`).
- Đề thi A1/A từ 01/03/2027 (Thông tư 108/2026): 40 câu, 27 phút, đạt 36/40, không quy định điểm liệt.
  Số câu từng chương chưa công bố → tạm chia theo tỉ lệ bộ 250 câu (`provisional` trong gplx.model.js),
  trang ghi rõ là tạm. Ô tô, B1 giữ đề cũ + báo chờ đến khi đủ số liệu mọi hạng.

## Tính năng đã xong
- Công cụ: chi phí nuôi xe, trả góp, so sánh 2 xe, giá lăn bánh, tìm xe, xe điện hay xăng, phí sang tên,
  kiểm định khí thải, lệ phí thi bằng lái. Trang xe `/xe/<mã>` (giá, ăn xăng, xe cùng tầm giá).
- Tra cứu: giá xăng hôm nay (tự cập nhật từ Petrolimex), mức phạt xe máy / ô tô (NĐ 168 + sửa đổi NĐ 238),
  mốc quy định trên trang chủ (tự dò tin, cần ≥ 2 báo).
- Thi bằng lái: A1/A (250 câu), B1, ô tô B…DE (600 câu); học theo chương, trang từng câu, ôn câu sai,
  sa hình, mẹo nhớ, thi thử như thật, thi khi mất mạng (service worker), tự đổi đề theo ngày.
- Blog + 4 trang trụ cột (nuôi xe, trả góp, chọn xe, luật xe máy); số trong bài điền từ `{{khóa}}`.
- Trợ lý chat (Gemini/Groq, giới hạn lượt, Turnstile), 👍/👎.
- /admin (Cloudflare Access): soạn bài trực quan kiểu Word (`public/js/admin/soan.js`, lưu xuống vẫn là Markdown; tab "Mã" sửa thẳng Markdown), viết/sửa/xoá/khôi phục bài, ảnh, hẹn giờ đăng, kế hoạch bài, số liệu,
  lượt dùng công cụ + link 404, Search Console, trạng thái bản dựng và việc tự động.
- Bot Zalo (Zalo Bot Platform, `worker/zalo.js`): POST /api/zalo (header X-Bot-Api-Secret-Token), chỉ nghe ZALO_ADMIN_ID;
  secret Cloudflare: ZALO_BOT_TOKEN, ZALO_WEBHOOK_SECRET, ZALO_ADMIN_ID; nối webhook: mở /api/admin/zalo/ket-noi.
  Lệnh xem/quản lý + tin tự báo (giá xăng đổi, cào lỗi, bản dựng lỗi, web sập, bài hẹn giờ, mốc mới, tóm tắt 8:00) ở
  `worker/zalo-lenh.js`, gọi chức năng /admin qua `adminCall`; lệnh đổi web (đăng/hẹn/ẩn/dựng lại) phải trả lời "có".
- Vận hành: CI trình duyệt, canh web sập, sao lưu KV, Dependabot, IndexNow, nhắc giờ workflow từ cron Worker.
- Giao diện máy tính + điện thoại hoàn chỉnh, chế độ tối.

Đầu mỗi phiên, đọc PROGRESS.md. Cuối mỗi việc lớn, cập nhật PROGRESS.md.
