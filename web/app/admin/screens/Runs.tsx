// Bảng theo dõi việc tự động, giống tab Actions của GitHub. Không có trên menu: mở khi bấm vào một việc
// (Tổng quan → Việc tự động, Kế hoạch bài → việc giao bot).
//   #/viec?wf=<tệp.yml>  các lần chạy của một việc        #/viec/<mã lần chạy>  từng job, từng bước, nhật ký
// Đang có lần chạy chưa xong thì tự làm mới mỗi 10 giây.
import { useEffect, useRef, useState } from 'react';
import { api, ago, toast, useLoad, when, type ScreenProps } from '../lib';
import { Busy, ErrorBox, Head, Loading } from '../ui';

const LIVE = 10e3;
const EVENT: Record<string, string> = { schedule: 'theo lịch', workflow_dispatch: 'bấm chạy', push: 'commit', pull_request: 'PR', workflow_run: 'sau việc khác' };
const secs = (n: number | null) => (n == null ? '' : n < 60 ? `${n} giây` : `${Math.floor(n / 60)} phút ${n % 60 ? `${n % 60} giây` : ''}`.trim());
const running = (x: any) => x.status !== 'completed';
const STATE: Record<string, [string, string]> = {
  success: ['✓', 'Thành công'], failure: ['✕', 'Lỗi'], cancelled: ['⊘', 'Đã huỷ'], skipped: ['–', 'Bỏ qua'], timed_out: ['✕', 'Quá giờ'],
  in_progress: ['●', 'Đang chạy'], queued: ['○', 'Đang chờ'], waiting: ['○', 'Đang chờ'], pending: ['○', 'Đang chờ'],
};
const key = (x: any) => (x.status === 'completed' ? x.conclusion || 'success' : x.status);
function Dot({ x }: { x: any }) {
  const k = key(x);
  const [i, t] = STATE[k] || ['○', k];
  return <span className={`ad-dot ad-dot--${k}`} title={t} aria-label={t}>{i}</span>;
}

// Tự làm mới khi còn việc chưa xong
function useLive(on: boolean, reload: () => void) {
  const r = useRef(reload); r.current = reload;
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') r.current(); }, LIVE);
    return () => clearInterval(t);
  }, [on]);
}

function List({ q }: { q: URLSearchParams }) {
  const wf = q.get('wf') || '';
  const [page, setPage] = useState(1);
  const L = useLoad(() => api(`viec/ds?wf=${encodeURIComponent(wf)}&page=${page}`), [wf, page]);
  useLive(!!L.data?.runs.some(running), () => L.reload(true));
  const name = L.data?.workflows?.find((w: any) => w.file === wf)?.name || L.data?.runs[0]?.name || wf;
  const head = <Head title={name || 'Việc tự động'} sub={<>Các lần chạy trên GitHub, mới nhất ở trên. <a href="#/">← Tổng quan</a></>} />;
  if (L.error) return <>{head}<ErrorBox e={L.error} /></>;
  if (!L.data) return <>{head}<Loading /></>;
  const { runs, total, per } = L.data;
  return <>
    {head}
    <section className="ad-card ad-card--flush">
      <div className="ad-toolbar ad-toolbar--plain"><span className="ad-muted">{total} lần chạy{runs.some(running) ? ' · đang tự làm mới' : ''}</span></div>
      <ul className="ad-runlist">{runs.map((r: any) => <li key={r.id}><a href={`#/viec/${r.id}`}>
        <Dot x={r} />
        <span className="ad-runlist__t"><b>{r.title}</b><small className="ad-muted">{r.title !== r.name ? `${r.name} · ` : ''}{EVENT[r.event] || r.event} · {r.branch}{r.attempt > 1 ? ` · chạy lại lần ${r.attempt}` : ''}</small></span>
        <span className="ad-runlist__m"><span title={when(r.at)}>{ago(r.at)}</span><small className="ad-muted">{running(r) ? STATE[key(r)]?.[1] : secs(r.secs)}</small></span>
      </a></li>)}</ul>
      {!runs.length ? <p className="ad-empty">Chưa có lần chạy nào.</p> : null}
      {total > per ? <div className="ad-toolbar ad-toolbar--plain">
        <button className="btn btn--ghost btn--sm" type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>← Mới hơn</button>
        <span className="ad-muted">Trang {page}/{Math.ceil(total / per)}</span>
        <button className="btn btn--ghost btn--sm" type="button" disabled={page * per >= total} onClick={() => setPage(page + 1)}>Cũ hơn →</button></div> : null}
    </section>
  </>;
}

