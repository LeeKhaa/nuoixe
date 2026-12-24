// Màn Kiểm bài: bài lâu chưa xem lại (hơn 6 tháng), số tiền viết tay trong bài (không tự cập nhật), link hỏng.
// Link trong web so với danh sách trang lúc dựng; link ngoài dò thật qua Worker (kiem-link), nhớ kết quả 3 ngày.
import { useState } from 'react';
import { api, dmy, meta, toast, useLoad } from '../lib';
import { ErrorBox, Head, Loading, ReloadBtn } from '../ui';

const MONTH = 30 * 86400e3, STALE = 6;
const clean = (u: string) => u.split('#')[0].split('?')[0].replace(/(.)\/$/, '$1');
type Probe = { url: string; ok: boolean; status: number; error?: string };

export default function Audit() {
  const L = useLoad(() => Promise.all([api('posts'), meta()]));
  const [only, setOnly] = useState<'cu' | 'so' | ''>('cu');
  const [probe, setProbe] = useState<{ done: number; total: number; res: Record<string, Probe> } | null>(null);
  const head = <Head title="Kiểm bài cũ" sub="Bài lâu chưa xem lại, số tiền gõ tay (không tự cập nhật như ô {{khóa}}) và link hỏng. Mở bài, sửa rồi bấm Cập nhật: bài được tính là đã xem lại, ngày đăng giữ nguyên."><ReloadBtn reload={() => L.reload()} /></Head>;
  if (L.error) return <>{head}<ErrorBox e={L.error} /></>;
  if (!L.data) return <>{head}<Loading /></>;
  const [p, m] = L.data;
  const now = Date.now();
  const paths = new Set<string>(m.paths);
  const published = p.posts.filter((x: any) => !x.draft);
  const rows = published.map((x: any) => {
    const seen = String(x.reviewed || x.updated || x.date).slice(0, 10);
    const months = Math.floor((now - Date.parse(seen)) / MONTH);
    const deadIn = (x.links?.in || []).filter((u: string) => !paths.has(clean(u)) && !paths.has(`${clean(u)}/`));
    return { ...x, seen, months, deadIn, fixed: x.fixed || { n: 0, sample: [] } };
  });
  const old = rows.filter((x: any) => x.months >= STALE);
  const nums = rows.filter((x: any) => x.fixed.n > 0);
  const shown = (only === 'cu' ? old : only === 'so' ? nums : rows).sort((a: any, b: any) => b.months - a.months || b.fixed.n - a.fixed.n);
  const outs: string[] = [...new Set<string>(published.flatMap((x: any) => x.links?.out || []))];
  const deadInTotal = rows.reduce((s: number, x: any) => s + x.deadIn.length, 0);
  const deadOut = (x: any) => (probe ? (x.links?.out || []).filter((u: string) => probe.res[u] && !probe.res[u].ok) : []);
  const runProbe = async (fresh = false) => {
    const res: Record<string, Probe> = {};
    setProbe({ done: 0, total: outs.length, res });
    for (let i = 0; i < outs.length; i += 40) {
      try {
        const r = await api('kiem-link', { method: 'POST', body: { urls: outs.slice(i, i + 40), fresh } });
        for (const it of r.items) res[it.url] = it;
      } catch (e: any) { toast(e.message, 'danger'); break; }
      setProbe({ done: Math.min(outs.length, i + 40), total: outs.length, res: { ...res } });
    }
  };
  const broken = rows.filter((x: any) => x.deadIn.length || deadOut(x).length);
  return <>
    {head}
    <div className="stats ad-stats">
      <button className="stat" type="button" onClick={() => setOnly('cu')}><span className="stat__label">Bài hơn {STALE} tháng chưa xem lại</span><span className="stat__value">{old.length}</span><span className="stat__note">trên {published.length} bài đã đăng</span></button>
      <button className="stat" type="button" onClick={() => setOnly('so')}><span className="stat__label">Bài có số tiền gõ tay</span><span className="stat__value">{nums.length}</span><span className="stat__note">nên đổi sang ô {'{{khóa}}'} nếu có</span></button>
      <div className="stat"><span className="stat__label">Link trong web hỏng</span><span className="stat__value">{deadInTotal}</span><span className="stat__note">trỏ tới trang không có</span></div>
      <div className="stat"><span className="stat__label">Link ngoài</span><span className="stat__value">{outs.length}</span><span className="stat__note">{probe ? `${Object.values(probe.res).filter((r) => !r.ok).length} link lỗi` : 'chưa dò'}</span></div>
    </div>

    <section className="ad-card ad-card--flush">
      <div className="ad-toolbar">
        <h2 className="ad-card__t">Bài cần xem lại</h2>
        <div className="segmented ad-seg" role="tablist" aria-label="Lọc">{([['cu', `Hơn ${STALE} tháng`], ['so', 'Có số gõ tay'], ['', 'Tất cả bài']] as const).map(([k, t]) =>
          <button key={k} className="segmented__item" type="button" role="tab" aria-selected={only === k} onClick={() => setOnly(k)}>{t}</button>)}</div>
      </div>
      <div className="table-wrap"><table className="table ad-table">
        <thead><tr><th>Bài</th><th>Xem lại lần cuối</th><th>Số tiền gõ tay</th><th></th></tr></thead>
        <tbody>{shown.map((x: any) => <tr key={x.slug}>
          <td className="ad-post-title"><a href={`#/bai/${x.slug}`}>{x.title}</a><small className="ad-sub">/blog/{x.slug}</small></td>
          <td className="ad-nowrap">{dmy(x.seen)} {x.months >= STALE ? <span className="badge badge--warning">{x.months} tháng</span> : <span className="ad-muted">{x.months ? `${x.months} tháng` : 'dưới 1 tháng'}</span>}</td>
          <td>{x.fixed.n ? <><b>{x.fixed.n}</b> <span className="ad-muted">{x.fixed.sample.join(' · ')}</span></> : <span className="ad-muted">không có</span>}</td>
          <td className="ad-cell-act"><a className="btn btn--secondary btn--sm" href={`#/bai/${x.slug}`}>Mở bài</a></td>
        </tr>)}</tbody>
      </table></div>
      {shown.length ? null : <p className="ad-empty">{only === 'cu' ? `Không có bài nào quá ${STALE} tháng chưa xem lại.` : 'Không có bài nào.'}</p>}
      <p className="ad-muted ad-note ad-audit__tip">Số tiền gõ tay (vd. “25.000 đồng”) không tự đổi khi giá xăng, giá xe đổi. Trong trình soạn bấm “Chèn số liệu” để thay bằng ô tự cập nhật; số không có ô (giá dịch vụ, phí sửa xe…) thì kiểm lại với nguồn rồi sửa tay.</p>
    </section>

    <section className="ad-card ad-card--flush">
      <div className="ad-toolbar">
        <h2 className="ad-card__t">Link hỏng</h2>
        <button className="btn btn--secondary btn--sm" type="button" disabled={!outs.length || (!!probe && probe.done < probe.total)} aria-busy={probe && probe.done < probe.total ? true : undefined} onClick={() => runProbe(!!probe)}>
          {!outs.length ? "Bài không có link ngoài" : !probe ? `Dò ${outs.length} link ngoài` : probe.done < probe.total ? `Đang dò ${probe.done}/${probe.total}…` : 'Dò lại'}</button>
        <span className="ad-muted">Link trong web kiểm ngay; link ngoài dò thật (mỗi link tối đa 8 giây, nhớ kết quả 3 ngày).</span>
      </div>
      {broken.length ? <div className="table-wrap"><table className="table ad-table">
        <thead><tr><th>Bài</th><th>Link hỏng</th><th></th></tr></thead>
        <tbody>{broken.map((x: any) => <tr key={x.slug}>
          <td className="ad-post-title"><a href={`#/bai/${x.slug}`}>{x.title}</a></td>
          <td><ul className="ad-dead">{x.deadIn.map((u: string) => <li key={u}><span className="badge badge--danger">Trong web</span> <code>{u}</code> <span className="ad-muted">không có trang</span></li>)}
            {deadOut(x).map((u: string) => { const r = probe!.res[u]; return <li key={u}><span className="badge badge--danger">{r.status || 'Lỗi'}</span> <a href={u} target="_blank" rel="noopener">{u}</a> <span className="ad-muted">{r.error || (r.status === 404 ? 'không còn trang' : `máy chủ trả ${r.status}`)}</span></li>; })}</ul></td>
          <td className="ad-cell-act"><a className="btn btn--secondary btn--sm" href={`#/bai/${x.slug}`}>Sửa bài</a></td>
        </tr>)}</tbody>
      </table></div> : <p className="ad-empty">{probe && probe.done >= probe.total ? 'Không có link hỏng.' : deadInTotal ? '' : 'Link trong web đều đúng. Bấm “Dò link ngoài” để kiểm link sang web khác.'}</p>}
    </section>
  </>;
}
