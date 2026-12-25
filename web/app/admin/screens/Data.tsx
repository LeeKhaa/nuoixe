// Màn Số liệu: giá xăng (hiện tại + lịch sử), giá xe, cảnh báo số liệu cũ / việc cập nhật lỗi, sửa tay khi thấy sai
// (bắt buộc ghi link nguồn), lịch sử sửa, hoàn tác lần sửa tay gần nhất, bảng phí / mức phạt / giá điện.
// #/so-lieu?sua=xang hoặc ?sua=<mã xe> mở thẳng hộp sửa (lối sửa nhanh khi việc tự động cào lỗi).
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ago, dmy, fold, host, money, parseMoney, setGuard, setHashQuiet, toast, useLoad, when, type ScreenProps } from '../lib';
import { Busy, Dialog, DlgHead, ErrList, ErrorBox, Head, Loading, NewPostBtn, ReloadBtn, RunBadge, SearchIcon, Table } from '../ui';

function Diff({ a, b }: { a?: number; b?: number }) {
  if (!(a && b)) return null;
  const d = a - b;
  return d ? <span className={`ad-diff ad-diff--${d > 0 ? 'up' : 'down'}`}>{d > 0 ? '+' : '−'}{money(Math.abs(d))}</span> : <span className="ad-muted">0</span>;
}
const FOOT = 'Lưu = một commit lên GitHub, web cập nhật sau 1–2 phút.';

function EditDialog({ title, intro, children, save, onClose }: { title: string; intro: string; children: ReactNode; save: () => Promise<void>; onClose: () => void }) {
  const [errs, setErrs] = useState<string[]>([]);
  return <Dialog onClose={onClose} label={title}>
    <DlgHead>{title}</DlgHead>
    <p className="ad-muted">{intro}</p>
    <div className="ad-form">{children}</div>
    <ErrList list={errs} />
    <div className="ad-dlg__foot"><span className="ad-muted">{FOOT}</span><button className="btn btn--secondary btn--sm" type="button" data-close>Huỷ</button>
      <Busy className="btn btn--primary btn--sm" run={async () => { try { await save(); } catch (e: any) { setErrs(e.data?.errors || [e.message]); } }}>Lưu</Busy></div>
  </Dialog>;
}

function EditXang({ d, onClose, done }: { d: any; onClose: () => void; done: () => void }) {
  const x = d.xang.current, dau = d.xang.dau;
  const [v, setV] = useState({ p: money(x.price), p2: money(x.priceRegion2), d: dau ? money(dau.price) : '', d2: dau?.priceRegion2 ? money(dau.priceRegion2) : '', t: x.effective || '', u: x.source?.url || '' });
  const on = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  return <EditDialog title="Sửa giá xăng, dầu" onClose={onClose} intro="Dùng khi việc tự động lấy sai hoặc chưa lấy được giá mới. Kỳ áp dụng mới thì kỳ đang dùng chuyển thành “kỳ trước”."
    save={async () => {
      await api('data', { method: 'POST', body: { kind: 'xang', sha: d.xang.sha, price: parseMoney(v.p), priceRegion2: v.p2.trim() ? parseMoney(v.p2) : '', dau: v.d.trim() ? parseMoney(v.d) : '', dauRegion2: v.d2.trim() ? parseMoney(v.d2) : '', effective: v.t.slice(0, 16), url: v.u.trim() } });
      toast('Đã lưu giá xăng. Web cập nhật sau 1–2 phút.', 'success'); done();
    }}>
    <label className="ad-lbl" htmlFor="x-p">Xăng vùng 1 (đ/lít)</label><input className="ad-input ad-input--num" id="x-p" inputMode="numeric" value={v.p} onChange={on('p')} autoFocus />
    <label className="ad-lbl" htmlFor="x-p2">Xăng vùng 2 (đ/lít)</label><input className="ad-input ad-input--num" id="x-p2" inputMode="numeric" value={v.p2} onChange={on('p2')} />
    {dau && <><label className="ad-lbl" htmlFor="x-d">Dầu DO 0,05S-II vùng 1 (đ/lít)</label><input className="ad-input ad-input--num" id="x-d" inputMode="numeric" value={v.d} onChange={on('d')} />
      <label className="ad-lbl" htmlFor="x-d2">Dầu DO 0,05S-II vùng 2 (đ/lít)</label><input className="ad-input ad-input--num" id="x-d2" inputMode="numeric" value={v.d2} onChange={on('d2')} /></>}
    <label className="ad-lbl" htmlFor="x-t">Áp dụng từ</label><input className="ad-input" id="x-t" type="datetime-local" value={v.t} onChange={on('t')} />
    <label className="ad-lbl" htmlFor="x-u">Link nguồn (thông cáo giá)</label><input className="ad-input" id="x-u" type="url" value={v.u} onChange={on('u')} placeholder="https://…" />
  </EditDialog>;
}

