// Màn Lượt dùng: số người mở và dùng từng công cụ, thi thử bằng lái, link lỗi 404 (đếm ẩn danh: worker/so-lieu.js).
// Link lỗi 404 có nút thêm chuyển hướng 301 (ghi vào public/_redirects qua GitHub: worker/admin-luot.js).
import { useState } from 'react';
import { api, meta, money, toast, useLoad, type ScreenProps } from '../lib';
import { Delta, Dialog, DlgHead, ErrorBox, Head, Loading, ReloadBtn } from '../ui';
import { pathOf, suggest } from '../luot-util';

const PERIODS = [7, 28, 90];
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
const KIND: Record<string, string> = { 'xe-may': 'Xe máy', 'o-to': 'Ô tô' };

function Change({ cur, prev }: { cur: number; prev: number }) {
  if (!prev) return <span className="ad-muted">{cur ? 'mới' : '—'}</span>;
  const d = (cur - prev) / prev;
  return Math.abs(d) < 0.05 ? <Delta good={null} /> : <Delta good={d > 0}>{Math.round(Math.abs(d) * 100)}%</Delta>;
}

function label(name: string, m: any) {
  const p = pathOf(name);
  if (m.tools?.[p]) return m.tools[p];
  if (name === 'trang-chu') return 'Trang chủ';
  if (name === 'gia-lan-banh.xe') return 'Giá lăn bánh từng xe máy';
  if (name === 'so-sanh-o-to.xe') return 'So sánh từng cặp ô tô';
  const g = name.match(/^thi-bang-lai-(xe-may|o-to)(?:\.(.+))?$/);
  if (g) {
    const sub = ({ 'thi-thu': 'Thi thử', 'on-tap': 'Ôn câu sai', 'luyen-sa-hinh': 'Luyện sa hình', 'meo-nho': 'Mẹo nhớ', cau: 'Trang từng câu' } as Record<string, string>)[g[2]] || (g[2] ? `Chương ${g[2].replace(/-/g, ' ')}` : 'Tổng quan');
    return `Thi bằng lái ${KIND[g[1]].toLowerCase()}: ${sub}`;
  }
  return p;
}

function RedirectDialog({ from, paths, onDone }: { from: string; paths: string[]; onDone: (ok: boolean) => void }) {
  const [to, setTo] = useState(suggest(from, paths));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = paths.includes(to.trim());
  return <Dialog onClose={() => onDone(false)} label="Chuyển hướng link lỗi">
    <DlgHead>Chuyển hướng link lỗi</DlgHead>
    <p className="ad-dlg__lead"><code>{from}</code> sẽ tự chuyển (301) tới trang bạn chọn. Ghi vào <code>public/_redirects</code> trên GitHub, web cập nhật sau 1–2 phút.</p>
    <label className="ad-lbl ad-lbl--plain" htmlFor="rd-to">Trang đích</label>
    <input className="ad-input" id="rd-to" list="rd-paths" value={to} autoComplete="off" spellCheck={false} onChange={(e) => { setTo(e.target.value); setErr(''); }} />
    <datalist id="rd-paths">{paths.map((p) => <option key={p} value={p} />)}</datalist>
    <p className="ad-muted ad-luot__msg">{err || (ok ? 'Trang này có trên web.' : 'Chưa có trang này trên web: chọn trong danh sách gợi ý.')}</p>
    <div className="ad-dlg__foot"><button className="btn btn--secondary btn--sm" type="button" data-close>Huỷ</button>
      <button className="btn btn--primary btn--sm" type="button" disabled={!ok || busy} aria-busy={busy || undefined} onClick={async () => {
        setBusy(true);
        try {
          const r = await api('redirect', { method: 'POST', body: { from, to: to.trim() } });
          toast(r.unchanged ? 'Đã có chuyển hướng này rồi.' : `Đã thêm: ${from} → ${r.to}. Web cập nhật sau 1–2 phút.`, 'success');
          onDone(true);
        } catch (e: any) { setErr(e.message); setBusy(false); }
      }}>Thêm chuyển hướng</button></div>
  </Dialog>;
}

