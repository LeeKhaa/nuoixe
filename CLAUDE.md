# Cẩm Nang Xe Việt (repo nuoixe)

Web tiếng Việt https://camnangxeviet.com về xe máy và ô tô: công cụ tính chi phí nuôi xe, trả góp, giá lăn bánh, so sánh xe,
tra cứu (giá xăng, mức phạt, kiểm định khí thải), thi thử bằng lái A1/A/B1/B…E, blog. Repo: github.com/LeeKhaa/nuoixe.
Trả lời chủ web bằng tiếng Việt. Xem thêm README.md (chi tiết dữ liệu, blog), PLAN.md (kế hoạch gốc).

## Stack
- Node 22 (`.nvmrc`), ES modules. Giao diện: React Router 8 + TypeScript (`web/`), mọi trang dựng sẵn HTML.
  Phụ thuộc chính: react, react-router, vite, marked, yaml.
- Trang tĩnh dựng sẵn vào `dist/` + Cloudflare Worker (`worker/`) cho API và trang /admin.
- Cloudflare: KV `CHAT_KV`, Durable Object `SO_LIEU` (đếm lượt dùng), cron `*/5 * * * *` (gói miễn phí tối đa 5 cron).
- AI trợ lý chat: Gemini/Groq (miễn phí), chỉ gọi qua `app/services/ai.service.js`.

## Cấu trúc
```
app/routes.js            mọi URL → controller (thêm trang: controller trả {data} → 1 dòng ở đây + route React)
app/controllers/         gom dữ liệu cho trang (loader React gọi qua web/app/lib/legacy.ts); shared.js: meta(), fitDesc…
app/models/              công thức + dữ liệu (không biết giao diện). gplx.model.js: quy tắc đề thi theo ngày, theo hạng
data/*.json              số liệu (xe, xăng, phạt, đề thi, mốc quy định…). Mỗi số có nguồn + ngày tra
content/blog/*.md        bài blog (chủ web viết); content/cum/*.md trang trụ cột chủ đề
design/tokens.json       màu/chữ/khoảng cách → build sinh dist/css/tokens.css
public/css               components.css (design system), main.css (trang), mobile.css (≤ 899px)
public/js                JS trình duyệt còn lại: chat.js (trợ lý)
worker/                  index.js (cửa vào), admin*.js (admin-log.js: nhật ký, dò link), nhac-gio.js (nhắc chạy workflow), sao-luu.js, so-lieu.js
scripts/                 build.js, serve.js, kiem-seo.js, kiem-trinh-duyet.mjs, cap-nhat-*.js, doi-ngay.js
                         (trang hãng chặn máy chủ: workflow tay "Dò trang hãng xe" tải HTML về nhánh do/trang-hang)
tests/                   node:test (~350 test)
.github/workflows/       ci.yml + việc tự động (giá xăng, giá xe, mốc quy định, dựng lại ngày đổi, IndexNow…)
```

