// Màn Tổng quan: việc cần xử lý, việc tự động (lần chạy gần nhất, chạy lại), nhắc giờ, cập nhật gần đây, bản dựng.
import { useEffect, useState } from 'react';
import { api, ago, me, meta, toast, tokenDays, useLoad, when, TOKEN_WARN_DAYS } from '../lib';
import { Busy, ErrorBox, Head, Loading, NewPostBtn, ReloadBtn, RunBadge } from '../ui';
import { Alerts } from './Alerts';

const EVENT: Record<string, string> = { schedule: 'theo lịch GitHub', workflow_dispatch: 'bấm chạy', push: 'khi có commit', pull_request: 'khi có PR', workflow_run: 'sau việc khác', repository_dispatch: 'gọi từ ngoài' };

function buildState(build: any[]) {
  if (!build.length) return { k: 'neutral', t: 'Chưa có', note: 'Không thấy bản dựng cho commit mới nhất' };
  if (build.some((c) => c.status !== 'completed')) return { k: 'primary', t: 'Đang dựng', note: 'Web cập nhật sau 1–2 phút' };
  if (build.some((c) => c.conclusion === 'failure' || c.conclusion === 'timed_out')) return { k: 'danger', t: 'Lỗi', note: 'Web vẫn chạy bản trước' };
  return { k: 'success', t: 'Đã lên web', note: 'Bản mới nhất đang chạy' };
}

function TokenCell({ has, t }: { has: boolean; t: any }) {
  if (!has) return <span className="badge badge--danger">Chưa có GH_TOKEN</span>;
  if (t && !t.ok) return <><span className="badge badge--danger">Không dùng được</span> <span className="ad-muted">{t.error || ''}</span></>;
  const days = tokenDays(t);
  if (days === null) return <><span className="badge badge--success">Dùng được</span> <span className="ad-muted">Không đặt ngày hết hạn</span></>;
  const k = days < 0 ? 'danger' : days < TOKEN_WARN_DAYS ? 'warning' : 'success';
  return <><span className={`badge badge--${k}`}>{days < 0 ? 'Đã hết hạn' : days === 0 ? 'Hết hạn hôm nay' : `Còn ${days} ngày`}</span> <span className="ad-muted">hết hạn {when(t.expires).slice(0, 10)}</span></>;
}

function RunBtn({ file, after }: { file: string; after: () => void }) {
  const [sent, setSent] = useState(false);
  return <Busy busyText="Đang gửi…" disabled={sent} run={async () => {
    try {
      await api('run', { method: 'POST', body: { file } });
      toast('Đã gửi lệnh chạy. Kết quả hiện ở đây sau 1–2 phút.', 'success');
      setSent(true); setTimeout(after, 8000);
    } catch (e: any) { toast(e.message, 'danger'); }
  }}>{sent ? 'Đã gửi' : 'Chạy lại'}</Busy>;
}

// Sửa nhanh giá khi việc tự động cào lỗi: mở thẳng hộp sửa ở trang Số liệu
function QuickEdit() {
  const [cars, setCars] = useState<any[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => { meta().then((m) => setCars(m.cars || []), () => {}); }, []);
  const go = (v: string) => { const c = cars.find((x) => x.name === v || x.slug === v); if (c) location.hash = `#/so-lieu?sua=${c.slug}`; };
  return <section className="ad-card ad-quick">
    <div className="ad-card__head"><h2>Sửa nhanh giá</h2><span className="ad-muted">Khi việc tự động lấy sai hoặc chưa lấy được giá mới. Cần link nguồn.</span></div>
    <div className="ad-quick__row">
      <a className="btn btn--secondary btn--sm" href="#/so-lieu?sua=xang">Sửa giá xăng</a>
      <label className="visually-hidden" htmlFor="qe-car">Xe cần sửa giá</label>
      <input className="ad-input ad-input--sm" id="qe-car" list="qe-cars" placeholder="Gõ tên xe để sửa giá…" value={q} autoComplete="off"
        onChange={(e) => { setQ(e.target.value); go(e.target.value); }} onKeyDown={(e) => { if (e.key === 'Enter') go(q); }} />
      <datalist id="qe-cars">{cars.map((c) => <option key={c.slug} value={c.name} />)}</datalist>
      <a className="btn btn--ghost btn--sm" href="#/so-lieu?bang=">Bảng phí, mức phạt</a>
    </div>
  </section>;
}

