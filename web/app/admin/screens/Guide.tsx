// Màn Sổ tay vận hành: hướng dẫn từng bước để tự chạy web mà không cần Claude hay lập trình viên.
// Chữ tĩnh, viết cho chủ web. #/so-tay?muc=<id> mở thẳng một mục.
import { useEffect, type ReactNode } from 'react';
import type { ScreenProps } from '../lib';
import { Head } from '../ui';

const CF = 'Cloudflare → Workers & Pages → nuoixe → Settings → Variables and Secrets';
type Item = { id: string; t: string; when: string; body: ReactNode };
const A = ({ href, children }: { href: string; children: ReactNode }) => (href.startsWith('#') ? <a href={href}>{children}</a> : <a href={href} target="_blank" rel="noopener">{children} ↗</a>);

const ITEMS: Item[] = [
  { id: 'hang-ngay', t: 'Việc hằng ngày (5 phút)', when: 'Mỗi sáng', body: <ol>
    <li>Mở <A href="#/">Tổng quan</A>, xem khung <b>Việc cần xử lý</b>. Không có gì là web chạy bình thường.</li>
    <li>Có dòng đỏ thì bấm nút bên cạnh, làm theo mục tương ứng trong sổ tay này.</li>
    <li>Bot Zalo gửi tóm tắt lúc 8:00 (bật bằng lệnh <code>bật tóm tắt</code>) và tự báo khi giá xăng đổi, bản dựng lỗi, web sập.</li>
  </ol> },
  { id: 'viet-bai', t: 'Viết và đăng bài', when: 'Khi muốn thêm bài', body: <>
    <p><b>Tự viết:</b></p>
    <ol>
      <li><A href="#/bai/moi">Viết bài mới</A> → gõ tiêu đề, nội dung như Word. Mỗi phần lớn chọn kiểu <b>Tiêu đề mục</b>.</li>
      <li>Giá xăng, giá xe, phí… bấm <b>Chèn số liệu</b> để chèn ô tự cập nhật, đừng gõ số tay.</li>
      <li>Bấm <b>Lưu nháp</b>, rồi thêm ảnh ở khung Ảnh minh hoạ (ảnh tự chụp hoặc được phép dùng).</li>
      <li>Bấm <b>Đăng bài</b> (lên web sau 1–2 phút) hoặc <b>Hẹn giờ đăng</b>.</li>
    </ol>
    <p><b>Nhờ bot viết (miễn phí, Gemini/Groq) qua Zalo:</b> nhắn</p>
    <pre className="ad-pre">viết bài{'\n'}key: thay lốp xe máy bao nhiêu tiền{'\n'}title: Thay lốp xe máy hết bao nhiêu tiền? Giá từng loại</pre>
    <p>Khoảng 5–10 phút, bài đạt kiểm tra thì tự đăng và bot nhắn link. Đọc lại bài, sai chỗ nào sửa ở trang <A href="#/bai">Bài viết</A>.</p>
  </> },
  { id: 'gia-loi', t: 'Giá xăng, giá xe lấy sai hoặc không cập nhật', when: 'Có báo “cào lỗi” hoặc thấy giá sai', body: <ol>
    <li>Mở <A href="#/so-lieu">Số liệu</A>, xem khung <b>Việc cập nhật</b>: lần chạy gần nhất bị lỗi thì bấm <b>Chạy lại</b>, đợi 2 phút.</li>
    <li>Vẫn sai: bấm <A href="#/so-lieu?sua=xang">Sửa giá xăng</A> (hoặc <b>Sửa giá</b> ở dòng xe), nhập số đúng và <b>link nguồn</b> (thông cáo Petrolimex, trang giá của hãng).</li>
    <li>Lưu xong web tự cập nhật sau 1–2 phút. Sửa nhầm thì bấm <b>Hoàn tác</b> ở khung Lịch sử thay đổi.</li>
    <li>Việc tự động lỗi nhiều ngày liền thường do trang nguồn đổi giao diện: cần lập trình viên sửa <code>scripts/cap-nhat-*.js</code>. Trong lúc chờ, cứ sửa tay như trên.</li>
  </ol> },
  { id: 'o-to', t: 'Quản lý ô tô', when: 'Mỗi tháng, hoặc khi hãng đổi giá', body: <>
    <p>Mở <A href="#/noi-dung?muc=o-to">Nội dung → Ô tô</A>. Có 3 phần: Mẫu xe, Hãng, Cặp so sánh.</p>
    <ol>
      <li><b>Xem chỗ thiếu:</b> ô “Mọi tình trạng” lọc xe chưa có thông số, chưa có ảnh, giá tra quá 30 ngày…</li>
      <li><b>Sửa giá:</b> bấm Sửa ở dòng xe, đổi giá, dán link nguồn rồi Lưu. Ưu tiên trang hãng; hãng chặn thì lấy đại lý ủy quyền có giá thấp nhất.</li>
      <li><b>Thêm mẫu mới:</b> bấm Thêm mẫu xe. Trang xe, giá lăn bánh, trả góp, chi phí nuôi tự có sau vài phút. Sau đó bấm <b>Cập nhật thông số ngay</b> và <b>Tải ảnh ngay</b>.</li>
      <li><b>Hãng ngừng bán:</b> bấm Xoá mẫu xe, link cũ tự chuyển về trang hãng.</li>
      <li><b>Cặp so sánh:</b> mỗi cặp là một trang riêng. Thêm cặp nhiều người tìm, vd. Vios và City.</li>
    </ol>
    <p>Tự chạy: kiểm giá mỗi thứ Ba (giá trên trang nguồn đổi thì mở Issue trên GitHub), thông số ngày 3, ảnh ngày 5 hằng tháng.</p>
  </> },
  { id: 'ban-dung-loi', t: 'Bản dựng web bị lỗi', when: 'Dải đỏ “Bản dựng mới nhất bị lỗi”', body: <>
    <p>Web <b>vẫn chạy bản cũ</b>, người đọc không thấy lỗi; chỉ thay đổi mới chưa lên được.</p>
    <ol>
      <li>Đọc dải đỏ đầu trang: nó ghi thay đổi nào gây lỗi (thường là lần lưu bài hoặc sửa số gần nhất).</li>
      <li>Lỗi do bài: mở bài đó, khung <b>Kiểm tra</b> bên phải ghi rõ lỗi; sửa rồi lưu lại. Hoặc mở <b>Lịch sử</b> của bài → khôi phục bản trước.</li>
      <li>Lỗi do số liệu: trang <A href="#/so-lieu">Số liệu</A> → <b>Hoàn tác</b> lần sửa gần nhất.</li>
      <li>Không rõ nguyên nhân: mở <A href="#/nhat-ky">Nhật ký</A>, bấm ↗ ở thay đổi gây lỗi → trên GitHub bấm <b>Revert</b> (đưa về như trước). Hoặc nhắn bot Zalo <code>dựng lại web</code> nếu lỗi do mạng lúc dựng.</li>
    </ol>
  </> },
  { id: 'token', t: 'Token GitHub sắp hết hạn', when: 'Dải vàng/đỏ “Token GitHub…”', body: <>
    <p>Token cho trang quản trị và bot ghi bài, sửa số. Hết hạn thì web vẫn chạy nhưng không lưu được gì.</p>
    <ol>
      <li>Vào <A href="https://github.com/settings/personal-access-tokens">GitHub → Fine-grained tokens</A> → <b>Generate new token</b>.</li>
      <li>Repository access: chỉ chọn <b>LeeKhaa/nuoixe</b>. Permissions: <b>Contents</b> và <b>Actions</b> chọn Read and write. Hạn: 1 năm.</li>
      <li>Chép token, vào {CF} → sửa <code>GH_TOKEN</code> → dán → Deploy.</li>
      <li>Tải lại trang này: dải cảnh báo biến mất là xong. Token chỉ dán vào Cloudflare, không gửi qua chat hay Zalo.</li>
    </ol>
  </> },
  { id: 'ai-key', t: 'Trợ lý chat hoặc bot viết bài không chạy', when: 'Trợ lý chỉ trả lời câu có sẵn, bot báo lỗi viết bài', body: <ol>
    <li>Trang <A href="#/tro-ly">Trợ lý</A> → khung Cấu hình cho biết đang có khóa nào.</li>
    <li>Tạo khóa mới miễn phí: Gemini ở <A href="https://aistudio.google.com/apikey">Google AI Studio</A>, Groq ở <A href="https://console.groq.com/keys">Groq Console</A>.</li>
    <li>Dán vào {CF}: <code>GEMINI_API_KEY</code>, <code>GROQ_API_KEY</code>. Bot viết bài trên GitHub dùng khóa cùng tên ở GitHub → repo → Settings → Secrets and variables → Actions.</li>
    <li>Câu trả lời bị người đọc chấm 👎 nằm ở trang Trợ lý: đọc, sửa câu có sẵn hoặc bài liên quan, rồi bấm <b>Đã xử lý</b>.</li>
  </ol> },
  { id: 'seo', t: 'Làm SEO hằng tuần không cần Claude', when: 'Mỗi tuần 30 phút', body: <ol>
    <li><A href="#/hieu-qua">Hiệu quả</A> → bảng <b>Sắp lên trang 1</b>: từ khoá đã có người tìm mà bài đang ở vị trí 8–20.</li>
    <li>Bấm <b>Thêm vào kế hoạch</b> ở trang <A href="#/ke-hoach">Kế hoạch</A>, rồi mở bài: thêm một đoạn trả lời đúng ý từ khoá, hoặc một câu hỏi đáp (FAQ) có đúng từ khoá đó.</li>
    <li>Bài có lượt hiển thị cao mà ít người bấm (CTR thấp): sửa tiêu đề và mô tả cho rõ lợi ích, có con số.</li>
    <li>Mỗi tháng mở <A href="#/kiem-bai">Kiểm bài</A>: xem lại bài hơn 6 tháng, sửa link hỏng, đổi số gõ tay sang ô tự cập nhật.</li>
    <li>Link lỗi 404 có nhiều lượt: trang <A href="#/luot-dung?ngay=7">Lượt dùng</A> → <b>Chuyển hướng…</b> về trang đúng.</li>
  </ol> },
  { id: 'khoi-phuc', t: 'Lỡ tay xoá, sửa nhầm', when: 'Khi cần quay lại', body: <ul>
    <li>Bài sửa nhầm: mở bài → <b>Lịch sử</b> → chọn bản cũ → <b>Khôi phục bản này</b> → Lưu.</li>
    <li>Bài lỡ xoá: <A href="#/bai">Bài viết</A> → cuối trang <b>Bài đã xoá gần đây</b> → Khôi phục (cả ảnh).</li>
    <li>Số liệu sửa nhầm: <A href="#/so-lieu">Số liệu</A> → Hoàn tác.</li>
    <li>Kế hoạch bài, lịch hẹn giờ: <A href="#/ke-hoach">Kế hoạch</A> → Bản sao lưu (giữ 60 ngày).</li>
    <li>Mọi thứ khác: mỗi thay đổi là một commit trên GitHub, xem ở <A href="#/nhat-ky">Nhật ký</A>, quay lại bằng Revert.</li>
  </ul> },
  { id: 'web-sap', t: 'Web không vào được', when: 'Bot báo “web sập” hoặc tự thấy', body: <ol>
    <li>Thử mở web trên mạng khác (4G). Vào được thì là mạng của bạn.</li>
    <li>Xem <A href="https://www.cloudflarestatus.com">trạng thái Cloudflare</A>: Cloudflare lỗi thì chỉ cần đợi.</li>
    <li>Cloudflare → Workers & Pages → nuoixe → <b>Deployments</b>: bấm <b>Rollback</b> về bản chạy tốt gần nhất.</li>
  </ol> },
  { id: 'chi-phi', t: 'Chi phí và giới hạn', when: 'Tham khảo', body: <ul>
    <li>Web chạy trên gói miễn phí của Cloudflare (Worker, KV, Durable Object), GitHub (lưu mã, việc tự động) và AI miễn phí (Gemini, Groq). Không dùng Claude API.</li>
    <li>Giới hạn gói miễn phí xem ở trang tài khoản Cloudflare và GitHub. Cron của Worker đang dùng 1 lịch (mỗi 5 phút), gói miễn phí cho tối đa 5.</li>
    <li>Tên miền camnangxeviet.com: nhớ gia hạn hằng năm ở nơi đã mua.</li>
  </ul> },
  { id: 'bi-mat', t: 'Các khóa bí mật đang dùng', when: 'Khi cần thay khóa', body: <>
    <p>Ở {CF} (chỉ ghi tên, không bao giờ dán giá trị vào chat):</p>
    <ul>
      <li><code>GH_TOKEN</code>: ghi bài, sửa số, chạy việc trên GitHub.</li>
      <li><code>ACCESS_TEAM</code>, <code>ACCESS_AUD</code>, <code>ADMIN_EMAILS</code>: đăng nhập trang quản trị (Cloudflare Zero Trust → Access).</li>
      <li><code>GEMINI_API_KEY</code>, <code>GROQ_API_KEY</code>: trợ lý chat.</li>
      <li><code>GSC_*</code>: số liệu Google Search Console cho trang Hiệu quả.</li>
      <li><code>ZALO_BOT_TOKEN</code>, <code>ZALO_WEBHOOK_SECRET</code>, <code>ZALO_ADMIN_ID</code>: bot Zalo. Đổi token bot xong mở <code>/api/admin/zalo/ket-noi</code> một lần.</li>
    </ul>
    <p>Ở GitHub → Settings → Secrets and variables → Actions: <code>GEMINI_API_KEY</code>, <code>GROQ_API_KEY</code> (bot viết bài), <code>PEXELS_API_KEY</code>, <code>PIXABAY_API_KEY</code> (ảnh bài).</p>
  </> },
  { id: 'lap-trinh', t: 'Khi cần lập trình viên', when: 'Thêm tính năng, sửa lỗi lạ', body: <ul>
    <li>Mã nguồn: <A href="https://github.com/LeeKhaa/nuoixe">github.com/LeeKhaa/nuoixe</A>. Đọc trước <code>CLAUDE.md</code> và <code>README.md</code>: có cấu trúc, cách chạy thử, cách kiểm tra.</li>
    <li>Thêm quyền cho người khác: GitHub → repo → Settings → Collaborators. Xong việc thì gỡ quyền.</li>
    <li>Đẩy lên nhánh <code>main</code> là web tự dựng và lên sau 2–3 phút; 4 bước kiểm tra phải xanh.</li>
  </ul> },
];

export default function Guide({ q }: ScreenProps) {
  const muc = q.get('muc');
  useEffect(() => { if (muc) document.getElementById(`st-${muc}`)?.scrollIntoView({ block: 'start' }); }, [muc]);
  return <>
    <Head title="Sổ tay vận hành" sub="Tự chạy web hằng ngày mà không cần Claude hay lập trình viên: gặp chuyện gì thì làm gì, từng bước." />
    <div className="ad-guide">
      <nav className="ad-card ad-guide__toc" aria-label="Mục lục sổ tay"><h2 className="ad-card__t">Mục lục</h2>
        <ol>{ITEMS.map((x) => <li key={x.id}><a href={`#/so-tay?muc=${x.id}`} aria-current={muc === x.id || undefined}>{x.t}</a></li>)}</ol></nav>
      <div className="ad-guide__body">{ITEMS.map((x) => <section key={x.id} id={`st-${x.id}`} className={`ad-card ad-guide__item${muc === x.id ? ' is-on' : ''}`}>
        <div className="ad-card__head"><h2>{x.t}</h2><span className="ad-muted">{x.when}</span></div>
        {x.body}
      </section>)}</div>
    </div>
  </>;
}
