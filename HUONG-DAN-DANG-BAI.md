# Hướng dẫn đăng bài blog

Viết bài bằng **Pages CMS**: một trang soạn bài miễn phí, đăng nhập bằng GitHub. Bấm Lưu là bài được ghi vào kho `LeeKhaa/nuoixe`, Cloudflare tự build lại site sau 1–2 phút. Không cần cài gì trên máy.

## 1. Đăng nhập lần đầu (làm một lần)

1. Mở https://app.pagescms.org và chọn đăng nhập bằng GitHub. Bạn tự gõ mật khẩu GitHub của mình.
2. Trang sẽ hỏi cài **GitHub App** của Pages CMS. Chọn tài khoản `LeeKhaa`, rồi chọn **Only select repositories** và tick `nuoixe`. Chỉ cấp quyền cho đúng kho này.
3. Tìm `nuoixe` trong danh sách và mở. Bên trái sẽ có mục **Bài viết**.

Lần sau chỉ cần mở app.pagescms.org, kho `nuoixe` nằm trong mục gần đây.

## 2. Viết bài mới

1. Vào **Bài viết** → **Viết bài mới**.
2. Điền **Tiêu đề** (20–70 ký tự) và **Nội dung**.
3. Bấm **Save**. Khoảng 1–2 phút sau bài có trên site.

Những thứ còn lại site tự làm:

- **Đường dẫn bài** lấy từ tiêu đề, tự bỏ dấu. Ví dụ "Giá xăng tăng thì tốn thêm bao nhiêu" → `/blog/gia-xang-tang-thi-ton-them-bao-nhieu`. Đăng rồi thì đừng đổi tiêu đề nhiều, đường dẫn giữ theo lúc tạo.
- **Mô tả trên Google** lấy từ đoạn mở đầu bài.
- **Chuyên mục** (Chi phí, Trả góp, Chọn xe) tự đoán theo chữ trong bài.
- **Ngày đăng** tự điền lúc tạo bài.

## 3. Cách viết nội dung

- **Đoạn mở đầu** (trước mục đầu tiên): 1–3 câu, ít nhất 80 ký tự, trả lời thẳng câu hỏi của bài. Đoạn này hiện trên Google.
- Chia bài thành các mục bằng **Heading 2**. Bài phải có ít nhất một mục. Không dùng Heading 1.
- **Số liệu không gõ tay.** Dùng ô số trong ngoặc nhọn kép, ví dụ `{{vision.xang30}}`. Site tự thay bằng số mới nhất (giá xăng, giá xe…), giá đổi thì bài tự đổi theo.
- Danh sách mọi ô số: trang **/bang-so-lieu** trên site (trang ẩn). Chọn xe hoặc gõ tìm, bấm **Chép** rồi dán vào bài.
- Link trong site viết dạng `/xe/vision`, `/tra-gop-xe-may`. Link ra ngoài bắt đầu bằng `https://`.
- **Bảng:** bấm nút **Source** (góc ô Nội dung) để sửa bảng dạng chữ:

```
| Mẫu xe | Tiền xăng/tháng |
|---|---:|
| {{vision.ten}} | {{vision.xang30}} |
```

`---:` là căn phải, dùng cho cột số.

## 4. Sửa bài đã đăng

Mở bài trong **Bài viết**, sửa, bấm **Save**.

## 5. Khi bài bị lỗi

Mỗi lần Save, site được kiểm tra trước khi lên. Nếu bài sai, **build dừng lại và site vẫn giữ bản cũ**. Không có chuyện site bị hỏng vì một bài viết.

Cách xem lỗi:

1. Mở https://github.com/LeeKhaa/nuoixe/commits/main.
2. Lần lưu mới nhất có **dấu X đỏ** là bị lỗi. Bấm vào dấu X → dòng **Workers Builds: nuoixe** → **Details**.
3. Trong log tìm dòng **"Bài blog chưa đạt, chưa đăng được:"**. Bên dưới ghi rõ file và lỗi, ví dụ:

| Lỗi | Sửa |
|---|---|
| `Tiêu đề dài 82 ký tự, cần từ 20 đến 70 ký tự…` | Rút ngắn tiêu đề. |
| `Đoạn mở đầu bài mới có 40 ký tự, cần ít nhất 80…` | Viết thêm 1–2 câu trước mục đầu tiên. |
| `không có ô số "{{visoin.xang30}}"` | Gõ sai tên ô. Chép lại từ /bang-so-lieu. |
| `Bài cần ít nhất 1 mục lớn (dòng bắt đầu bằng ##)` | Thêm ít nhất một Heading 2. |
| `Trong bài không dùng tiêu đề cấp 1 (#)…` | Đổi Heading 1 thành Heading 2. |
| `Link "/xe/vison" trỏ tới trang không có trên web` | Sửa link cho đúng. |

4. Quay lại Pages CMS, sửa, Save lại. Dấu tích xanh là đã lên.

## 6. Lưu ý

- Pages CMS bản Free là đủ dùng. Không cần mua gói Pro.
- Không xoá hay đổi tên file bài đã đăng: link cũ trên Google sẽ hỏng.
- Muốn gỡ quyền: GitHub → Settings → Applications → Installed GitHub Apps → Pages CMS.