export default function Overview() {
  const L = useLoad(() => Promise.all([api('overview'), api('posts'), me().catch(() => null)]));
  const head = (extra?: React.ReactNode) => <Head title="Tổng quan" sub="Việc cần xử lý, việc tự động, bản dựng web và bài viết. Số liệu lấy trực tiếp từ GitHub."><NewPostBtn />{extra}</Head>;
  if (L.error) return <>{head()}<ErrorBox e={L.error} /></>;
  if (!L.data) return <>{head()}<Loading /></>;
  const [o, p, who] = L.data;
  const published = p.posts.filter((x: any) => !x.draft), drafts = p.posts.filter((x: any) => x.draft);
  const todo = p.posts.filter((x: any) => x.flags.length || x.errors.length);
  const b = buildState(o.build);
  const nhac = o.nhacGio.last;
  return <>
    {head(<ReloadBtn reload={() => L.reload()} />)}
    <Alerts overview={o} posts={p} />
    <QuickEdit />
    <div className="stats ad-stats">
      <a className="stat" href="#/bai"><span className="stat__label">Bài đã đăng</span><span className="stat__value">{published.length}</span><span className="stat__note">trên /blog</span></a>
      <a className="stat" href="#/bai?loc=nhap"><span className="stat__label">Bản nháp</span><span className="stat__value">{drafts.length}</span><span className="stat__note">chưa lên web</span></a>
      <a className="stat" href="#/bai?loc=xu-ly"><span className="stat__label">Bài cần xử lý</span><span className="stat__value">{todo.length}</span><span className="stat__note">thiếu ảnh, mô tả, hỏi đáp…</span></a>
      <div className="stat"><span className="stat__label">Bản dựng web</span><span className="stat__value"><span className={`badge badge--${b.k} ad-badge-lg`}>{b.t}</span></span><span className="stat__note">{b.note}</span></div>
    </div>

    <section className="ad-card">
      <div className="ad-card__head"><h2>Việc tự động</h2><span className="ad-muted">Giờ Việt Nam. Bấm tên việc để xem các lần chạy, bấm kết quả để xem từng bước.</span></div>
      <div className="table-wrap"><table className="table ad-table">
        <thead><tr><th>Việc</th><th>Lịch</th><th>Lần chạy gần nhất</th><th>Kết quả</th><th></th></tr></thead>
        <tbody>{o.jobs.map((j: any) => <tr key={j.file}>
          <td><a className="ad-run-link" href={`#/viec?wf=${j.file}`}><b>{j.name}</b></a><small className="ad-sub">{j.file}</small></td>
          <td>{j.schedule || <span className="ad-muted">Không hẹn giờ</span>}</td>
          <td>{j.last ? <><span title={when(j.last.at)}>{ago(j.last.at)}</span><small className="ad-sub">{EVENT[j.last.event] || j.last.event}</small></> : <span className="ad-muted">—</span>}</td>
          <td>{j.last ? <a className="ad-badge-link" href={j.last.id ? `#/viec/${j.last.id}` : j.last.url}><RunBadge r={j.last} /></a> : <RunBadge r={null} />}</td>
          <td className="ad-cell-act">{j.runnable ? <RunBtn file={j.file} after={() => { if (!location.hash.replace(/^#\/?/, '')) L.reload(); }} /> : null}</td>
        </tr>)}</tbody>
      </table></div>
    </section>

    <div className="ad-grid2">
      <section className="ad-card">
        <div className="ad-card__head"><h2>Cập nhật gần đây</h2><a className="ad-muted" href="#/nhat-ky">Xem nhật ký ›</a></div>
        <ul className="ad-feed">{o.commits.map((c: any, i: number) => <li key={c.sha}>
          <a href={c.url} target="_blank" rel="noopener"><b>{c.message}</b></a>
          <small>{c.author} · <span title={when(c.at)}>{ago(c.at)}</span> · <code>{c.sha}</code>{i === 0 ? <> · <span className={`badge badge--${b.k}`}>{b.t}</span></> : null}</small>
        </li>)}</ul>
      </section>
      <section className="ad-card">
        <div className="ad-card__head"><h2>Nhắc giờ</h2><span className="ad-muted">Cloudflare kiểm tra mỗi 5 phút, GitHub trễ lịch thì tự bấm chạy</span></div>
        <dl className="ad-dl">
          <dt>Token GitHub</dt><dd><TokenCell has={o.nhacGio.coToken} t={who?.token} /></dd>
          <dt>Lần kiểm tra ghi lại</dt><dd>{nhac ? <span title={when(nhac.at)}>{ago(nhac.at)}</span> : <span className="ad-muted">Chưa có</span>}</dd>
          <dt>Kết quả</dt><dd>{nhac?.ketQua?.length ? nhac.ketQua.map((k: any, i: number) => <span key={i}>{k.file} ({k.at} UTC): {k.result}<br /></span>) : <span className="ad-muted">Không có việc trễ giờ</span>}</dd>
        </dl>
        <h3 className="ad-h3">Bản dựng của commit mới nhất</h3>
        <ul className="ad-checks">{o.build.length ? o.build.map((c: any) => <li key={c.name}><a href={c.url} target="_blank" rel="noopener">{c.name}</a><RunBadge r={c} /></li>) : <li className="ad-muted">Chưa có</li>}</ul>
      </section>
    </div>
  </>;
}
