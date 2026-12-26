// Bảng đường dẫn của bản React. Thêm trang: tạo routes/<tên>.tsx (loader + component), thêm 1 dòng ở đây
// và thêm đường dẫn vào app/routes.js (controller + 1 dòng; web/prerender.ts tự dựng sẵn mọi đường dẫn ở đó).
import { type RouteConfig, index, route } from '@react-router/dev/routes';
import { pages as hubs } from '../../app/models/cum.model.js';

export default [
  index('routes/home.tsx'),
  route('gioi-thieu', 'routes/gioi-thieu.tsx'),
  route('blog', 'routes/blog-list.tsx', { id: 'blog' }),
  route('blog/trang/:n', 'routes/blog-list.tsx', { id: 'blog-trang' }),
  route('blog/:slug', 'routes/blog-post.tsx'),
  route('lien-he', 'routes/lien-he.tsx'),
  route('chinh-sach-bao-mat', 'routes/bao-mat.tsx'),
  route('dieu-khoan', 'routes/dieu-khoan.tsx'),
  route('le-phi-thi-bang-lai', 'routes/le-phi-thi.tsx'),
  route('gia-xang', 'routes/gia-xang.tsx'),
  route('muc-phat-xe-may', 'routes/muc-phat.tsx', { id: 'muc-phat-xe-may' }),
  route('muc-phat-o-to', 'routes/muc-phat.tsx', { id: 'muc-phat-o-to' }),
  route('xe', 'routes/xe-list.tsx'),
  route('xe/:slug', 'routes/xe.tsx'),
  route('o-to', 'routes/oto-list.tsx'),
  route('o-to/hang/:hang', 'routes/oto-hang.tsx'),
  route('o-to/loai/:nhom', 'routes/oto-loai.tsx'),
  route('o-to/:slug', 'routes/oto.tsx'),
  route('kiem-dinh-khi-thai', 'routes/khi-thai.tsx'),
  route('phi-sang-ten-xe', 'routes/sang-ten.tsx'),
  route('xe-dien-hay-xe-xang', 'routes/xe-dien.tsx'),
  route('tim-xe', 'routes/tim-xe.tsx'),
  route('gia-lan-banh', 'routes/lan-banh.tsx'),
  route('gia-lan-banh-o-to', 'routes/lan-banh-oto.tsx'),
  route('tra-gop-o-to', 'routes/tra-gop-oto.tsx'),
  route('tim-o-to', 'routes/tim-oto.tsx'),
  route('chi-phi-nuoi-o-to', 'routes/chi-phi-oto.tsx'),
  route('so-sanh-o-to', 'routes/so-sanh-oto.tsx', { id: 'so-sanh-o-to' }),
  route('so-sanh-o-to/:cap', 'routes/so-sanh-oto.tsx', { id: 'so-sanh-o-to/cap' }),
  route('gia-lan-banh/:slug', 'routes/lan-banh-xe.tsx'),
  route('so-sanh-xe', 'routes/so-sanh.tsx'),
  route('chi-phi-nuoi-xe', 'routes/chi-phi.tsx'),
  route('tra-gop-xe-may', 'routes/tra-gop.tsx'),
  // Thi bằng lái: 1 trang gốc + mọi trang con của từng loại bằng
  ...['thi-bang-lai', 'thi-bang-lai-xe-may', 'thi-bang-lai-o-to', 'thi-bang-lai-mo-to-b1'].flatMap((b) => [
    route(b, 'routes/gplx.tsx', { id: b }),
    ...(b === 'thi-bang-lai' ? [] : [route(`${b}/:p`, 'routes/gplx.tsx', { id: `${b}/p` })]),
  ]),
  route('admin', 'routes/admin.tsx'),
  route('bang-so-lieu', 'routes/bang-so-lieu.tsx'),
  // Trang trụ cột chủ đề: khai từng đường dẫn (không dùng :hub, để đường dẫn lạ rơi vào 404)
  ...hubs().map((h: { path: string }) => route(h.path.slice(1), 'routes/cum.tsx', { id: `cum${h.path}` })),
  // Mọi đường dẫn không có: dựng sẵn 1 lần (/404) thành dist/404.html, Cloudflare trả cho link hỏng
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;