function Log({ job }: { job: number }) {
  const L = useLoad(() => api(`viec/log?job=${job}`), [job]);
  const ref = useRef<HTMLPreElement>(null);
  useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [L.data]);
  if (L.error) return <p className="ad-muted">{L.error.message}</p>;
  if (!L.data) return <p className="ad-muted">Đang tải nhật ký…</p>;
  return <>{L.data.cut ? <p className="ad-muted">Bỏ {L.data.cut} dòng đầu, chỉ hiện phần cuối.</p> : null}
    <pre ref={ref} className="ad-runlog">{L.data.lines.map((l: string, i: number) => <span key={i} className={/##\[error\]|Error|Lỗi|lỗi:|not ok/.test(l) ? 'is-err' : /^##\[group\]/.test(l) ? 'is-group' : ''}>{l.replace(/^##\[(group|endgroup|error)\]/, '')}{'\n'}</span>)}</pre></>;
}

// bare: nhúng trong bảng theo dõi ở Kế hoạch bài (không tiêu đề trang, không link sang danh sách)
export function Detail({ id, bare }: { id: string | number; bare?: boolean }) {
  const L = useLoad(() => api(`viec/chi-tiet?id=${id}`), [id]);
  const [open, setOpen] = useState<number | null>(null);
  useLive(!!L.data && running(L.data.run), () => L.reload(true));
  // Mở sẵn job lỗi đầu tiên
  useEffect(() => { if (L.data && open == null) { const f = L.data.jobs.find((j: any) => j.conclusion === 'failure'); if (f) setOpen(f.id); } }, [L.data]);
  if (L.error) return <>{bare ? null : <Head title="Lần chạy" />}<ErrorBox e={L.error} /></>;
  if (!L.data) return <>{bare ? null : <Head title="Lần chạy" />}<Loading /></>;
  const { run, jobs } = L.data;
  const act = async (path: string, msg: string) => {
    try { await api(`viec/${path}?id=${run.id}`, { method: 'POST' }); toast(msg, 'success'); setTimeout(() => L.reload(true), 2000); } catch (e: any) { toast(e.message, 'danger'); }
  };
  const buttons = <>
      {running(run) ? <Busy className="btn btn--secondary btn--sm" run={() => act('huy', 'Đã gửi lệnh huỷ.')}>Huỷ</Busy>
        : <>{run.conclusion !== 'success' ? <Busy className="btn btn--primary btn--sm" run={() => act('chay-lai', 'Đã chạy lại phần lỗi.')}>Chạy lại phần lỗi</Busy> : null}
          <Busy className="btn btn--secondary btn--sm" run={() => act('chay-lai-het', 'Đã chạy lại.')}>Chạy lại</Busy></>}
      <a className="btn btn--ghost btn--sm" href={run.url} target="_blank" rel="noopener">GitHub ↗</a></>;
  return <>
    {bare ? <div className="ad-review__act">{buttons}</div>
      : <Head title={<><Dot x={run} /> {run.title}</>} sub={<>{run.name} · {EVENT[run.event] || run.event} · nhánh {run.branch} · <code>{run.sha}</code> · <a href={`#/viec?wf=${run.workflow}`}>← Các lần chạy</a></>}>{buttons}</Head>}
    <div className="ad-mini">
      <div><b>{STATE[key(run)]?.[1]}</b><span>trạng thái</span></div>
      <div><b>{ago(run.at)}</b><span>{when(run.at)}</span></div>
      <div><b>{running(run) ? '…' : secs(run.secs)}</b><span>thời gian chạy</span></div>
      <div><b>{run.attempt}</b><span>lần thử</span></div>
    </div>
    {jobs.map((j: any) => <section key={j.id} className="ad-card ad-card--flush ad-rjob">
      <button type="button" className="ad-rjob__head" aria-expanded={open === j.id} onClick={() => setOpen(open === j.id ? null : j.id)}>
        <Dot x={j} /><b>{j.name}</b><span className="ad-muted">{running(j) ? STATE[key(j)]?.[1] : secs(j.secs)}</span></button>
      <ol className="ad-steps">{j.steps.map((s: any) => <li key={s.n} className={s.conclusion === 'failure' ? 'is-fail' : ''}><Dot x={s} /><span>{s.name}</span><small className="ad-muted">{secs(s.secs)}</small></li>)}</ol>
      {open === j.id ? <div className="ad-rjob__log">{j.status === 'completed' ? <Log job={j.id} /> : <p className="ad-muted">Nhật ký có khi job chạy xong. Trang tự làm mới.</p>}</div>
        : <button type="button" className="btn btn--ghost btn--sm ad-rjob__more" onClick={() => setOpen(j.id)}>Xem nhật ký</button>}
    </section>)}
  </>;
}

export default function Runs({ arg, q }: ScreenProps) {
  return arg ? <Detail id={arg} /> : <List q={q} />;
}
