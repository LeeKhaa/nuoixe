// Màn Hiệu quả: số liệu Google Search Console (lượt bấm, hiển thị, CTR, vị trí) cho cả web và từng bài,
// từ khoá sắp lên trang 1. Chỉ đọc. Chưa kết nối thì hiện các bước kết nối.
import { Fragment, useEffect, useState } from 'react';
import { api, meta, money, useLoad, type ApiError, type ScreenProps } from '../lib';
import { Delta, ErrorBox, Head, Loading, NewPostBtn, ReloadBtn } from '../ui';

const PERIODS = [7, 28, 90];
export const pct = (x: number) => `${(x * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
export const pos = (x?: number) => (x ? x.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—');

// Thay đổi so với kỳ trước. Vị trí: số nhỏ hơn là tốt hơn.
export function Change({ cur, prev, kind = 'num' }: { cur: number; prev?: number; kind?: 'num' | 'pos' | 'ctr' }) {
  if (!prev) return <span className="ad-muted">chưa có kỳ trước</span>;
  if (kind === 'pos') {
    if (!cur) return <span className="ad-muted">—</span>;
    const d = prev - cur;
    return Math.abs(d) < 0.05 ? <Delta good={null} /> : <Delta good={d > 0}>{d > 0 ? 'lên' : 'xuống'} {pos(Math.abs(d))} bậc</Delta>;
  }
  if (kind === 'ctr') {
    const d = (cur - prev) * 100;
    return Math.abs(d) < 0.05 ? <Delta good={null} /> : <Delta good={d > 0}>{d > 0 ? '+' : '−'}{Math.abs(d).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} điểm %</Delta>;
  }
  const d = (cur - prev) / prev;
  return Math.abs(d) < 0.005 ? <Delta good={null} /> : <Delta good={d > 0}>{d > 0 ? '+' : '−'}{Math.round(Math.abs(d) * 100)}%</Delta>;
}

const Setup = ({ e }: { e: ApiError }) => <section className="ad-card ad-setup">
  <h2>Kết nối Google Search Console</h2>
  <p>{e.message} Kết nối một lần (miễn phí), sau đó trang này hiện lượt bấm, lượt hiển thị, vị trí trên Google của từng bài.</p>
  <ol>{(e.data?.setup || []).map((s: string) => <li key={s}>{s}</li>)}</ol>
  <p className="ad-muted">Client secret và mã làm mới chỉ dán vào Cloudflare (Secret), không gửi qua chat, không đưa lên GitHub. Quyền xin là chỉ đọc số liệu Search Console.</p>
</section>;

export default function Seo({ q }: ScreenProps) {
  const days = PERIODS.includes(Number(q.get('ky'))) ? Number(q.get('ky')) : 28;
  const L = useLoad((fresh) => Promise.all([api(`seo?days=${days}${fresh ? '&fresh=1' : ''}`), meta()]));
  const [open, setOpen] = useState<Set<number>>(new Set());
  const head = (sub = '') => <Head title="Hiệu quả trên Google" sub={sub}>
    <div className="segmented ad-seg" role="radiogroup" aria-label="Khoảng thời gian">{PERIODS.map((p) => <button key={p} className="segmented__item" type="button" role="radio" aria-checked={p === days} onClick={() => { location.hash = `#/hieu-qua?ky=${p}`; }}>{p} ngày</button>)}</div>
    <NewPostBtn /><ReloadBtn reload={() => L.reload(true)} />
  </Head>;
  if (L.error) return <>{head('Số liệu từ Google Search Console.')}{L.error.data?.setup ? <Setup e={L.error} /> : <ErrorBox e={L.error} />}</>;
  if (!L.data) return <>{head()}<Loading /></>;
  const [d, m] = L.data;
  const posts = Object.values<any>(m.posts || {}).filter((p) => !p.draft);
  const title = (path: string) => m.posts?.[path.replace(/^\/blog\//, '')]?.title;
  const isPost = (path: string) => /^\/blog\/[^/]+$/.test(path) && title(path);
  const byPath = new Map(d.pages.map((p: any) => [p.path, p]));
  const postRows: any[] = posts.map((p) => byPath.get(`/blog/${p.slug}`) || { path: `/blog/${p.slug}`, clicks: 0, impressions: 0, ctr: 0, position: 0, prev: null, queries: [] })
    .sort((a: any, b: any) => b.clicks - a.clicks || b.impressions - a.impressions);
  const others = d.pages.filter((p: any) => !isPost(p.path)).slice(0, 12);
  const t = d.totals;
  return <>
    {head()}
    <div className="stats ad-stats">
      <div className="stat"><span className="stat__label">Lượt bấm</span><span className="stat__value">{money(t.cur.clicks)}</span><span className="stat__note"><Change cur={t.cur.clicks} prev={t.prev.clicks} /></span></div>
      <div className="stat"><span className="stat__label">Lượt hiển thị</span><span className="stat__value">{money(t.cur.impressions)}</span><span className="stat__note"><Change cur={t.cur.impressions} prev={t.prev.impressions} /></span></div>
      <div className="stat"><span className="stat__label">Tỷ lệ bấm (CTR)</span><span className="stat__value">{pct(t.cur.ctr)}</span><span className="stat__note"><Change cur={t.cur.ctr} prev={t.prev.ctr} kind="ctr" /></span></div>
      <div className="stat"><span className="stat__label">Vị trí trung bình</span><span className="stat__value">{pos(t.cur.position)}</span><span className="stat__note"><Change cur={t.cur.position} prev={t.prev.position} kind="pos" /></span></div>
    </div>
    <div className="ad-grid2 ad-grid2--wide">
      <section className="ad-card">
        <div className="ad-card__head"><h2>Sắp lên trang 1</h2><span className="ad-muted">Vị trí {d.nearRule.from}–{d.nearRule.to}, từ {d.nearRule.minImpressions} lượt hiển thị</span></div>
        {d.near.length ? <><p className="ad-muted ad-near__tip">Từ khoá đã có người tìm mà bài còn ở trang 2. Thêm đoạn trả lời đúng ý từ khoá (hoặc một câu hỏi đáp) vào bài là cách nhanh nhất để lên.</p>
          <div className="table-wrap"><table className="table ad-table ad-table--num ad-seo">
            <thead><tr><th>Từ khoá</th><th>Vị trí</th><th>Hiển thị</th><th>Bấm</th><th>Bài</th></tr></thead>
            <tbody>{d.near.map((r: any) => <tr key={r.query + r.path}><td><b>{r.query}</b></td><td>{pos(r.position)}</td><td>{money(r.impressions)}</td><td>{money(r.clicks)}</td>
              <td className="ad-seo__page">{isPost(r.path) ? <a href={`#/bai/${r.path.slice(6)}`}>{title(r.path)}</a> : <code>{r.path}</code>}</td></tr>)}</tbody>
          </table></div></> : <p className="ad-empty">Chưa có từ khoá nào ở vị trí 8–20 đủ lượt hiển thị.</p>}
      </section>
      <section className="ad-card">
        <div className="ad-card__head"><h2>Trang công cụ, trang khác</h2><span className="ad-muted">Nhiều lượt bấm nhất</span></div>
        <div className="table-wrap"><table className="table ad-table ad-table--num ad-seo">
          <thead><tr><th>Trang</th><th>Bấm</th><th>Hiển thị</th><th>Vị trí</th></tr></thead>
          <tbody>{others.length ? others.map((p: any) => <tr key={p.path}><td><a href={p.path} target="_blank" rel="noopener"><code>{p.path}</code></a></td><td><b>{money(p.clicks)}</b></td><td>{money(p.impressions)}</td><td>{pos(p.position)}</td></tr>)
            : <tr><td colSpan={4} className="ad-muted">Chưa có</td></tr>}</tbody>
        </table></div>
      </section>
    </div>
    <section className="ad-card ad-card--flush">
      <div className="ad-toolbar"><h2 className="ad-card__t">Bài viết <span className="ad-muted">· {posts.length} bài đã đăng</span></h2></div>
      <div className="table-wrap"><table className="table ad-table ad-table--num ad-seo ad-seo--posts">
        <thead><tr><th>Bài</th><th>Lượt bấm</th><th>So với kỳ trước</th><th>Hiển thị</th><th>CTR</th><th>Vị trí TB</th><th><span className="visually-hidden">Từ khoá</span></th></tr></thead>
        <tbody>{postRows.map((p, i) => <Fragment key={p.path}><tr>
          <td><a href={`#/bai/${p.path.slice(6)}`}><b>{title(p.path)}</b></a></td>
          <td><b>{money(p.clicks)}</b></td>
          <td>{p.impressions ? <Change cur={p.clicks} prev={p.prev?.clicks} /> : null}</td>
          <td>{p.impressions ? money(p.impressions) : <span className="ad-muted">Chưa hiện trên Google</span>}</td>
          <td>{p.impressions ? pct(p.ctr) : null}</td>
          <td>{pos(p.position)}</td>
          <td className="ad-cell-act">{p.queries.length ? <button className="btn btn--ghost btn--sm" type="button" aria-expanded={open.has(i)} onClick={() => { const s = new Set(open); if (s.has(i)) s.delete(i); else s.add(i); setOpen(s); }}>Từ khoá ({p.queries.length})</button> : null}</td>
        </tr>{open.has(i) ? <tr className="ad-seo__q"><td colSpan={7}>
          <table className="table ad-table ad-table--num"><thead><tr><th>Từ khoá người tìm</th><th>Bấm</th><th>Hiển thị</th><th>CTR</th><th>Vị trí</th></tr></thead>
            <tbody>{p.queries.map((r: any) => <tr key={r.query}><td>{r.query}</td><td>{money(r.clicks)}</td><td>{money(r.impressions)}</td><td>{pct(r.ctr)}</td><td>{pos(r.position)}</td></tr>)}</tbody></table>
        </td></tr> : null}</Fragment>)}</tbody>
      </table></div>
    </section>
  </>;
}

// Thẻ nhỏ ở trình soạn: bài này trên Google 28 ngày qua
export function SeoCard({ slug }: { slug: string }) {
  const [s, setS] = useState<{ d?: any; e?: ApiError }>({});
  useEffect(() => { api(`seo?days=28&path=${encodeURIComponent(`/blog/${slug}`)}`).then((d) => setS({ d }), (e) => setS({ e })); }, [slug]);
  if (s.e) return s.e.data?.setup ? <p className="ad-muted">Chưa kết nối Search Console. <a href="#/hieu-qua">Xem cách kết nối</a></p> : <p className="ad-muted">{s.e.message}</p>;
  if (!s.d) return <p className="ad-muted">Đang tải…</p>;
  const p = s.d.page;
  if (!p) return <p className="ad-muted">Bài chưa hiện trên Google trong 28 ngày qua (bài mới cần vài ngày để Google thu thập).</p>;
  return <>
    <dl className="ad-dl ad-dl--tight">
      <dt>Lượt bấm</dt><dd><b>{money(p.clicks)}</b> <Change cur={p.clicks} prev={p.prev?.clicks} /></dd>
      <dt>Hiển thị</dt><dd>{money(p.impressions)}</dd>
      <dt>CTR</dt><dd>{pct(p.ctr)}</dd>
      <dt>Vị trí TB</dt><dd>{pos(p.position)}</dd>
    </dl>
    {p.queries.length ? <><p className="ad-h4">Từ khoá nhiều lượt hiển thị</p><ul className="ad-seo__ql">{p.queries.slice(0, 5).map((r: any) => <li key={r.query}><span>{r.query}</span><small>vị trí {pos(r.position)} · {money(r.impressions)} lượt</small></li>)}</ul></> : null}
    <a className="ad-muted" href="#/hieu-qua">Xem tất cả bài ›</a>
  </>;
}
