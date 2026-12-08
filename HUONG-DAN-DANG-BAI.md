# Hướng dẫn đăng bài blog

Viết bài bằng **Pages CMS**: một trang soạn bài miễn phí, đăng nhập bằng GitHub. Bấm Lưu là bài được ghi vào kho `LeeKhaa/nuoixe`, Cloudflare tự build lại site sau 1–2 phút. Không cần cài gì trên máy.

## 1. Đăng nhập lần đầu (làm một lần)

1. Mở https://app.pagescms.org và chọn đăng nhập bằng GitHub. Bạn tự gõ mật khẩu GitHub của mình.
2. Trang sẽ hỏi cài **GitHub App** của Pages CMS. Chọn tài khoản `LeeKhaa`, rồi chọn **Only select repositories** và tick `nuoixe`. Chỉ cấp quyền cho đúng kho này.
3. Tìm `nuoixe` trong danh sách và mở. Bên trái sẽ có mục **Bài viết**.

Lần sau chỉ cần mở app.pagescms.org, kho `nuoixe` nằm trong mục gần đây.

## 2. Viết bài mới

1. Vào **Bài viết** → **Viết bài mới**.
2. Điền form. Ô có dấu * là bắt buộc.

| Ô | Điền gì |
|---|---|
| Tên file | Đường dẫn bài, không dấu, nối bằng gạch ngang. Ví dụ `gia-xang-tang-thi-ton-them-bao-nhieu`. Bài sẽ ở `/blog/gia-xang-tang-thi-ton-them-bao-nhieu`. Đặt rồi thì đừng đổi. |
| Tiêu đề | 20–70 ký tự. |
| Mô tả ngắn | 80–170 ký tự. Dòng hiện dưới tiêu đề trên Google. |
| Bản nháp | Bài mới mặc định **bật**: chưa lên site. |
| Ngày đăng | Tự điền giờ hiện tại. |
| Ngày đọc lại | Để trống khi còn nháp. |
| Ngày sửa | Chỉ điền khi sửa bài đã đăng. |
| Chuyên mục | Chi phí, Trả góp hoặc Chọn xe. |
| Công cụ liên quan | Ô công cụ cuối bài. Có thể bỏ trống. |
| Xe nhắc trong bài | Chọn các xe bài có nói tới. |
| Tóm tắt nhanh | 1–2 câu trả lời thẳng câu hỏi của bài. |
| Hỏi đáp | Bấm thêm từng cặp câu hỏi, câu trả lời. |
| Nội dung | Thân bài. Xem mục 3. |

3. Bấm **Save**. Vì đang là nháp nên site chưa đổi gì.

## 3. Cách viết nội dung

- Mỗi phần mở đầu bằng **Heading 2**. Bài phải có ít nhất một Heading 2. Không dùng Heading 1 (tiêu đề bài đã là Heading 1).
- **Số liệu không gõ tay.** Dùng ô số trong ngoặc nhọn kép, ví dụ `{{vision.xang30}}`. Khi build, site tự thay bằng số mới nhất (giá xăng, giá xe…). Giá đổi thì bài tự đổi theo.
- Danh sách mọi ô số: mở trang **/bang-so-lieu** trên site (trang ẩn, không có trên Google). Chọn xe hoặc gõ tìm, bấm **Chép** rồi dán vào bài.
- Link sang trang khác trong site viết dạng `/xe/vision`, `/tra-gop-xe-may`. Link ra ngoài phải bắt đầu bằng `https://`.
- **Bảng:** nên bấm nút **Source** (góc ô Nội dung) để sửa bảng dạng chữ, giống các bài cũ:

```
| Mẫu xe | Tiền xăng/tháng |
|---|---:|
| {{vision.ten}} | {{vision.xang30}} |
```

`---:` là căn phải, dùng cho cột số.

## 4. Đăng bài

1. Đọc lại toàn bộ bài, kiểm tra từng con số trên trang /bang-so-lieu.
2. Điền **Ngày đọc lại** là hôm nay.
3. **Tắt** Bản nháp.
4. Bấm **Save**. Khoảng 1–2 phút sau bài có trên site, trong /blog và sitemap.

Sửa bài đã đăng cũng vậy: sửa, điền Ngày sửa, Save.

## 5. Khi bài bị lỗi

Mỗi lần Save, site được kiểm tra trước khi lên. Nếu bài sai, **build dừng lại và site vẫn giữ bản cũ**. Không có chuyện site bị hỏng vì một bài viết.

Cách xem lỗi:

1. Mở https://github.com/LeeKhaa/nuoixe/commits/main.
2. Lần lưu mới nhất có **dấu X đỏ** là bị lỗi. Bấm vào dấu X → dòng **Workers Builds: nuoixe** → **Details**.
3. Trong log tìm dòng **"Bài blog chưa đạt, chưa đăng được:"**. Bên dưới ghi rõ file và lỗi, ví dụ:

| Lỗi | Sửa |
|---|---|
| `Tiêu đề dài 82 ký tự, cần từ 20 đến 70 ký tự…` | Rút ngắn tiêu đề. |
| `không có ô số "{{visoin.xang30}}"` | Gõ sai tên ô. Chép lại từ /bang-so-lieu. |
| `chưa duyệt. Đọc kỹ bài rồi điền "Ngày đọc lại"…` | Điền Ngày đọc lại, hoặc bật lại Bản nháp. |
| `Bài cần ít nhất 1 mục lớn (dòng bắt đầu bằng ##)` | Thêm ít nhất một Heading 2 (trong Source là dòng `## …`). |
| `Trong bài không dùng tiêu đề cấp 1 (#)…` | Đổi Heading 1 thành Heading 2. |
| `Link "/xe/vison" trỏ tới trang không có trên web` | Sửa link cho đúng. |
| `Xe liên quan "…" không có trong danh sách xe` | Bỏ chọn xe đó trong Xe nhắc trong bài. |

4. Quay lại Pages CMS, sửa, Save lại. Dấu tích xanh là đã lên.

## 6. Lưu ý

- Pages CMS bản Free là đủ dùng. Không cần mua gói Pro.
- Không xoá hay đổi tên file bài đã đăng: link cũ trên Google sẽ hỏng.
- Muốn gỡ quyền: GitHub → Settings → Applications → Installed GitHub Apps → Pages CMS.
