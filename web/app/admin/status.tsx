// Dải cảnh báo đầu trang quản trị: token GitHub sắp/đã hết hạn, bản dựng mới nhất bị lỗi.
import { api, ago, banner, tokenDays, when, TOKEN_WARN_DAYS } from './lib';

export function tokenBanner(t: any) {
  if (!t) return;
  const days = tokenDays(t);
  let msg = null;
  if (!t.ok && (t.status === 401 || t.status === 403)) msg = <><b>Token GitHub không dùng được</b> (hết hạn hoặc thiếu quyền). Chưa lưu bài, sửa số liệu hay chạy việc được.</>;
  else if (days !== null && days < 0) msg = <><b>Token GitHub đã hết hạn</b> ngày {when(t.expires).slice(0, 10)}. Chưa lưu bài, sửa số liệu hay chạy việc được.</>;
  else if (days !== null && days < TOKEN_WARN_DAYS) msg = <><b>Token GitHub hết hạn {days === 0 ? 'hôm nay' : `sau ${days} ngày`}</b> ({when(t.expires).slice(0, 10)}). Hết hạn là không lưu bài, sửa số liệu hay chạy việc được nữa.</>;
  if (!msg) return;
  banner('token', <><p>{msg}</p><p className="ad-banner__how">Cách thay: GitHub → Settings → Developer settings → Fine-grained tokens → tạo token mới (chỉ repo nuoixe; Contents và Actions: Read and write) → Cloudflare → Worker nuoixe → Settings → Variables and Secrets → sửa <code>GH_TOKEN</code>. <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">Mở trang token ↗</a> · Xem thêm <a href="#/so-tay">Sổ tay</a>.</p></>);
}

// Bản dựng của commit mới nhất hỏng: báo ngay đầu trang (web vẫn chạy bản cũ)
export function buildBanner(b: any) {
  if (!b || b.state !== 'failed') { banner('build', null); return; }
  const f = b.failed[0];
  const live = b.live ? <>Web vẫn chạy bản <code>{b.live.sha}</code>{b.live.message ? ` · ${b.live.message}` : ''}{b.live.at ? ` (${ago(b.live.at)})` : ''}</> : null;
  banner('build', <>
    <p><b>Bản dựng mới nhất bị lỗi</b> ở bước “{f.name}”{f.title ? `: ${f.title}` : ''}. {b.onWeb ? 'Bản mới nhất đã lên web, chỉ phần kiểm tra báo lỗi.' : <>{live}{b.behind ? <>; <b>{b.behind} thay đổi chưa lên web</b></> : null}.</>}</p>
    <p className="ad-banner__how">Thay đổi gây lỗi: <a href={b.head.url} target="_blank" rel="noopener"><code>{b.head.sha}</code> {b.head.message}</a>
      {b.failed.length > 1 ? ` · lỗi thêm ở ${b.failed.slice(1).map((x: any) => `“${x.name}”`).join(', ')}` : ''}.
      {' '}Thường gỡ được bằng cách sửa lại hoặc hoàn tác lần lưu đó. <a href={f.url} target="_blank" rel="noopener">Xem chi tiết lỗi ↗</a></p>
  </>);
}
export const buildStatus = () => api('build').then((b) => { buildBanner(b); return b; });