function EditXe({ d, mo, onClose, done }: { d: any; mo: any; onClose: () => void; done: () => void }) {
  const [vers, setVers] = useState<string[]>(mo.versions.map((x: any) => money(x.price)));
  const [mn, setMn] = useState(money(mo.price.min)); const [mx, setMx] = useState(money(mo.price.max));
  const [u, setU] = useState(mo.sources[0]?.url || ''); const [n, setN] = useState('');
  return <EditDialog title={`Sửa giá ${mo.brand} ${mo.name}`} onClose={onClose} intro="Giá đề xuất của hãng (đồng, đã gồm VAT). Khoảng giá tự tính lại từ các phiên bản. Ghi link trang giá đã xem."
    save={async () => {
      await api('data', { method: 'POST', body: { kind: 'xe', sha: d.xe.sha, slug: mo.slug, url: u.trim(), sourceName: n.trim(),
        ...(mo.versions.length ? { versions: vers.map(parseMoney) } : { min: parseMoney(mn), max: parseMoney(mx) }) } });
      toast(`Đã lưu giá ${mo.name}. Web cập nhật sau 1–2 phút.`, 'success'); done();
    }}>
    {mo.versions.length ? mo.versions.map((x: any, i: number) => <Fragment key={x.name}>
      <label className="ad-lbl" htmlFor={`v-${i}`}>{x.name}</label>
      <input className="ad-input ad-input--num" id={`v-${i}`} inputMode="numeric" value={vers[i]} autoFocus={i === 0} onChange={(e) => setVers(vers.map((y, j) => (j === i ? e.target.value : y)))} /></Fragment>)
      : <><label className="ad-lbl" htmlFor="v-min">Giá thấp nhất</label><input className="ad-input ad-input--num" id="v-min" inputMode="numeric" value={mn} onChange={(e) => setMn(e.target.value)} autoFocus />
        <label className="ad-lbl" htmlFor="v-max">Giá cao nhất</label><input className="ad-input ad-input--num" id="v-max" inputMode="numeric" value={mx} onChange={(e) => setMx(e.target.value)} /></>}
    <label className="ad-lbl" htmlFor="v-u">Link nguồn</label><input className="ad-input" id="v-u" type="url" value={u} onChange={(e) => setU(e.target.value)} placeholder="https://…" />
    <label className="ad-lbl" htmlFor="v-n">Tên nguồn <span className="ad-muted">khi là link mới</span></label><input className="ad-input" id="v-n" value={n} onChange={(e) => setN(e.target.value)} placeholder="Ví dụ: Honda Việt Nam – bảng giá" />
  </EditDialog>;
}

