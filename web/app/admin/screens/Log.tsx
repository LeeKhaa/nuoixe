// Màn Nhật ký: mọi thay đổi lên web (mỗi thay đổi là một commit trên GitHub): ai đổi, đổi gì, lúc nào.
// Nguồn đoán theo tác giả + chữ trong commit (worker/admin-log.js → sourceOf).
import { useEffect, useState } from 'react';
import { api, ago, when, type ApiError } from '../lib';
import { Busy, ErrorBox, Head, Loading, ReloadBtn } from '../ui';

const KIND: Record<string, string> = { admin: 'primary', bot: 'primary', ai: 'warning', auto: 'neutral', claude: 'success', owner: 'success', deps: 'neutral' };
const day = (iso: string) => when(iso).slice(0, 10);

export default function Log() {
  const [s, setS] = useState<{ items: any[]; sources: Record<string, string>; page: number; more: boolean } | null>(null);
  const [err, setErr] = useState<ApiError | null>(null);
  const [only, setOnly] = useState('');
  const load = async (page = 1) => {
    try {
      const r = await api(`nhat-ky?page=${page}`);
      setS((o) => ({ items: page === 1 ? r.items : [...(o?.items || []), ...r.items], sources: r.sources, page, more: r.more }));
      setErr(null);
    } catch (e: any) { setErr(e); }
  };
  useEffect(() => { load(); }, []);
  const head = <Head title="Nhật ký thay đổi" sub="Mọi thay đổi lên web, mới nhất trước: từ trang quản trị, bot Zalo, việc tự động, Claude Code hay sửa thẳng trên GitHub. Bấm ↗ để xem chi tiết từng dòng đã đổi.">
    <ReloadBtn reload={() => load(1)} /></Head>;
  if (err && !s) return <>{head}<ErrorBox e={err} /></>;
  if (!s) return <>{head}<Loading /></>;
  const list = s.items.filter((x) => !only || x.source === only);
  const count = (k: string) => s.items.filter((x) => x.source === k).length;
  let last = '';
  return <>
    {head}
    <section className="ad-card ad-card--flush">
      <div className="ad-toolbar">
        <div className="ad-chips" role="group" aria-label="Lọc theo nguồn">
          <button className="chip" type="button" aria-pressed={!only} onClick={() => setOnly('')}>Tất cả <span className="ad-n">{s.items.length}</span></button>
          {Object.entries(s.sources).filter(([k]) => count(k)).map(([k, t]) => <button key={k} className="chip" type="button" aria-pressed={only === k} onClick={() => setOnly(k)}>{t} <span className="ad-n">{count(k)}</span></button>)}
        </div>
      </div>
      <ol className="ad-log">{list.map((x) => {
        const d = day(x.at), showDay = d !== last; last = d;
        return <li key={x.sha}>
          {showDay ? <p className="ad-log__day">{d}</p> : null}
          <div className="ad-log__row">
            <span className="ad-log__t">{when(x.at).slice(11)}</span>
            <span className={`badge badge--${KIND[x.source] || 'neutral'}`}>{s.sources[x.source] || x.source}</span>
            <span className="ad-log__m"><b>{x.title}</b>{x.note ? <small>{x.note}</small> : null}<small className="ad-muted">{x.author} · {ago(x.at)} · <code>{x.sha}</code></small></span>
            <a className="ad-ext" href={x.url} target="_blank" rel="noopener" title="Xem thay đổi trên GitHub" aria-label={`Xem thay đổi ${x.sha} trên GitHub`}>↗</a>
          </div>
        </li>;
      })}</ol>
      {list.length ? null : <p className="ad-empty">Không có thay đổi nào từ nguồn này trong các trang đã tải.</p>}
      {s.more ? <p className="ad-log__more"><Busy busyText="Đang tải…" run={() => load(s.page + 1)}>Tải thêm 50 thay đổi cũ hơn</Busy></p> : null}
    </section>
  </>;
}
