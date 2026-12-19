// bao-mat. Loader = controller cũ, component = view.
import type { Route } from './+types/bao-mat';
import type { ViewData } from '../types/page';
import { legal } from '../lib/legacy';

export const loader = () => legal.baoMat().data as ViewData;

export default function BaoMat({ loaderData: d }: Route.ComponentProps) {
  return <>
    <div className="container text-page">
      <h1 className="pg-h1">Chính sách bảo mật</h1>
      <div className="prose">
        <p className="muted">Có hiệu lực từ {d.effective}.</p>
        {!d.ads && <><p className="t-body-lg">Tóm tắt: Cẩm Nang Xe Việt không có tài khoản, không có form thu thông tin, không đặt cookie theo dõi. Số bạn nhập vào công cụ nằm trên máy của bạn. Chỉ khi bạn tự gõ câu hỏi cho trợ lý, câu hỏi đó mới được gửi đi (xem mục <a href="#tro-ly">Trợ lý hỏi đáp</a>).</p></>}
        {d.ads && <><p className="t-body-lg">Tóm tắt: Cẩm Nang Xe Việt không có tài khoản và không có form thu thông tin. Số bạn nhập vào công cụ nằm trên máy của bạn. Web hiển thị quảng cáo của Google AdSense; Google và đối tác của Google dùng cookie để hiển thị và đo lường quảng cáo (xem mục <a href="#quang-cao">Quảng cáo và cookie</a>). Chỉ khi bạn tự gõ câu hỏi cho trợ lý, câu hỏi đó mới được gửi đi (xem mục <a href="#tro-ly">Trợ lý hỏi đáp</a>).</p></>}

        <h2>Số bạn nhập vào công cụ</h2>
        <p>Quãng đường, giá xăng, giá xe, lãi suất… được tính ngay trên trình duyệt của bạn, không gửi về máy chủ nào.</p>
        <ul>
          <li>Để lần sau mở lại vẫn còn, các số này được lưu trong bộ nhớ của trình duyệt (localStorage) trên chính máy bạn. Bấm <b>Đặt lại</b> trong công cụ để xóa.</li>
          <li>Các số cũng nằm trên địa chỉ trang (URL) để bạn chép link chia sẻ. Ai có link sẽ thấy đúng các số đó, nên đừng nhập thông tin riêng tư vào ô số.</li>
          <li>Lựa chọn giao diện sáng/tối cũng lưu trong trình duyệt.</li>
        </ul>

        <h2>Dữ liệu kỹ thuật khi bạn truy cập</h2>
        <p>Web chạy trên Cloudflare. Như mọi máy chủ web, Cloudflare nhận địa chỉ IP, loại trình duyệt và trang được mở để phục vụ trang và chống tấn công, theo <a href="https://www.cloudflare.com/privacypolicy/" rel="noopener" target="_blank">chính sách bảo mật của Cloudflare</a>. Cẩm Nang Xe Việt không dùng dữ liệu này để nhận diện bạn.</p>
        {d.analytics && <><p>Chúng tôi dùng Cloudflare Web Analytics để đếm lượt xem trang. Công cụ này không dùng cookie và không theo dõi bạn qua các trang web khác.</p></>}
        {!d.analytics && <><p>Hiện web chưa gắn công cụ thống kê nào. Nếu gắn, chúng tôi chỉ dùng loại không cookie (Cloudflare Web Analytics) và sẽ cập nhật trang này.</p></>}
        <p>Font chữ được lưu ngay trên web này, không tải từ Google hay bên thứ ba.</p>
        <h2>Trẻ em</h2>
        <p>Cẩm Nang Xe Việt dành cho người đọc nói chung và không cố ý thu thập thông tin của trẻ em dưới 16 tuổi.</p>

        {d.ads && <><h2 id="quang-cao">Quảng cáo và cookie</h2>
        <p>Để duy trì web miễn phí, Cẩm Nang Xe Việt hiển thị quảng cáo của <b>Google AdSense</b>. Quảng cáo luôn tách biệt với nội dung và không ảnh hưởng tới số liệu hay cách tính trong công cụ.</p>
        <ul>
          <li>Google, với tư cách nhà cung cấp bên thứ ba, sử dụng <b>cookie</b> (và công nghệ tương tự như mã nhận dạng quảng cáo) để phân phát quảng cáo dựa trên các lần bạn truy cập web này và các web khác trên Internet.</li>
          <li>Cookie quảng cáo của Google cho phép Google và các đối tác của Google hiển thị quảng cáo cho bạn dựa trên lượt truy cập của bạn tại web này và/hoặc các web khác. Các nhà cung cấp và mạng quảng cáo bên thứ ba khác cũng có thể dùng cookie để phân phát quảng cáo.</li>
          <li>Bạn có thể tắt quảng cáo được cá nhân hóa trong <a href="https://adssettings.google.com" rel="noopener" target="_blank">Cài đặt quảng cáo của Google</a>, hoặc tắt cookie của nhà cung cấp bên thứ ba dùng cho quảng cáo cá nhân hóa tại <a href="https://www.aboutads.info/choices/" rel="noopener" target="_blank">aboutads.info</a>.</li>
          <li>Tìm hiểu cách Google dùng dữ liệu khi bạn dùng web và ứng dụng của đối tác: <a href="https://policies.google.com/technologies/partner-sites" rel="noopener" target="_blank">policies.google.com/technologies/partner-sites</a>. Xem thêm <a href="https://policies.google.com/technologies/ads" rel="noopener" target="_blank">cách Google dùng cookie trong quảng cáo</a>.</li>
          <li>Bạn có thể chặn hoặc xóa cookie trong phần cài đặt của trình duyệt. Web và mọi công cụ tính vẫn dùng được bình thường; bạn vẫn thấy quảng cáo nhưng không được cá nhân hóa.</li>
          <li>Ở những khu vực luật yêu cầu (ví dụ Liên minh châu Âu, Vương quốc Anh, Thụy Sĩ), web sẽ hỏi bạn đồng ý trước khi dùng cookie quảng cáo.</li>
        </ul>
        </>}
        <h2 id="tro-ly">Trợ lý hỏi đáp</h2>
        <p>Trợ lý chỉ hoạt động khi bạn mở khung chat và gửi câu hỏi. Khi đó:</p>
        <ul>
          <li><b>Gửi đi những gì:</b> câu hỏi bạn gõ và tối đa 4 tin gần nhất trong cùng cuộc trò chuyện. Không gửi tên, email hay số bạn đã nhập ở các công cụ khác.</li>
          <li><b>Gửi tới ai:</b> máy chủ Cẩm Nang Xe Việt trên Cloudflare chuyển câu hỏi tới dịch vụ AI để soạn câu trả lời: Google Gemini, hoặc Groq khi Gemini bận. Chúng tôi dùng gói miễn phí của các dịch vụ này; theo điều khoản của họ, nội dung gửi qua gói miễn phí <b>có thể được họ xem và dùng để cải thiện sản phẩm</b>. Vì vậy đừng gõ họ tên, số điện thoại, số CCCD hay thông tin riêng tư vào khung chat.</li>
          <li><b>Chúng tôi lưu gì:</b> để trả lời nhanh, câu trả lời cho câu hỏi giống nhau được lưu tạm tối đa 1 ngày. Để giới hạn số lượt mỗi ngày, chúng tôi đếm lượt theo một mã băm của địa chỉ IP kèm ngày (không lưu IP gốc, mã đổi mỗi ngày), xóa sau 1 ngày. Chúng tôi không lưu IP cùng nội dung câu hỏi.</li>
          <li><b>Khi bạn bấm 👍 hoặc 👎:</b> chúng tôi đếm số lượt. Riêng 👎, câu hỏi và câu trả lời đó được lưu 90 ngày (không kèm IP) để sửa lỗi trợ lý.</li>
          <li>Có thể có bước kiểm tra chống bot của Cloudflare (Turnstile) khi gửi câu hỏi.</li>
        </ul>
        <p>Không dùng trợ lý thì không có gì được gửi đi; mọi công cụ tính vẫn chạy bình thường.</p>

        <h2>Liên kết ra ngoài</h2>
        <p>Các link nguồn (trang hãng xe, báo) dẫn sang trang web khác, có chính sách riêng của họ.</p>

        <h2>Khi có tính năng mới</h2>
        <p>Nếu sau này có tính năng mới cần gửi dữ liệu đi (ví dụ form để lại số điện thoại), chúng tôi sẽ cập nhật chính sách này trước khi bật, nói rõ thu gì, để làm gì, lưu bao lâu và xin đồng ý của bạn theo quy định pháp luật Việt Nam về bảo vệ dữ liệu cá nhân.</p>

        <h2>Liên hệ</h2>
        <p>Câu hỏi về chính sách này: xem trang <a href="/lien-he">Liên hệ</a>.</p>
      </div>
    </div>
  </>;
}
