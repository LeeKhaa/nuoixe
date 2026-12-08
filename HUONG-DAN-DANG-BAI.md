# Hướng dẫn đăng bài blog

Viết bài bằng **Pages CMS**: một trang soạn bài miễn phí, đăng nhập bằng GitHub. Bấm Lưu là bài được ghi vào kho `LeeKhaa/nuoixe`, Cloudflare tự build lại site sau 1–2 phút. Không cần cài gì trên máy.

## 1. Đăng nhập lần đầu (làm một lần)

1. Mở https://app.pagescms.org và chọn đăng nhập bằng GitHub. Bạn tự gõ mật khẩu GitHub của mình.
2. Trang sẽ hỏi cài **GitHub App** của Pages CMS. Chọn tài khoản `LeeKhaa`, rồi chọn **Only select repositories** và tick `nuoixe`. Chỉ cấp quyền cho đúng kho này.
3. Tìm `nuoixe` trong danh sách và mở. Bên trái sẽ có mục **Bài viết**.

Lần sau chỉ cần mở app.pagescms.org, kho `nuoixe` nằm trong mục gần đây.

## 2. Đăng bài mới

1. Nhờ AI viết bài (dùng mẫu lệnh ở mục 3).
2. Vào **Bài viết** → **Viết bài mới**.
3. Dán tiêu đề vào ô **Tiêu đề** (20–70 ký tự).
4. Dán nguyên phần bài vào ô **Nội dung**. Giữ nguyên các dấu `##`, `**`, `|`: đó là định dạng của bài.
5. Bấm **Save**. Khoảng 1–2 phút sau bài có trên site.

Site tự làm phần còn lại:

- **Đường dẫn bài** lấy từ tiêu đề, tự bỏ dấu. Ví dụ "Giá xăng tăng thì tốn thêm bao nhiêu" → `/blog/gia-xang-tang-thi-ton-them-bao-nhieu`.
- **Mô tả trên Google** lấy từ đoạn mở đầu bài.
- **Chuyên mục** (Chi phí, Trả góp, Chọn xe) tự đoán theo chữ trong bài.
- **Ngày đăng** tự điền lúc tạo bài.
- AI hay thêm dòng `# Tiêu đề` ở đầu hoặc bọc cả bài trong khung ```` ```markdown ````: site tự bỏ, không cần xoá tay.

## 3. Nhờ AI viết bài

Site có sẵn một file hướng dẫn cho AI: **https://nuoixe.dieuphoixe.workers.dev/huong-dan-ai.md**. Cũng tải được bằng nút **Tải file hướng dẫn cho AI** ở trang /bang-so-lieu.

Trong file có:
- khuôn bài và văn phong;
- danh sách xe kèm mã xe;
- mọi ô số và ý nghĩa của từng ô;
- các bài đã đăng, để AI không viết trùng;
- các link trong site;
- một bài mẫu.

File tự cập nhật mỗi lần site build, nên luôn đúng giá và danh sách mới nhất.

Cách làm:
1. Tải file đó, mở ChatGPT, Gemini hoặc Claude, đính kèm file và gõ: `Viết bài theo file hướng dẫn. Chủ đề: <chủ đề>`
2. AI trả về **TIÊU ĐỀ** và **NỘI DUNG**. Dán tiêu đề vào ô Tiêu đề, dán phần nội dung vào ô Nội dung. Lỡ dán cả dòng "TIÊU ĐỀ:" hay "NỘI DUNG:" vào ô Nội dung cũng không sao, site tự bỏ.

**Trước khi đăng, kiểm tra lại số AI đưa ra.** AI hay đoán sai giá xe, giá xăng, mức ăn xăng. Cách chắc ăn nhất là thay số đó bằng ô số tra ở trang **/bang-so-lieu** (bấm **Chép** rồi dán), ví dụ `{{vision.xang30}}`. Site sẽ tự điền số mới nhất, giá đổi thì bài tự đổi theo. Nhớ xoá hết chữ [CẦN KIỂM TRA] trước khi Save.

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
| `Bài còn chữ [CẦN KIỂM TRA]…` | Kiểm tra số đó rồi xoá chữ [CẦN KIỂM TRA]. |
| `không có ô số "{{visoin.xang30}}"` | Gõ sai tên ô. Chép lại từ /bang-so-lieu. |
| `Bài cần ít nhất 1 mục lớn (dòng bắt đầu bằng ##)` | Thêm ít nhất một Heading 2. |
| `Trong bài không dùng tiêu đề cấp 1 (#)…` | Đổi Heading 1 thành Heading 2. |
| `Link "/xe/vison" trỏ tới trang không có trên web` | Sửa link cho đúng. |

4. Quay lại Pages CMS, sửa, Save lại. Dấu tích xanh là đã lên.

## 6. Lưu ý

- Pages CMS bản Free là đủ dùng. Không cần mua gói Pro.
- Không xoá hay đổi tên file bài đã đăng: link cũ trên Google sẽ hỏng.
- Muốn gỡ quyền: GitHub → Settings → Applications → Installed GitHub Apps → Pages CMS.
