// /gioi-thieu. Loader = controller (lấy số liệu từ model), component = view.
import { Fragment } from 'react';
import type { Route } from './+types/gioi-thieu';
import type { PageData } from '../types/page';
import { legal } from '../lib/legacy';

type Data = PageData & { carCount: number; hosts: string; host: string; faq: { q: string; a: string }[] };
export const loader = () => legal.gioiThieu().data as unknown as Data;

export default function GioiThieu({ loaderData: d }: Route.ComponentProps) {
  return (
    <div className="container text-page">
      <h1 className="pg-h1">Giới thiệu Cẩm Nang Xe Việt</h1>
      <div className="prose">
        <p className="t-body-lg">Cẩm Nang Xe Việt ({d.host}) giúp bạn biết trước một chiếc xe máy tốn bao nhiêu tiền mỗi tháng: tiền xăng, gửi xe, nhớt, bảo dưỡng, và tiền trả góp nếu mua góp. Ngoài các công cụ tính, web còn có bộ đề ôn thi bằng lái xe máy A1, A và <a href="/blog">blog</a> hướng dẫn mua, dùng và giữ xe. Miễn phí, không cần đăng ký.</p>

        <h2>Trên Cẩm Nang Xe Việt có gì</h2>
        <ul>
          <li><b>Công cụ tính</b>: <a href="/chi-phi-nuoi-xe">chi phí nuôi xe</a>, <a href="/tra-gop-xe-may">trả góp xe máy</a>, <a href="/gia-lan-banh">giá lăn bánh</a>, <a href="/tim-xe">tìm xe hợp với bạn</a>, <a href="/so-sanh-xe">so sánh 2 xe</a>, <a href="/xe-dien-hay-xe-xang">xe điện hay xe xăng</a>, <a href="/phi-sang-ten-xe">phí sang tên xe cũ</a>.</li>
          <li><b>Ô tô</b>: <a href="/o-to">bảng giá và thông số</a>, <a href="/tim-o-to">tìm ô tô hợp với bạn</a>, <a href="/gia-lan-banh-o-to">giá lăn bánh</a>, <a href="/tra-gop-o-to">trả góp</a>, <a href="/chi-phi-nuoi-o-to">chi phí nuôi</a>, <a href="/so-sanh-o-to">so sánh 2 xe</a>.</li>
          <li><b>Tra cứu</b>: <a href="/gia-xang">giá xăng, dầu hôm nay</a>, <a href="/muc-phat-xe-may">mức phạt xe máy</a>, <a href="/muc-phat-o-to">mức phạt ô tô</a>, <a href="/xe">giá và mức ăn xăng các mẫu xe</a>, <a href="/kiem-dinh-khi-thai">kiểm định khí thải</a>.</li>
          <li><b>Thi bằng lái</b>: ôn và thi thử <a href="/thi-bang-lai-xe-may">bằng lái xe máy A1, A</a>, <a href="/thi-bang-lai-mo-to-b1">mô tô B1</a>, <a href="/thi-bang-lai-o-to">ô tô</a>; thi được cả khi mất mạng.</li>
          <li><b><a href="/blog">Blog</a></b>: hướng dẫn mua xe, bảo dưỡng, luật giao thông, có nguồn và ngày cập nhật.</li>
        </ul>

        <h2>Ai làm Cẩm Nang Xe Việt</h2>
        <p>{d.site.owner && `Cẩm Nang Xe Việt do ${d.site.owner} xây dựng và biên tập. `}Đây là dự án độc lập của người đi xe máy hằng ngày ở Việt Nam, bắt đầu từ năm 2026, với một mục tiêu: trả lời bằng con số rõ ràng những câu hỏi tiền nong quanh chiếc xe máy, có nguồn để bạn tự kiểm lại.</p>
        <p>Mỗi bài viết và trang số liệu đều ghi nguồn (trang hãng, văn bản luật, báo uy tín) và ngày cập nhật. Thấy chỗ nào sai, bạn báo qua trang <a href="/lien-he">Liên hệ</a>; chúng tôi sửa khi có nguồn.</p>
        {d.site.facebookUrl && <p>Theo dõi bài viết mới trên trang <a href={d.site.facebookUrl} rel="noopener me" target="_blank">Facebook Cẩm Nang Xe Việt</a>.</p>}

        <h2 id="so-lieu">Số liệu lấy từ đâu</h2>
        <p>Giá đề xuất, mức ăn xăng và dung tích bình của {d.carCount} mẫu xe được tra từ trang chính thức của hãng và báo uy tín ({d.hosts}). Số liệu xe cập nhật lần cuối ngày {d.dataUpdated}.</p>
        <p>Số nào chưa tìm được nguồn thì để trống, không ước chừng. Xe nào thiếu số liệu thì chưa có trang riêng.</p>

        <h2>Cách tính</h2>
        <ul>
          <li><b>Tiền xăng</b> = km mỗi tháng × mức ăn xăng (L/100 km) ÷ 100 × giá xăng.</li>
          <li><b>Mức ăn xăng</b> là số hãng đo trong điều kiện chuẩn, nên thực tế thường khác. Honda đo một số xe mới theo cách mới (UDC) cho ra số cao hơn cách cũ; trang có ghi chú khi gặp trường hợp này.</li>
          <li><b>Trả góp lãi giảm dần</b>: tiền trả đều mỗi tháng = P × r ÷ (1 − (1 + r)<sup>−n</sup>). <b>Lãi phẳng</b>: P ÷ n + P × r.</li>
          <li><b>Lãi suất thật</b> là mức lãi giảm dần tương đương, sau khi trừ các khoản trả lúc ký (bảo hiểm khoản vay, phí hồ sơ) khỏi số tiền vay và cộng phí thu hộ vào mỗi kỳ.</li>
        </ul>
        <p>Kết quả là số tham khảo. Giá ở cửa hàng, hợp đồng trả góp và mức ăn xăng thực tế có thể khác.</p>

        <h2>Độc lập</h2>
        <p>Cẩm Nang Xe Việt là dự án cá nhân, không thuộc hãng xe, cửa hàng hay công ty tài chính nào. Nếu sau này có liên kết tiếp thị, liên kết đó sẽ được ghi nhãn rõ và không ảnh hưởng tới con số (xem <a href="/dieu-khoan#lien-ket-tiep-thi">Điều khoản</a>).</p>
        {d.site.adsenseClient && <p>Web hiển thị quảng cáo của Google AdSense để trang trải chi phí và giữ mọi công cụ miễn phí. Quảng cáo tách khỏi nội dung và không ảnh hưởng tới số liệu (xem <a href="/chinh-sach-bao-mat#quang-cao">Chính sách bảo mật</a>).</p>}

        <h2 id="hoi-dap">Câu hỏi thường gặp về Cẩm Nang Xe Việt</h2>
        {d.faq.map((f) => <Fragment key={f.q}><h3>{f.q}</h3><p>{f.a}</p></Fragment>)}
      </div>
    </div>
  );
}