## Giao diện React (`web/`)
React Router 8 (chế độ framework) + TypeScript. Mọi trang prerender ra HTML. `npm run build` (scripts/build.js): CSS,
sitemap, RSS, dữ liệu /admin, kiểm bài… vào `dist/`, rồi dựng `web/` và chép HTML + /assets vào (scripts/gop-react.js).
`NO_REACT=1` bỏ bước React (không ra HTML).
CSP nằm trong `<meta>` từng trang (React nhúng dữ liệu riêng từng trang), header chỉ còn frame-ancestors.
`?v=` của /css, /js do React gắn lúc dựng (lib/asset.ts, VITE_ASSET_V), không sửa HTML sau dựng (lệch hydrate).
```
web/react-router.config.ts  prerender danh sách trang
web/app/routes.ts           bảng đường dẫn React (thêm trang: 1 dòng; web/prerender.ts dựng mọi URL của app/routes.js)
web/app/root.tsx            khung HTML chung (head, header, footer, trợ lý)
web/app/routes/*.tsx        mỗi trang: loader (= controller, gọi model) + component (= view)
web/app/components/layout/  SiteHeader, SiteFooter, DocumentHead, ChatWidget…
web/app/hooks/              hành vi giao diện (menu ☰, thả xuống, đếm lượt dùng…)
web/app/lib/legacy.ts       cầu nối tới controller/model cũ (app/), chỉ chạy lúc build
web/app/types/              kiểu dữ liệu dùng chung
web/app/admin/              /admin: lib.ts (api, toast, chặn rời trang), ui.tsx, status.tsx, soan.js (Markdown ↔ khung soạn),
                            screens/*.tsx (mỗi màn một tệp, tải khi mở)
```
- `npm run web:build`, `npm run web:typecheck`. Test nội dung trang đọc `dist/` sau khi gộp (tests/build.test.js).
- Không dùng Tailwind (đã có tokens.json + CSS). DOM do React quản (không có JS trang riêng).
- Mọi trang đã là React (bản Mustache cũ đã xoá): trang tĩnh, blog, 4 trang trụ cột, giá xăng, mức phạt, /xe, /xe/<mã> và mọi công cụ
  (chi phí, trả góp, so sánh, lăn bánh, tìm xe, xe điện, sang tên, khí thải). Hành vi chung của công cụ (đếm lượt dùng,
  thanh kết quả điện thoại, gập nguồn) ở hooks/useToolPage.ts, components/tool/. Thi bằng lái (~900 trang):
  1 route `routes/gplx.tsx` tìm trang trong app/routes.js rồi chọn giao diện ở components/gplx/; tiến độ lưu máy
  ở lib/gplx-store.ts (cùng khóa bản cũ), thi khi mất mạng ở hooks/useOffline.ts. /admin: React hết (routes/admin.tsx,
  hooks/useAdmin.ts điều hướng #/…, web/app/admin/screens/*), chỉ chạy trên trình duyệt, gọi /api/admin/* của Worker;
  trình soạn import thẳng app/models/blog.rules.js (không còn /js/models, /js/vendor/marked.js, importmap).
  404: routes/not-found.tsx (route `*`, dựng ở /404 → dist/404.html; trang trụ cột khai từng đường dẫn, không dùng
  :hub). Worker không đổi (chỉ /api/*).
- Trang controller cũ chưa khai kiểu: loader trả `ViewData` (types/page.ts), khai kiểu cục bộ khi dùng.

## Chạy, kiểm tra, deploy
```bash
npm ci
npm run build                         # ~1310 trang (React) + 404 vào dist/
npm run dev                           # build + http://localhost:8080
npm test                              # toàn bộ test (tự build)
node scripts/kiem-seo.js              # P0/P1 phải = 0
node scripts/kiem-trinh-duyet.mjs     # ~100 trang điện thoại 390/360 + máy tính + 3 luồng (~50 s): tràn, vùng chạm, cỡ chữ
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
- CSP chặt (meta từng trang, mã băm script trong trang). Asset `/css`, `/js` gắn `?v=<hash>`, `/assets` có băm trong tên; cache 1 năm.
- Font `font-display: optional` + preload tất cả font: cố ý, giữ nguyên.
- Desktop-first, "giao diện chuẩn phần mềm". Khung 1200px mọi trang. Mobile: lớp riêng `mobile.css`
  (`media="(max-width: 899px)"`), `--header-h` 56px, vùng chạm ≥ 40–44px, ô nhập 16px (iOS không zoom).
- Khóa cuộn khi mở menu ☰ chỉ đặt trên `<html>` (đặt trên body làm mất nút ✕ trên iPhone).
- Mô tả trang (meta description) 120–160 ký tự cho mọi trang trừ blog (có test); dùng `fitDesc()`.
- Code và chú thích viết tiếng Việt, gọn, như dev thật viết (không "vibecode").
- Commit: tiếng Việt, không email, không tên model. Kết thúc bằng 2 dòng:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` và dòng `Claude-Session: …` của phiên.

## Mốc quay lại
- Trước giai đoạn 7 (chuẩn hoá giao diện điện thoại, 24/12/2026): commit `bc4a1a3`. Chủ web không ưng bản giai đoạn 7 →
  `git revert --no-edit bc4a1a3..<commit cuối GĐ7>` rồi đẩy main (giữ lịch sử, các commit bot/bài viết xen giữa vẫn còn).

## Quyết định đã chốt (không làm ngược lại)
- Mọi thứ miễn phí; không dùng Claude API.
- **Không bịa số liệu.** Không bịa câu hỏi/cấu trúc đề thi. Chưa có nguồn thì để trống/null và ghi rõ.
- Không tự đề xuất AI viết nháp bài. Ngoại lệ chủ web chốt 19/12: lệnh "viết bài" qua bot Zalo (`worker/zalo.js`)
  → `viet-nhap.yml` (Gemini/Groq) với `dang_luon`: đạt `checkDraft` thì đẩy thẳng main, bot nhắn link bài.
  Chủ web chốt 23/12: nút "Giao bot" ở Kế hoạch bài (`worker/bot-viec.js`, cron 5 phút, ≤ 5 việc/ngày) → viết bài mới
  hoặc thêm đoạn cho bài cũ (`scripts/sua-bai.js`) vào nhánh `nhap/…`, luôn để nháp; bot Zalo nhắn link #/duyet/<số>,
  chủ web trả lời "duyệt <số>" / "từ chối <số>" (hoặc bấm ở /admin).
  Chủ web chốt 23/12: Giao bot mặc định "Quy trình chuẩn SEO" = xếp vào `seo/giao-bot.json`, lượt viết theo lịch
  (dang-bai.md Bước 0b) làm đủ quy trình, đẩy nhánh nháp, ghi trạng thái lại; duyệt thì web gộp cả nhánh. "Viết nhanh" = Gemini/Groq. Chữ hiển thị dùng "bot", không ghi "AI".
- Bảo mật: không nhập mật khẩu hộ (chủ web tự đăng nhập); không xin/dán secret, token, private key trong chat;
  secret để ở Cloudflare (Worker nuoixe → Settings → Variables and Secrets) hoặc GitHub Secrets.
  CMS/công cụ đòi kết nối GitHub hoặc token → hỏi trước.
- Không sao chép thiết kế VnExpress. Ngoại lệ chủ web chốt 25/12: chân trang máy tính theo bố cục chân trang VnExpress (tầng link + dải logo, pháp lý, email, theo dõi; không có tầng cuối); điện thoại giữ chân trang cũ.
- Ô tô (chủ web chốt 25/12): giá lấy trang chính hãng trước; hãng chặn máy chủ thì lấy trang đại lý ủy quyền
  (không dùng trình duyệt để vượt chặn bot). Các đại lý chênh nhau → lấy giá thấp nhất, ghi link đại lý đó + ngày tra,
  trang ghi rõ "giá thấp nhất trong các đại lý đã tra". Không lấy giá báo/trang rao bán (oto.com.vn, bonbanh…).
- /admin là React hết (chủ web chốt 23/12, đổi quyết định 21/12). Giữ nguyên lớp CSS ad-* (public/css/admin.css) và API Worker.
- Giữ nút "Hỏi trợ lý"; khung trợ lý không có dòng chữ nhỏ cuối khung (đã xoá theo yêu cầu).
- Tác giả bài: "Admin". Không có nút "Báo sai số liệu". Đầu trang chỉ có tiêu đề.
- Bài admin tự viết (tạo ở /admin → `tu_viet: true`) đăng thẳng, không qua bộ luật bài AI (`checkPost`), chỉ chặn
  thiếu tiêu đề và ô `{{khóa}}` sai (làm hỏng build). Bài AI viết nháp vẫn kiểm tra đủ.
- Giá xăng cào 1 lần/ngày lúc 15:05 giờ VN (`cap-nhat-xang.yml` + `worker/nhac-gio.js`).
- Đề thi A1/A từ 01/03/2027 (Thông tư 108/2026): 40 câu, 27 phút, đạt 36/40, không quy định điểm liệt.
  Số câu từng chương chưa công bố → tạm chia theo tỉ lệ bộ 250 câu (`provisional` trong gplx.model.js),
  trang ghi rõ là tạm. Ô tô: hạng B đổi đề mới (50 câu, 33 phút, đạt 45, chương chia tạm) vì đã có số liệu;
  hạng ô tô khác và B1 giữ đề cũ + báo chờ (ruleFor xét theo từng hạng).

## Tính năng đã xong
- Công cụ: chi phí nuôi xe, trả góp, so sánh 2 xe, giá lăn bánh, tìm xe, xe điện hay xăng (kèm bảng giá + cấu hình xe máy điện
  Yamaha, Yadea; Yadea đọc từ yadea.com.vn mỗi thứ Hai bằng `scripts/cap-nhat-xe-dien.js`, Wh/km chỉ khi hãng ghi), phí sang tên,
  kiểm định khí thải, lệ phí thi bằng lái. Trang xe `/xe/<mã>` (giá, ăn xăng, xe cùng tầm giá).
- Ô tô: /o-to (194 mẫu, 20 hãng, data/o-to.json, src = chỉ số nguồn của hãng), /o-to/<mã> (giá, lăn bánh, ảnh, thông số),
  /o-to/hang/<hãng>, /o-to/loai/<nhóm> (theo nhu cầu, khai ở `NHOM` trong oto-loc.model.js), /gia-lan-banh-o-to, /tra-gop-o-to,
  /chi-phi-nuoi-o-to, /tim-o-to (chung bộ lọc nhu cầu với /tim-xe: timxe.model.js xét từng phiên bản, timxe.data.js gom dữ liệu,
  `components/tool/Finder.tsx`; thiếu số liệu thì để danh sách riêng, không loại), /so-sanh-o-to (đổi xe thì tải tệp .data dựng sẵn của /o-to/<mã>), /so-sanh-o-to/<a>-vs-<b> (cặp ở data/o-to-so-sanh.json).
  Thông số chép tay (nguồn tự động không có hoặc là đời cũ): data/o-to-thong-so-tay.json. Worker không được import o-to-thong-so.json (gần 2 MB). Việc tự động:
  `cap-nhat-gia-o-to.yml` (thứ Ba: giá còn trên trang nguồn → làm mới ngày tra; giá từng thấy mà mất → Issue; Honda tự ghi giá;
  nhớ giá đã thấy ở data/o-to-gia-kiem.json), `cap-nhat-thong-so-o-to.yml` (ngày 3: thông số VnExpress V-Car → data/o-to-thong-so.json),
  `tai-anh-o-to.yml` (ngày 5: ảnh xoay 360° theo màu Honda/Kia/MG, còn lại ảnh V-Car → public/img/o-to + data/o-to-anh.json,
  cần sharp, chỉ chạy trên GitHub). /admin Nội dung → Ô tô (`ContentOto.tsx`, `worker/admin-oto.js`, dữ liệu dựng sẵn dist/admin/o-to.json): thêm/sửa/xoá mẫu, hãng + nguồn, cặp so sánh.
- Tra cứu: giá xăng hôm nay (tự cập nhật từ Petrolimex), mức phạt xe máy / ô tô (NĐ 168 + sửa đổi NĐ 238),
  mốc quy định trên trang chủ (tự dò tin, cần ≥ 2 báo).
- Thi bằng lái: A1/A (250 câu), B1, ô tô B…DE (600 câu); học theo chương, trang từng câu, ôn câu sai,
  sa hình, mẹo nhớ, thi thử như thật, thi khi mất mạng (service worker), tự đổi đề theo ngày.
- Blog + 4 trang trụ cột (nuôi xe, trả góp, chọn xe, luật xe máy); số trong bài điền từ `{{khóa}}`.
- Trợ lý chat (Gemini/Groq, giới hạn lượt, Turnstile), 👍/👎. Công cụ xe máy ở app/models/chat.tools.js, ô tô ở chat.oto.js.
- Ghi chú, nguồn, cách tính trên trang (trừ blog) gom vào một nút gập `SrcFold` / `Sources`, không để dòng chữ nhỏ rải rác.
- /admin (Cloudflare Access): soạn bài trực quan kiểu Word (`web/app/admin/screens/Editor.tsx` + `soan.js`, lưu xuống vẫn là Markdown; tab "Mã" sửa thẳng Markdown), viết/sửa/xoá/khôi phục bài, ảnh, hẹn giờ đăng, kế hoạch bài, số liệu,
  lượt dùng công cụ + link 404, Search Console, trạng thái bản dựng và việc tự động; Việc cần xử lý (gom lỗi ở Tổng quan),
  sửa nhanh giá (#/so-lieu?sua=xang|<mã xe>), Kiểm bài cũ (> 6 tháng, số tiền gõ tay, link hỏng), Nhật ký (commit theo nguồn:
  trang quản trị, bot Zalo, AI, việc tự động, Claude), Sổ tay vận hành (#/so-tay: tự chạy web không cần Claude).
  Nội dung (#/noi-dung, `worker/admin-noidung.js`): thêm/sửa xe (data/xe.json, bắt buộc link nguồn), sửa 4 trang trụ cột
  (content/cum, kiểm ô số theo `hubNumbers` trong meta.json), mốc quy định (sửa tay = đã duyệt), thêm/sửa/xoá dòng mức phạt
  (chỉ viết lại khối items, mỗi dòng một lỗi).
  Bảng theo dõi việc tự động (#/viec?wf=<tệp.yml>, #/viec/<mã lần chạy>, `worker/admin-actions.js`; ở Kế hoạch bài: bấm Giao bot hoặc ô Bot mở bảng theo dõi tại chỗ, bot nhận việc ngay): giống tab Actions
  (lần chạy, job, bước, nhật ký, chạy lại / huỷ), không có trên menu, mở khi bấm việc ở Tổng quan hoặc việc giao bot.
- Bot Zalo (Zalo Bot Platform, `worker/zalo.js`): POST /api/zalo (header X-Bot-Api-Secret-Token), chỉ nghe ZALO_ADMIN_ID;
  secret Cloudflare: ZALO_BOT_TOKEN, ZALO_WEBHOOK_SECRET, ZALO_ADMIN_ID; nối webhook: mở /api/admin/zalo/ket-noi.
  Lệnh xem/quản lý + tin tự báo (giá xăng đổi, cào lỗi, bản dựng lỗi, web sập, bài hẹn giờ, mốc mới, tóm tắt 8:00) ở
  `worker/zalo-lenh.js`, gọi chức năng /admin qua `adminCall`; lệnh đổi web (đăng/hẹn/ẩn/dựng lại) phải trả lời "có".
- Vận hành: CI trình duyệt, canh web sập, sao lưu KV, Dependabot, IndexNow, nhắc giờ workflow từ cron Worker.
- Giao diện máy tính + điện thoại hoàn chỉnh; mặc định nền sáng (chỉ tối khi máy đã lưu chọn `dark`).

Đầu mỗi phiên, đọc PROGRESS.md. Cuối mỗi việc lớn, cập nhật PROGRESS.md.
