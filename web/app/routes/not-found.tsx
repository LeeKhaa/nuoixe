// Trang 404 (giống app/views/pages/404.html). Dựng sẵn ở /404, build chép thành dist/404.html.
// data-404: useToolPage đếm link hỏng.
import { useEffect } from 'react';
import type { ViewData } from '../types/page';
import { page } from '../lib/legacy';

export const loader = () => page.notFound().data as ViewData;

// Trang này phục vụ mọi đường dẫn hỏng (/abc, /xe/khong-co…). Đường dẫn dạng /xe/<mã> khớp route khác nên React
// hydrate sai: trước khi React chạy, đổi tạm địa chỉ thành /404 (khớp đúng route này), hydrate xong trả lại địa chỉ thật.
const HOLD = "window.__nx404=location.pathname+location.search+location.hash;history.replaceState(history.state,'','/404')";

const col = { display: 'flex', flexDirection: 'column', gap: 16 } as const;
const m0 = { margin: 0 };

export default function NotFound() {
  useEffect(() => {
    const w = window as Window & { __nx404?: string };
    if (w.__nx404) history.replaceState(history.state, '', w.__nx404);
  }, []);
  return (
    <section className="section" data-404>
      <script dangerouslySetInnerHTML={{ __html: HOLD }} />
      <div className="container container--text" style={col}>
        <h1 className="t-h1" style={m0}>Không tìm thấy trang</h1>
        <p className="t-body-lg muted" style={m0}>Đường dẫn này không có hoặc đã đổi. Bạn quay về trang chủ nhé.</p>
        <p style={m0}><a className="btn btn--primary" href="/">Về trang chủ</a></p>
      </div>
    </section>
  );
}
