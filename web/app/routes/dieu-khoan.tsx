// dieu-khoan. Loader = controller cũ, component = view.
import type { Route } from './+types/dieu-khoan';
import type { ViewData } from '../types/page';
import { legal } from '../lib/legacy';

export const loader = () => legal.dieuKhoan().data as ViewData;

export default function DieuKhoan({ loaderData: d }: Route.ComponentProps) {
  return <>
    <div className="container text-page">
      <h1 className="pg-h1">Điều khoản sử dụng</h1>
      <div className="prose">
        <p className="muted">Có hiệu lực từ {d.effective}.</p>
        <p className="t-body-lg">Dùng Cẩm Nang Xe Việt nghĩa là bạn đồng ý với các điều dưới đây.</p>

        <h2>Số liệu chỉ để tham khảo</h2>
        <ul>
          <li>Giá xe là giá hãng đề xuất tại ngày tra, chưa gồm lệ phí trước bạ, biển số. Giá ở cửa hàng có thể khác.</li>
          <li>Mức ăn xăng là số hãng công bố trong điều kiện đo chuẩn; thực tế phụ thuộc cách chạy, tải, đường và tình trạng xe.</li>
          <li>Kết quả trả góp là số tính theo công thức; hợp đồng thật có thể khác. Hãy đọc kỹ hợp đồng và hỏi rõ mọi khoản phí trước khi ký.</li>
        </ul>

        <h2>Không phải lời khuyên tài chính</h2>
        <p>Cẩm Nang Xe Việt không cho vay, không môi giới vay và không khuyên bạn nên mua xe nào hay vay ở đâu. Quyết định mua và vay là của bạn.</p>

        <h2>Giới hạn trách nhiệm</h2>
        <p>Chúng tôi cố gắng giữ số liệu đúng và có nguồn, nhưng không bảo đảm số liệu luôn đầy đủ, chính xác hay mới nhất. Cẩm Nang Xe Việt không chịu trách nhiệm về thiệt hại phát sinh từ việc dựa vào số liệu trên web.</p>

        <h2 id="lien-ket-tiep-thi">Liên kết tiếp thị</h2>
        <p>Hiện Cẩm Nang Xe Việt chưa có liên kết tiếp thị nào. Nếu sau này có (ví dụ link mua phụ tùng, bảo hiểm xe), mỗi liên kết sẽ có nhãn <b>"Liên kết tiếp thị"</b>. Khi bạn mua qua liên kết đó, chúng tôi có thể nhận hoa hồng; bạn không phải trả thêm. Liên kết tiếp thị không làm thay đổi con số hay cách tính trong công cụ.</p>

        {d.ads && <><h2 id="quang-cao">Quảng cáo</h2>
        <p>Web hiển thị quảng cáo của Google AdSense để duy trì miễn phí. Quảng cáo do Google chọn và hiển thị, được tách khỏi nội dung; Cẩm Nang Xe Việt không bảo đảm cho sản phẩm hay dịch vụ trong quảng cáo. Cách Google dùng cookie cho quảng cáo: xem <a href="/chinh-sach-bao-mat#quang-cao">Chính sách bảo mật</a>.</p>
        </>}
        <h2>Bản quyền nội dung</h2>
        <p>Bài viết, bảng số liệu và công cụ trên web do Cẩm Nang Xe Việt biên soạn. Bạn được trích dẫn ngắn kèm link về trang gốc; không sao chép toàn bộ bài để đăng lại. Ảnh minh họa lấy từ Wikimedia Commons theo giấy phép tự do, ghi công tác giả ngay dưới ảnh.</p>

        <h2>Nhãn hiệu</h2>
        <p>Tên và nhãn hiệu xe (Honda, Yamaha và các mẫu xe) thuộc về chủ sở hữu. Cẩm Nang Xe Việt không liên kết với các hãng này.</p>

        <h2>Thay đổi điều khoản</h2>
        <p>Điều khoản có thể được cập nhật; ngày hiệu lực ghi ở đầu trang. Thắc mắc: xem trang <a href="/lien-he">Liên hệ</a>.</p>
      </div>
    </div>
  </>;
}
