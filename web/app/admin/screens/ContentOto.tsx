// Tab Ô tô của màn Nội dung (#/noi-dung?muc=o-to): mẫu xe, hãng và nguồn giá, cặp so sánh.
// Danh sách và giá đọc từ GitHub (worker/admin-oto.js); tình trạng thông số, ảnh đọc /admin/o-to.json của bản web đang chạy.
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { api, dmy, fold, money, saveContent, toast, useLoad } from '../lib';
import { Busy, ErrorBox, Ext, Field, Loading, Table, Tabs, type Ver, VersionRows } from '../ui';

type Source = { name: string; url: string; accessed: string; kind: string };
type Brand = { name: string; label: string; note?: string; sources: Source[] };
type Row = { slug: string; brand: string; name: string; n: number; min: number; max: number; accessed: string; kind: string };
type Status = { thumb: string | null; colors: number; spin: boolean; spec: number; missing: string[]; specUrl: string | null; seats: { min: number; max: number } | null; kieu: string | null };
type List = { sha: string; kinds: Record<string, string>; bodies: Record<string, string>; brands: Brand[]; list: Row[]; pairs: [string, string][]; checked: string | null };
type Ev = ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;

const STALE_DAYS = 30;
const stale = (x: Row) => Date.now() - Date.parse(x.accessed) > STALE_DAYS * 86400e3;
const trieu = (n: number) => `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`;
const stop = (e: FormEvent) => e.preventDefault();

// Dữ liệu còn thiếu: vừa là nhãn ở từng dòng, vừa là bộ lọc
const GAPS: [string, string, (x: Row, s?: Status) => boolean][] = [
  ['thong-so', 'Chưa có thông số', (_, s) => !!s && !s.spec],
  ['ban', 'Có bản thiếu thông số', (_, s) => !!s && s.spec > 0 && s.missing.length > 0],
  ['cho', 'Chưa rõ số chỗ', (_, s) => !!s && !s.seats],
  ['khoang', 'Chỉ có khoảng giá', (x) => !x.n],
  ['anh', 'Chưa có ảnh', (_, s) => !s || !s.colors],
  ['xoay', 'Chưa xoay 360°', (_, s) => !!s && s.colors > 0 && !s.spin],
  ['cu', `Giá tra quá ${STALE_DAYS} ngày`, (x) => stale(x)],
];
const JOBS: [string, string][] = [['cap-nhat-gia-o-to.yml', 'Kiểm giá'], ['cap-nhat-thong-so-o-to.yml', 'Cập nhật thông số'], ['tai-anh-o-to.yml', 'Tải ảnh']];

