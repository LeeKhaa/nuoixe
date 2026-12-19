// lien-he. Loader = controller cũ, component = view.
import type { Route } from './+types/lien-he';
import type { ViewData } from '../types/page';
import { legal } from '../lib/legacy';

export const loader = () => legal.lienHe().data as ViewData;

export default function LienHe({ loaderData: d }: Route.ComponentProps) {
  return <>
    <div className="container text-page">
      <h1 className="pg-h1">Liên hệ</h1>
      <div className="prose">
        <p className="t-body-lg">Thấy số liệu sai, công cụ tính chưa đúng, hay muốn có thêm mẫu xe? Hãy cho chúng tôi biết.</p>
        {d.contactEmail && <><p><a className="btn btn--primary" href={`mailto:${d.contactEmail}`}>Gửi email: {d.contactEmail}</a></p></>}
        {d.facebookUrl && <><p>Bạn cũng có thể nhắn tin cho trang <a href={d.facebookUrl} rel="noopener me" target="_blank">Facebook Cẩm Nang Xe Việt</a>, nơi chúng tôi chia sẻ bài viết mới và trả lời câu hỏi về xe.</p></>}
        {d.issuesUrl && <><p>Hoặc báo công khai trên <a href={`${d.issuesUrl}/new`} rel="noopener" target="_blank">GitHub</a> (cần tài khoản GitHub miễn phí; nội dung ở đó ai cũng xem được, đừng ghi thông tin cá nhân).</p></>}
        <p>Chúng tôi thường trả lời email trong 1–3 ngày làm việc. Email này cũng dùng cho đề nghị hợp tác, bản quyền nội dung và câu hỏi về <a href="/chinh-sach-bao-mat">Chính sách bảo mật</a>.</p>
        <h2>Khi báo số liệu sai</h2>
        <p>Để sửa nhanh, bạn gửi kèm:</p>
        <ul>
          <li>Trang có số sai (ví dụ: trang Honda Vision).</li>
          <li>Con số đúng theo bạn.</li>
          <li>Nguồn: link trang hãng, ảnh bảng giá hoặc giấy tờ xe.</li>
        </ul>
        <p>Chúng tôi chỉ đăng số có nguồn, nên nguồn giúp sửa được ngay.</p>
      </div>
    </div>
  </>;
}