// ---------- Bảng phí, mức phạt, giá điện (sửa từng số ngay trong bảng) ----------
type Field = { path: (string | number)[]; label: string; kind: 'int' | 'dec' | 'rate'; value: number };
const pct = (v: number) => `${+(v * 100).toFixed(4)}`.replace('.', ',');
const showVal = (f: Field, v = f.value) => (f.kind === 'rate' ? `${pct(v)}%` : f.kind === 'dec' ? String(v).replace('.', ',') : money(v));
const inVal = (f: Field) => (f.kind === 'rate' ? pct(f.value) : f.kind === 'dec' ? String(f.value).replace('.', ',') : money(f.value));
function readVal(f: Field, s: string) {
  const t = String(s).trim();
  if (f.kind === 'int') return parseMoney(t);
  const n = /^\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : NaN;
  return f.kind === 'rate' ? +(n / 100).toFixed(8) : n;
}

function Tables({ tables, bang, setBang }: { tables: any[]; bang: string; setBang: (s: string) => void }) {
  const L = useLoad(() => api(`data/bang?id=${encodeURIComponent(bang)}`), [bang]);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(false);
  const [typed, setTyped] = useState<Map<string, string>>(new Map());
  const [src, setSrc] = useState({ u: '', n: '' });
  const [errs, setErrs] = useState<string[]>([]);
  const t = L.data;
  const fp = new Map<string, Field & { record: string }>(t ? t.records.flatMap((r: any) => r.fields.map((f: Field) => [JSON.stringify(f.path), { ...f, record: r.label }])) : []);
  const changes = [...typed].map(([k, s]) => { const f = fp.get(k)!; return { path: f.path, value: readVal(f, s), f }; }).filter((c) => c.value !== c.f.value);
  const ref = useRef(changes.length); ref.current = editing ? changes.length : 0;
  useEffect(() => { setGuard(() => ref.current > 0); return () => setGuard(null); }, []);
  const reset = () => { setEditing(false); setTyped(new Map()); setErrs([]); setSrc({ u: '', n: '' }); };
  const bad = changes.filter((c) => !Number.isFinite(c.value));
  const rows = t ? t.records.filter((r: any) => !q || fold(`${r.label} ${r.hint}`).includes(fold(q))) : [];
  const undo = t?.commits[0] && /^Sửa số liệu:/.test(t.commits[0].message) ? t.commits[0].sha : '';
  return <section className="ad-card ad-card--flush" id="bang">
    <div className="ad-toolbar">
      <h2 className="ad-card__t">Bảng phí, mức phạt, giá điện</h2>
      <label className="visually-hidden" htmlFor="bg-id">Chọn bảng</label>
      <select className="select ad-select" id="bg-id" value={bang} onChange={(e) => {
        if (editing && changes.length && !confirm('Bỏ các số vừa sửa?')) return;
        reset(); setQ(''); setBang(e.target.value);
      }}>{tables.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
      <label className="field__control ad-search"><SearchIcon /><input className="field__input" type="search" placeholder="Tìm mục" aria-label="Tìm mục trong bảng" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <button className="btn btn--secondary btn--sm" type="button" disabled={!t || editing} onClick={() => setEditing(true)}>Sửa số</button>
    </div>
    {L.error ? <ErrorBox e={L.error} /> : !t || L.loading ? <Loading /> : <div>
      <p className="ad-bg-meta">{t.note ? `${t.note} ` : ''}<span className="ad-muted">Cập nhật {dmy(t.updated)} · tệp <code>{t.path}</code>{t.page ? <> · <a href={t.page} target="_blank" rel="noopener">Xem trên web ↗</a></> : null}</span></p>
      {editing ? <div className="ad-bgbar" role="region" aria-label="Lưu thay đổi">
        <div className="ad-bgbar__f"><label className="ad-lbl" htmlFor="bg-u">Link nguồn có số mới <span className="ad-muted">(bắt buộc)</span></label><input className="ad-input" id="bg-u" type="url" value={src.u} onChange={(e) => setSrc({ ...src, u: e.target.value })} placeholder="https://… văn bản, thông cáo hoặc bài báo" /></div>
        <div className="ad-bgbar__f ad-bgbar__f--sm"><label className="ad-lbl" htmlFor="bg-n">Tên nguồn</label><input className="ad-input" id="bg-n" value={src.n} onChange={(e) => setSrc({ ...src, n: e.target.value })} placeholder="Ví dụ: Báo Dân trí" /></div>
        <div className="ad-bgbar__act"><span className="ad-muted">{changes.length ? `${changes.length} số đã đổi${bad.length ? ` · ${bad.length} ô gõ sai` : ''}` : 'Chưa đổi số nào'}</span>
          <button className="btn btn--secondary btn--sm" type="button" onClick={() => { if (!changes.length || confirm('Bỏ các số vừa sửa?')) reset(); }}>Huỷ</button>
          <Busy className="btn btn--primary btn--sm" disabled={!changes.length || bad.length > 0} run={async () => {
            if (!/^https:\/\//.test(src.u.trim())) { setErrs(['Cần link nguồn https có số mới.']); return; }
            const list = changes.map((c) => `• ${c.f.record} · ${c.f.label}: ${showVal(c.f)} → ${showVal(c.f, c.value)}`).join('\n');
            if (!confirm(`Lưu ${changes.length} số vào “${t.title}”?\n\n${list}`)) return;
            try {
              const r = await api('data/bang', { method: 'POST', body: { id: t.id, sha: t.sha, url: src.u.trim(), sourceName: src.n.trim(), changes: changes.map(({ path, value }) => ({ path, value })) } });
              toast(`Đã lưu ${r.changed} số. Web cập nhật sau 1–2 phút.${r.notes?.length ? ` ${r.notes[0]}` : ''}`, 'success');
              reset(); await L.reload();
            } catch (e: any) { setErrs(e.data?.errors || [e.message]); }
          }}>Lưu</Busy></div>
        <ErrList list={errs} />
        <p className="ad-muted ad-bgbar__note">Lưu = một commit lên GitHub, web cập nhật sau 1–2 phút. Ngày cập nhật và nguồn của mục đã sửa đổi theo link này (nguồn là văn bản pháp luật thì giữ nguyên, link ghi trong commit).</p>
      </div> : null}
      <Table className={`ad-bg${editing ? ' is-editing' : ''}`}>
        <thead><tr><th>Mục</th><th>Số đang dùng</th><th>Căn cứ</th></tr></thead>
        <tbody>{rows.map((r: any) => <tr key={r.label}><td><b>{r.label}</b></td><td><div className="ad-bgfs">{r.fields.map((f: Field) => {
          const k = JSON.stringify(f.path);
          if (!editing) return <span key={k} className="ad-bgv"><small>{f.label}</small><b>{showVal(f)}</b></span>;
          const c = changes.find((x) => JSON.stringify(x.path) === k);
          const big = c && Number.isFinite(c.value) && c.f.value && (c.value / c.f.value > 2 || c.value / c.f.value < 0.5);
          return <label key={k} className="ad-bgf" title={c ? `Cũ: ${showVal(c.f)}${big ? ' · thay đổi lớn, kiểm tra lại' : ''}` : ''}><span>{f.label}{f.kind === 'rate' ? ' (%)' : ''}</span>
            <input className={`ad-input ad-input--num ad-input--sm${c ? ' is-changed' : ''}${big ? ' is-big' : ''}`} inputMode="decimal" aria-invalid={c && !Number.isFinite(c.value) ? true : undefined}
              value={typed.get(k) ?? inVal(f)} aria-label={`${r.label} · ${f.label}`} onChange={(e) => setTyped(new Map(typed).set(k, e.target.value))} /></label>;
        })}</div></td><td className="ad-muted ad-bg-hint">{r.hint}</td></tr>)}</tbody>
      </Table>
      {rows.length ? null : <p className="ad-empty">Không có mục nào khớp.</p>}
      <div className="ad-bg-hist">
        <h3 className="ad-h3">Lần sửa gần đây</h3>
        <ul className="ad-feed">{t.commits.length ? t.commits.map((c: any) => <li key={c.sha} className="ad-feed__row">
          <span><a href={c.url} target="_blank" rel="noopener"><b>{c.message}</b></a><small>{c.author} · <span title={when(c.at)}>{ago(c.at)}</span></small></span>
          {c.sha === undo && !editing ? <Busy className="btn btn--ghost btn--sm" run={async () => {
            if (!confirm(`Hoàn tác “${c.message}”? Bảng quay về như trước lần sửa này.`)) return;
            try { await api('data/undo', { method: 'POST', body: { commit: c.sha } }); toast('Đã hoàn tác. Web cập nhật sau 1–2 phút.', 'success'); await L.reload(); }
            catch (e: any) { toast(e.message, 'danger'); }
          }}>Hoàn tác</Busy> : null}
        </li>) : <li className="ad-muted">Chưa có</li>}</ul>
      </div>
    </div>}
  </section>;
}

function RunJob({ file }: { file: string }) {
  const [sent, setSent] = useState(false);
  return <Busy disabled={sent} run={async () => {
    try { await api('run', { method: 'POST', body: { file } }); toast('Đã gửi lệnh chạy. Kết quả hiện sau 1–2 phút.', 'success'); setSent(true); }
    catch (e: any) { toast(e.message, 'danger'); }
  }}>{sent ? 'Đã gửi' : 'Chạy lại'}</Busy>;
}

export default function Data({ q: params }: ScreenProps) {
  const L = useLoad(() => api('data'));
  const [q, setQ] = useState(params.get('q') || '');
  const [old, setOld] = useState(params.get('cu') === '1');
  const [bang, setBang] = useState(params.get('bang') || '');
  const [edit, setEdit] = useState<string | null>(params.get('sua'));
  const d = L.data;
  const firstBang = d?.tables[0]?.id || '';
  useEffect(() => {
    if (!d) return;
    const qs = new URLSearchParams(Object.entries({ q, cu: old ? '1' : '', bang: bang === firstBang ? '' : bang }).filter(([, v]) => v)).toString();
    setHashQuiet(`#/so-lieu${qs ? `?${qs}` : ''}`);
  }, [q, old, bang, d, firstBang]);
  const head = <Head title="Số liệu" sub="Số dùng để tính trên toàn web. Việc tự động cập nhật theo lịch; thấy sai thì sửa tay ở đây, mỗi lần sửa ghi kèm nguồn và hoàn tác được."><NewPostBtn /><ReloadBtn reload={() => L.reload()} /></Head>;
  if (L.error) return <>{head}<ErrorBox e={L.error} /></>;
  if (!d) return <>{head}<Loading /></>;
  const x = d.xang.current;
  const undoable = new Set([d.xang.commits[0], d.xe.commits[0]].filter((c: any) => c && /^Sửa giá (xăng|xe):/.test(c.message)).map((c: any) => c.sha));
  const commits = [...d.xang.commits.map((c: any) => ({ ...c, kind: 'Giá xăng' })), ...d.xe.commits.map((c: any) => ({ ...c, kind: 'Giá xe' }))]
    .sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 8);
  const stale = d.xe.models.filter((mo: any) => mo.stale).length;
  const list = d.xe.models.filter((mo: any) => (!old || mo.stale) && (!q || fold(`${mo.brand} ${mo.name} ${mo.slug}`).includes(fold(q))));
  const editXe = edit && edit !== 'xang' ? d.xe.models.find((mo: any) => mo.slug === edit && mo.price) : null;
  const done = () => { setEdit(null); L.reload(); };
  return <>
    {head}
    {d.warnings.length ? <div className="ad-warns">{d.warnings.map((w: any) => <div key={w.text} className={`alert alert--${w.level}`} role={w.level === 'danger' ? 'alert' : 'status'}><p>{w.text}{w.url ? <> <a href={w.url} target="_blank" rel="noopener">Xem lần chạy ↗</a></> : null}</p></div>)}</div>
      : <div className="alert alert--success ad-warns"><p>Số liệu đều mới, các việc cập nhật chạy bình thường.</p></div>}
    <div className="ad-grid2 ad-grid2--wide">
      <section className="ad-card">
        <div className="ad-card__head ad-card__head--btn"><h2>Giá xăng, dầu</h2><span className="ad-muted">{x.product || 'RON 95'}</span><button className="btn btn--secondary btn--sm" type="button" onClick={() => setEdit('xang')}>Sửa giá</button></div>
        <div className="ad-kpis">
          <div><span className="ad-kpi__l">Vùng 1</span><b className="ad-kpi__v">{money(x.price)} <small>đ/lít</small></b><span className="ad-kpi__n">{x.previous ? <><Diff a={x.price} b={x.previous.price} /> so với kỳ trước</> : null}</span></div>
          <div><span className="ad-kpi__l">Vùng 2</span><b className="ad-kpi__v">{x.priceRegion2 ? <>{money(x.priceRegion2)} <small>đ/lít</small></> : '—'}</b><span className="ad-kpi__n">{x.previous?.priceRegion2 ? <><Diff a={x.priceRegion2} b={x.previous.priceRegion2} /> so với kỳ trước</> : null}</span></div>
          <div><span className="ad-kpi__l">Áp dụng từ</span><b className="ad-kpi__v ad-kpi__v--sm">{when(x.effective)}</b><span className="ad-kpi__n">{ago(`${x.effective}:00+07:00`)}</span></div>
        </div>
        {d.xang.dau && <p>Dầu DO 0,05S-II: <b>{money(d.xang.dau.price)}</b> đ/lít (vùng 1), <b>{money(d.xang.dau.priceRegion2)}</b> đ/lít (vùng 2), từ {when(d.xang.dau.effective)}</p>}
        <p className="ad-src">Nguồn: <a href={x.source?.url} target="_blank" rel="noopener">{x.source?.name || host(x.source?.url)} ↗</a> · tra ngày {dmy(x.source?.accessed)}</p>
        <h3 className="ad-h3">Các kỳ điều chỉnh</h3>
        <Table className="ad-table--num">
          <thead><tr><th>Áp dụng từ</th><th>Vùng 1</th><th>Chênh</th><th>Vùng 2</th><th></th></tr></thead>
          <tbody>{d.xang.history.map((h: any, i: number) => <tr key={h.effective}><td>{when(h.effective)}</td><td><b>{money(h.price)}</b></td><td><Diff a={h.price} b={d.xang.history[i + 1]?.price} /></td><td>{h.priceRegion2 ? money(h.priceRegion2) : '—'}</td>
            <td className="ad-cell-act">{h.url ? <a className="ad-ext" href={h.url} target="_blank" rel="noopener" title="Thông cáo" aria-label={`Thông cáo giá kỳ ${dmy(h.effective)}`}>↗</a> : null}</td></tr>)}</tbody>
        </Table>
      </section>
      <div className="ad-stack">
        <section className="ad-card">
          <div className="ad-card__head"><h2>Việc cập nhật</h2></div>
          {([['Cập nhật giá xăng', 'cap-nhat-xang.yml', d.xang.runs, 'mỗi ngày 15:05'], ['Cập nhật giá xe', 'cap-nhat-xe.yml', d.xe.runs, 'thứ Hai 8:41']] as [string, string, any[], string][]).map(([t, f, runs, lich]) =>
            <div key={f} className="ad-job">
              <div className="ad-card__row"><span><b>{t}</b><small className="ad-sub">{lich}</small></span><RunJob file={f} /></div>
              <ol className="ad-runs">{runs.length ? runs.map((r) => <li key={r.url}><a href={r.url} target="_blank" rel="noopener"><RunBadge r={r} /></a><span title={when(r.at)}>{ago(r.at)}</span></li>) : <li className="ad-muted">Chưa chạy lần nào</li>}</ol>
            </div>)}
        </section>
        <section className="ad-card">
          <div className="ad-card__head"><h2>Lịch sử thay đổi</h2><span className="ad-muted">Việc tự động và sửa tay</span></div>
          <ul className="ad-feed">{commits.map((c) => <li key={c.sha} className="ad-feed__row">
            <span><a href={c.url} target="_blank" rel="noopener"><b>{c.message}</b></a><small>{c.kind} · {c.author} · <span title={when(c.at)}>{ago(c.at)}</span></small></span>
            {undoable.has(c.sha) ? <Busy className="btn btn--ghost btn--sm" run={async () => {
              if (!confirm(`Hoàn tác “${c.message}”? Số liệu quay về như trước lần sửa này.`)) return;
              try { await api('data/undo', { method: 'POST', body: { commit: c.sha } }); toast('Đã hoàn tác. Web cập nhật sau 1–2 phút.', 'success'); await L.reload(); }
              catch (e: any) { toast(e.message, 'danger'); }
            }}>Hoàn tác</Busy> : null}
          </li>)}</ul>
        </section>
      </div>
    </div>
    <section className="ad-card ad-card--flush">
      <div className="ad-toolbar">
        <h2 className="ad-card__t">Giá xe <span className="ad-muted">· {d.xe.models.length} xe · cập nhật {dmy(d.xe.updated)}</span></h2>
        <label className="field__control ad-search"><SearchIcon /><input className="field__input" id="xe-q" type="search" placeholder="Tìm xe" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm xe" /></label>
        <label className="ad-radio"><input type="checkbox" checked={old} onChange={(e) => setOld(e.target.checked)} /> Chỉ xe lâu chưa kiểm ({stale})</label>
      </div>
      <Table className="ad-posts ad-xe">
        <thead><tr><th>Xe</th><th>Tình trạng</th><th>Giá đề xuất</th><th>Phiên bản</th><th>Nguồn</th><th></th></tr></thead>
        <tbody>{list.map((mo: any) => <tr key={mo.slug}>
          <td><b>{mo.brand} {mo.name}</b><small className="ad-sub">{mo.slug}</small></td>
          <td>{mo.status === 'dang-ban' ? <span className="badge badge--success">Đang bán</span> : <span className="badge badge--neutral">Ngừng bán</span>}</td>
          <td className="ad-nowrap">{mo.price ? <><b>{money(mo.price.min)}</b>{mo.price.max !== mo.price.min ? ` – ${money(mo.price.max)}` : ''}</> : <span className="ad-muted">—</span>}</td>
          <td>{mo.versions.length ? mo.versions.map((v: any) => <span key={v.name} className="ad-ver">{v.name}: {money(v.price)}</span>) : <span className="ad-muted">Không chia bản</span>}</td>
          <td>{mo.sources.slice(0, 2).map((s: any, i: number) => <span key={s.url}>{i ? ', ' : ''}<a href={s.url} target="_blank" rel="noopener">{host(s.url)}</a></span>)}<small className="ad-sub">tra {dmy(mo.accessed)}{mo.stale ? <> <span className="badge badge--warning">Lâu chưa kiểm</span></> : null}</small></td>
          <td className="ad-cell-act">{mo.price ? <button className="btn btn--secondary btn--sm" type="button" onClick={() => setEdit(mo.slug)}>Sửa giá</button> : null}</td>
        </tr>)}</tbody>
      </Table>
      {list.length ? null : <p className="ad-empty">Không có xe nào khớp.</p>}
    </section>
    {d.tables.length ? <Tables tables={d.tables} bang={bang || firstBang} setBang={setBang} /> : null}
    {edit === 'xang' ? <EditXang d={d} onClose={() => setEdit(null)} done={done} /> : null}
    {editXe ? <EditXe d={d} mo={editXe} onClose={() => setEdit(null)} done={done} /> : null}
  </>;
}