export function OtoTab({ q }: { q: URLSearchParams }) {
  const L = useLoad(() => Promise.all([api<List>('noi-dung/o-to'), fetch('/admin/o-to.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))]));
  const [view, setView] = useState('mau');
  const [edit, setEdit] = useState<string | null>(q.get('sua')); // mã xe, '' = thêm mới, null = danh sách
  if (L.error) return <ErrorBox e={L.error} />;
  if (!L.data) return <Loading />;
  const [d, status] = L.data as [List, Record<string, Status>];
  const back = () => { setEdit(null); L.reload(true); };
  if (edit !== null) return <OtoForm slug={edit} d={d} status={status[edit]} onDone={back} />;
  return <>
    <Tabs className="ad-tabs" items={[['mau', `Mẫu xe (${d.list.length})`], ['hang', `Hãng (${d.brands.length})`], ['cap', `Cặp so sánh (${d.pairs.length})`]]} value={view} onChange={setView} />
    {view === 'mau' ? <Models d={d} status={status} onEdit={setEdit} /> : view === 'hang' ? <Brands d={d} onSaved={back} /> : <Pairs d={d} onSaved={back} />}
  </>;
}

// ---------- Danh sách mẫu xe ----------
function Models({ d, status, onEdit }: { d: List; status: Record<string, Status>; onEdit: (slug: string) => void }) {
  const [text, setText] = useState('');
  const [brand, setBrand] = useState('');
  const [gap, setGap] = useState('');
  const has = GAPS.find(([k]) => k === gap)?.[2];
  const list = d.list.filter((x) => (!brand || x.brand === brand) && fold(`${x.brand} ${x.name} ${x.slug}`).includes(fold(text)) && (!has || has(x, status[x.slug])));
  return <section className="ad-card ad-card--flush">
    <div className="ad-toolbar">
      <input className="ad-input" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Tìm mẫu xe…" aria-label="Tìm mẫu xe" />
      <select className="select ad-select" value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Hãng"><option value="">Mọi hãng</option>{d.brands.map((b) => <option key={b.name}>{b.name}</option>)}</select>
      <select className="select ad-select" value={gap} onChange={(e) => setGap(e.target.value)} aria-label="Cần bổ sung"><option value="">Mọi tình trạng</option>
        {GAPS.map(([k, t, f]) => { const n = d.list.filter((x) => f(x, status[x.slug])).length; return <option key={k} value={k} disabled={!n}>{t} ({n})</option>; })}</select>
      <button className="btn btn--primary btn--sm" type="button" onClick={() => onEdit('')}>+ Thêm mẫu xe</button>
    </div>
    <div className="ad-toolbar ad-toolbar--jobs"><span className="ad-muted">Việc tự động:</span>
      {JOBS.map(([file, t]) => <Busy key={file} className="btn btn--ghost btn--sm" run={async () => {
        try { await api('run', { method: 'POST', body: { file } }); toast(`Đã chạy “${t}”.`, 'success'); location.hash = `#/viec?wf=${file}`; } catch (e: any) { toast(e.message, 'danger'); }
      }}>{t} ngay</Busy>)}
      {d.checked ? <span className="ad-muted">Kiểm giá gần nhất: {dmy(d.checked)}</span> : null}</div>
    <Table><thead><tr><th>Mẫu xe</th><th>Giá niêm yết</th><th>Tra ngày</th><th>Cần bổ sung</th><th></th></tr></thead>
      <tbody>{list.map((x) => { const s = status[x.slug]; return <tr key={x.slug}>
        <td><span className="ad-car">{s?.thumb ? <img src={s.thumb} alt="" width={72} height={44} loading="lazy" /> : <i />}<span><b>{x.brand} {x.name}</b><small className="ad-muted">{x.n ? `${x.n} phiên bản` : 'khoảng giá'}</small></span></span></td>
        <td>{x.min === x.max ? trieu(x.min) : `${trieu(x.min)} – ${trieu(x.max)}`}</td>
        <td>{dmy(x.accessed)}</td>
        <td><span className="ad-tags">{GAPS.filter(([k, , f]) => k !== 'xoay' && k !== 'khoang' && f(x, s)).map(([k, t]) => <span key={k} className="badge badge--warning">{t}</span>)}</span></td>
        <td className="ad-cell-act"><button className="btn btn--secondary btn--sm" type="button" onClick={() => onEdit(x.slug)}>Sửa</button></td></tr>; })}</tbody></Table>
    {list.length ? null : <p className="ad-muted ad-pad">Không có mẫu xe nào khớp.</p>}
  </section>;
}

// ---------- Thêm / sửa một mẫu ----------
type Form = { isNew: boolean; slug: string; sha?: string; brand: string; name: string; kieu: string; dien: boolean; mode: 'ban' | 'khoang'; versions: Ver[]; min: string | number; max: string | number; url: string; kind: string; sourceName: string };
const EMPTY: Form = { isNew: true, slug: '', brand: '', name: '', kieu: '', dien: false, mode: 'ban', versions: [{ name: '', price: '' }], min: '', max: '', url: '', kind: 'chinh-hang', sourceName: '' };
const slugOf = (s: string) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function OtoForm({ slug, d, status, onDone }: { slug: string; d: List; status?: Status; onDone: () => void }) {
  const L = useLoad(() => (slug ? api(`noi-dung/o-to?slug=${encodeURIComponent(slug)}`) : Promise.resolve(null)), [slug]);
  const [f, setF] = useState<Form | null>(slug ? null : { ...EMPTY, sha: d.sha });
  useEffect(() => {
    const m = L.data?.model;
    if (m) setF({ ...EMPTY, isNew: false, slug, sha: L.data.sha, brand: m.brand, name: m.name, kieu: m.kieu || '', dien: !!m.dien, mode: m.versions ? 'ban' : 'khoang',
      versions: (m.versions || []).map((v: Ver) => ({ name: v.name, price: v.price, old: v.name })), min: m.range?.min ?? '', max: m.range?.max ?? '', url: m.url || L.data.source.url, kind: L.data.source.kind });
  }, [L.data, slug]);
  if (L.error) return <ErrorBox e={L.error} />;
  if (!f) return <Loading />;
  const put = (p: Partial<Form>) => setF({ ...f, ...p });
  const set = (k: keyof Form) => (e: Ev) => put({ [k]: e.target.value });
  const sources = d.brands.find((b) => b.name === f.brand)?.sources || [];
  const known = sources.find((s) => s.url === f.url);
  return <form className="ad-card ad-giao" onSubmit={stop}>
    <h2>{f.isNew ? 'Thêm mẫu ô tô' : `Sửa ${f.brand} ${f.name}`}</h2>
    {status && !f.isNew ? <StatusLine s={status} /> : null}
    <div className="ad-grid2">
      <Field label="Hãng" hint={f.isNew ? 'Hãng mới thì gõ tên hãng' : 'Không đổi được'}><input className="ad-input" value={f.brand} disabled={!f.isNew} onChange={set('brand')} list="oto-hang" />
        <datalist id="oto-hang">{d.brands.map((b) => <option key={b.name} value={b.name} />)}</datalist></Field>
      <Field label="Tên mẫu xe"><input className="ad-input" value={f.name} onChange={(e) => put({ name: e.target.value, ...(f.isNew ? { slug: slugOf(`${f.brand} ${e.target.value}`) } : {}) })} placeholder="vd. Vios" /></Field>
      <Field label="Mã (đường dẫn /o-to/…)" hint={f.isNew ? 'Không đổi được sau khi lưu' : 'Không đổi được'}><input className="ad-input" value={f.slug} disabled={!f.isNew} onChange={set('slug')} /></Field>
      <Field label="Kiểu dáng" hint={!f.kieu && status?.kieu ? `Đang theo bảng thông số: ${d.bodies[status.kieu]}` : undefined}><select className="select ad-select" value={f.kieu} onChange={set('kieu')}><option value="">Theo bảng thông số</option>{Object.entries(d.bodies).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
    </div>
    <label className="ad-radio"><input type="checkbox" checked={f.dien} onChange={(e) => put({ dien: e.target.checked })} /> Xe điện (miễn lệ phí trước bạ khi tính lăn bánh)</label>
    <Tabs items={[['ban', 'Giá từng phiên bản'], ['khoang', 'Chỉ có khoảng giá']]} value={f.mode} onChange={(k) => put({ mode: k as Form['mode'] })} />
    {f.mode === 'ban' ? <div className="ad-field"><span>Phiên bản và giá niêm yết (đồng)</span><VersionRows list={f.versions} onChange={(versions) => put({ versions })} /></div>
      : <div className="ad-grid2"><Field label="Giá thấp nhất (đồng)"><input className="ad-input" inputMode="numeric" value={money(f.min)} onChange={(e) => put({ min: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="Giá cao nhất (đồng)"><input className="ad-input" inputMode="numeric" value={money(f.max)} onChange={(e) => put({ max: e.target.value.replace(/\D/g, '') })} /></Field></div>}
    <div className="ad-grid2">
      <Field label="Link nguồn giá (bắt buộc)" hint={known ? `${known.name}, tra ${dmy(known.accessed)}. Lưu thì ghi ngày tra hôm nay.` : 'Trang hãng trước; hãng chặn thì đại lý ủy quyền có giá thấp nhất. Không lấy trang báo, trang rao bán.'}>
        <input className="ad-input" type="url" value={f.url} onChange={set('url')} placeholder="https://" list="oto-src" />
        <datalist id="oto-src">{sources.map((s) => <option key={s.url} value={s.url}>{s.name}</option>)}</datalist></Field>
      <Field label="Loại nguồn"><select className="select ad-select" value={f.kind} onChange={set('kind')}>{Object.entries(d.kinds).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
      {known || !f.url ? null : <Field label="Tên nguồn"><input className="ad-input" value={f.sourceName} onChange={set('sourceName')} placeholder="vd. Hyundai Ngọc Phát (đại lý)" /></Field>}
    </div>
    <div className="ad-dlg__foot">
      {f.isNew ? null : <Busy className="btn btn--ghost btn--sm ad-foot__del" run={async () => {
        if (confirm(`Xoá ${f.brand} ${f.name} khỏi web? Link cũ sẽ chuyển về trang hãng.`) && await saveContent('noi-dung/o-to', { op: 'xoa', slug, sha: f.sha })) onDone();
      }}>Xoá mẫu xe</Busy>}
      {f.isNew ? null : <a className="btn btn--ghost btn--sm" href={`/o-to/${slug}`} target="_blank" rel="noopener">Xem trang ↗</a>}
      <button type="button" className="btn btn--ghost btn--sm" onClick={onDone}>Huỷ</button>
      <Busy className="btn btn--primary btn--sm" run={async () => { if (await saveContent('noi-dung/o-to', f)) onDone(); }}>{f.isNew ? 'Thêm mẫu xe' : 'Lưu'}</Busy></div>
  </form>;
}
const StatusLine = ({ s }: { s: Status }) => <ul className="ad-facts">
  <li><span>Ảnh</span><b>{s.colors ? `${s.colors} màu${s.spin ? ', xoay 360°' : ''}` : 'chưa có'}</b></li>
  <li><span>Thông số</span><b>{s.spec ? `${s.spec} bản` : 'chưa có'}</b>{s.specUrl ? <Ext href={s.specUrl}>nguồn ↗</Ext> : null}</li>
  <li><span>Số chỗ</span><b>{s.seats ? (s.seats.min === s.seats.max ? s.seats.min : `${s.seats.min}–${s.seats.max}`) : 'chưa rõ'}</b></li>
  {s.missing.length ? <li><span>Bản thiếu thông số</span><b>{s.missing.join(', ')}</b></li> : null}
</ul>;

// ---------- Hãng và nguồn giá ----------
function Brands({ d, onSaved }: { d: List; onSaved: () => void }) {
  const [b, setB] = useState<Brand | null>(null);
  if (b) {
    const setS = (i: number, p: Partial<Source>) => setB({ ...b, sources: b.sources.map((s, j) => (j === i ? { ...s, ...p } : s)) });
    return <form className="ad-card ad-giao" onSubmit={stop}>
      <h2>Hãng {b.name}</h2>
      <div className="ad-grid2"><Field label="Nhãn giá" hint="Chữ hiện cạnh giá trên trang xe, vd. Giá từ, Giá bán lẻ đề xuất"><input className="ad-input" value={b.label} onChange={(e) => setB({ ...b, label: e.target.value })} /></Field>
        <Field label="Ghi chú giá (không bắt buộc)"><textarea className="ad-input" rows={3} value={b.note || ''} onChange={(e) => setB({ ...b, note: e.target.value })} /></Field></div>
      <div className="ad-field"><span>Nguồn giá</span><div className="ad-rows">{b.sources.map((s, i) => <div key={s.url} className="ad-src">
        <input className="ad-input" aria-label="Tên nguồn" value={s.name} onChange={(e) => setS(i, { name: e.target.value })} />
        <select className="select ad-select" aria-label="Loại nguồn" value={s.kind} onChange={(e) => setS(i, { kind: e.target.value })}>{Object.entries(d.kinds).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <small className="ad-muted"><Ext href={s.url}>{s.url} ↗</Ext> · tra {dmy(s.accessed)}</small></div>)}</div></div>
      <div className="ad-dlg__foot"><button type="button" className="btn btn--ghost btn--sm" onClick={() => setB(null)}>Huỷ</button>
        <Busy className="btn btn--primary btn--sm" run={async () => { if (await saveContent('noi-dung/o-to', { ...b, op: 'hang', sha: d.sha })) onSaved(); }}>Lưu</Busy></div>
    </form>;
  }
  return <section className="ad-card ad-card--flush"><Table><thead><tr><th>Hãng</th><th>Mẫu xe</th><th>Nguồn giá</th><th>Tra ngày</th><th></th></tr></thead>
    <tbody>{d.brands.map((x) => { const mine = d.list.filter((m) => m.brand === x.name), dealer = x.sources.some((s) => s.kind === 'dai-ly'); return <tr key={x.name}>
      <td><b>{x.name}</b></td><td>{mine.length}</td>
      <td>{x.sources.length} trang{dealer ? <> <span className="badge badge--neutral">có đại lý</span></> : null}</td>
      <td>{dmy(mine.map((m) => m.accessed).sort()[0])}</td>
      <td className="ad-cell-act"><button className="btn btn--secondary btn--sm" type="button" onClick={() => setB(x)}>Sửa</button></td></tr>; })}</tbody></Table></section>;
}

// ---------- Cặp so sánh ----------
function Pairs({ d, onSaved }: { d: List; onSaved: () => void }) {
  const [a, setA] = useState(''), [b, setB] = useState('');
  const name = (s: string) => { const m = d.list.find((x) => x.slug === s); return m ? `${m.brand} ${m.name}` : s; };
  const send = async (act: 'add' | 'remove', x: string, y: string) => { if (await saveContent('noi-dung/o-to', { op: 'cap', act, a: x, b: y, sha: d.sha })) onSaved(); };
  const pick = (v: string, set: (s: string) => void, label: string) => <select className="select ad-select" aria-label={label} value={v} onChange={(e) => set(e.target.value)}><option value="">{label}</option>
    {d.brands.map((g) => <optgroup key={g.name} label={g.name}>{d.list.filter((m) => m.brand === g.name).map((m) => <option key={m.slug} value={m.slug}>{m.brand} {m.name}</option>)}</optgroup>)}</select>;
  return <section className="ad-card ad-card--flush">
    <div className="ad-toolbar">{pick(a, setA, 'Xe thứ nhất')}{pick(b, setB, 'Xe thứ hai')}
      <Busy className="btn btn--primary btn--sm" disabled={!a || !b || a === b} run={() => send('add', a, b)}>+ Thêm cặp</Busy>
      <span className="ad-muted">Mỗi cặp là một trang riêng để Google tìm thấy.</span></div>
    <Table><thead><tr><th>Cặp xe</th><th></th></tr></thead>
      <tbody>{d.pairs.map(([x, y]) => <tr key={`${x}|${y}`}><td><a href={`/so-sanh-o-to/${x}-vs-${y}`} target="_blank" rel="noopener">{name(x)} và {name(y)} ↗</a></td>
        <td className="ad-cell-act"><Busy className="btn btn--ghost btn--sm" run={async () => { if (confirm(`Bỏ trang so sánh ${name(x)} và ${name(y)}?`)) await send('remove', x, y); }}>Bỏ</Busy></td></tr>)}</tbody></Table>
  </section>;
}