export default function Usage({ q }: ScreenProps) {
  const days = PERIODS.includes(Number(q.get('ngay'))) ? Number(q.get('ngay')) : 28;
  const L = useLoad(() => Promise.all([api(`luot-dung?days=${days}`), meta()]));
  const [redir, setRedir] = useState<string | null>(null);
  const head = <Head title="Lượt dùng" sub="Người đọc mở và dùng công cụ nào, link nào bị lỗi. Đếm ẩn danh: không cookie, không lưu IP hay số người dùng nhập; bỏ qua bot và trình duyệt bật “Không theo dõi”.">
    <div className="segmented ad-seg" role="tablist" aria-label="Khoảng thời gian">{PERIODS.map((p) => <a key={p} className="segmented__item" role="tab" href={`#/luot-dung?ngay=${p}`} aria-selected={p === days}>{p} ngày</a>)}</div>
    <ReloadBtn reload={() => L.reload()} />
  </Head>;
  if (L.error) return <>{head}<ErrorBox e={L.error} /></>;
  if (!L.data) return <>{head}<Loading /></>;
  const [d, m] = L.data;
  const tools = d.items.filter((x: any) => !x.name.startsWith('thi.')).filter((x: any) => x.xem || x.dung || x.prev.xem || x.prev.dung).sort((a: any, b: any) => b.xem - a.xem || b.dung - a.dung);
  const ev = Object.fromEntries(d.items.filter((x: any) => x.name.startsWith('thi.')).map((x: any) => [x.name, x]));
  const n = (k: string) => ev[k]?.ev || 0;
  const exams: any[] = [];
  for (const kind of Object.keys(KIND)) for (const h of kind === 'o-to' ? ['b'] : ['a1', 'a']) {
    const start = n(`thi.${kind}.bat-dau.${h}`), pass = n(`thi.${kind}.dat.${h}`), fail = n(`thi.${kind}.truot.${h}`);
    if (start || pass || fail) exams.push({ kind, h, start, pass, fail, done: pass + fail });
  }
  const sum = (f: (x: any) => number) => tools.reduce((a: number, x: any) => a + f(x), 0);
  const xem = sum((x) => x.xem), dung = sum((x) => x.dung), pxem = sum((x) => x.prev.xem);
  const done = exams.reduce((a, x) => a + x.done, 0), passed = exams.reduce((a, x) => a + x.pass, 0);
  const empty = !xem && !dung && !exams.length && !d.notFound.length;
  const paths = (m.paths || []).filter((p: string) => !p.startsWith('/admin'));
  return <>
    {head}
    {empty ? <p className="alert alert--info ad-luot__empty">Chưa có lượt nào trong {days} ngày qua. Bộ đếm bắt đầu từ lúc bản có tính năng này lên web, số sẽ hiện dần.</p> : null}
    <div className="stats ad-stats">
      <div className="stat"><span className="stat__label">Mở trang công cụ</span><span className="stat__value">{money(xem)}</span><span className="stat__note"><Change cur={xem} prev={pxem} /> so với {days} ngày trước đó</span></div>
      <div className="stat"><span className="stat__label">Có bấm, nhập để dùng</span><span className="stat__value">{money(dung)}</span><span className="stat__note">{pct(dung, xem)} số lượt mở trang</span></div>
      <div className="stat"><span className="stat__label">Bài thi thử đã nộp</span><span className="stat__value">{money(done)}</span><span className="stat__note">{done ? `${pct(passed, done)} đạt` : 'chưa có'}</span></div>
      <div className="stat"><span className="stat__label">Link lỗi 404</span><span className="stat__value">{money(d.notFound.reduce((a: number, x: any) => a + x.n, 0))}</span><span className="stat__note">{d.notFound.length ? `${new Set(d.notFound.map((x: any) => x.path)).size} đường dẫn` : 'không có'}</span></div>
    </div>
    <div className="ad-luot">
      <section className="ad-card ad-card--flush">
        <div className="ad-card__head"><h2>Công cụ</h2><span className="ad-muted">{d.start.split('-').reverse().join('/')} – hôm nay · sắp theo lượt mở</span></div>
        {tools.length ? <div className="table-wrap"><table className="table ad-table">
          <thead><tr><th>Trang</th><th className="is-num">Mở trang</th><th className="is-num">Dùng</th><th className="is-num">Tỉ lệ dùng</th><th className="is-num">Dùng so với kỳ trước</th></tr></thead>
          <tbody>{tools.map((x: any) => <tr key={x.name}><td><b>{label(x.name, m)}</b><small className="ad-muted ad-luot__path"><a href={pathOf(x.name).replace(/^\/(gia-lan-banh|so-sanh-o-to)\/xe$/, '/$1')} target="_blank" rel="noopener">{pathOf(x.name)}</a></small></td>
            <td className="is-num">{money(x.xem)}</td><td className="is-num">{money(x.dung)}</td><td className="is-num">{pct(x.dung, x.xem)}</td><td className="is-num"><Change cur={x.dung} prev={x.prev.dung} /></td></tr>)}</tbody>
        </table></div> : <p className="ad-empty">Chưa có lượt mở trang công cụ.</p>}
      </section>
      <section className="ad-card ad-card--flush">
        <div className="ad-card__head"><h2>Thi thử bằng lái</h2><span className="ad-muted">Lưu vào máy để thi khi mất mạng: {money(n('thi.luu-may'))} lần</span></div>
        {exams.length ? <div className="table-wrap"><table className="table ad-table">
          <thead><tr><th>Hạng</th><th className="is-num">Bắt đầu thi</th><th className="is-num">Nộp bài</th><th className="is-num">Tỉ lệ làm hết bài</th><th className="is-num">Đạt</th><th className="is-num">Tỉ lệ đạt</th></tr></thead>
          <tbody>{exams.map((x) => <tr key={x.kind + x.h}><td><b>{KIND[x.kind]} hạng {x.h.toUpperCase()}</b></td><td className="is-num">{money(x.start)}</td><td className="is-num">{money(x.done)}</td><td className="is-num">{pct(x.done, x.start)}</td><td className="is-num">{money(x.pass)}</td><td className="is-num">{pct(x.pass, x.done)}</td></tr>)}</tbody>
        </table></div> : <p className="ad-empty">Chưa có bài thi thử nào.</p>}
      </section>
      <section className="ad-card ad-card--flush" id="ld-404">
        <div className="ad-card__head"><h2>Link lỗi 404</h2><span className="ad-muted">Người đọc mở đường dẫn không có trang. Thêm chuyển hướng 301 về trang đúng để không mất người đọc.</span></div>
        {d.notFound.length ? <div className="table-wrap"><table className="table ad-table">
          <thead><tr><th>Đường dẫn lỗi</th><th>Đến từ</th><th className="is-num">Lượt</th><th>Lần gần nhất</th><th></th></tr></thead>
          <tbody>{d.notFound.map((x: any) => <tr key={x.path + x.ref}><td><code>{x.path}</code></td><td>{x.ref || <span className="ad-muted">gõ thẳng hoặc không rõ</span>}</td><td className="is-num">{money(x.n)}</td><td>{x.last.split('-').reverse().join('/')}</td>
            <td className="ad-cell-act"><button className="btn btn--secondary btn--sm" type="button" onClick={() => setRedir(x.path)}>Chuyển hướng…</button></td></tr>)}</tbody>
        </table></div> : <p className="ad-empty">Không có link lỗi nào.</p>}
      </section>
    </div>
    {redir ? <RedirectDialog from={redir} paths={paths} onDone={(ok) => { setRedir(null); if (ok) L.reload(); }} /> : null}
  </>;
}
