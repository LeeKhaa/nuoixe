// Màn Nội dung (#/noi-dung?muc=xe|o-to|tru-cot|moc|phat): thêm/sửa xe, sửa giá ô tô, sửa 4 trang trụ cột, mốc quy định, thêm/bớt dòng mức phạt.
// Mỗi lần lưu = một commit vào main (worker/admin-noidung.js); web dựng lại sau vài phút.
import { useEffect, useState, type ReactNode } from 'react';
import { api, money, setHashQuiet, toast, useLoad, type ScreenProps } from '../lib';
import { Busy, ErrorBox, Head, Loading } from '../ui';

const TABS: [string, string][] = [['xe', 'Xe máy'], ['o-to', 'Ô tô'], ['tru-cot', 'Trang trụ cột'], ['moc', 'Mốc quy định'], ['phat', 'Mức phạt']];
const F = ({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) =>
  <label className="ad-field"><span>{label}</span>{children}{hint ? <small className="ad-muted">{hint}</small> : null}</label>;
const errText = (e: any) => (e?.data?.errors?.length > 1 ? e.data.errors.join(' · ') : e.message);
const saved = (r: any) => toast(`Đã lưu (commit ${r.commit}). Web cập nhật sau vài phút.`, 'success');

// ---------- Xe ----------
function XeForm({ slug, meta, onDone }: { slug: string | null; meta: any; onDone: () => void }) {
  const L = useLoad(() => (slug ? api(`noi-dung/xe?slug=${encodeURIComponent(slug)}`) : Promise.resolve(null)), [slug]);
  const [f, setF] = useState<any>(null);
  useEffect(() => {
    if (!slug) setF({ isNew: true, slug: '', brand: 'Honda', name: '', type: 'tay-ga', status: 'dang-ban', cc: '', l100: '', method: 'cu', tank: '', min: '', max: '', versions: [], url: '', sourceName: '' });
    else if (L.data?.model) {
      const m = L.data.model;
      setF({ slug: m.slug, brand: m.brand, name: m.name, type: m.type, status: m.status, cc: m.cc ?? '', l100: m.fuel?.l100 ?? '', method: m.fuel?.method || 'cu', tank: m.tank ?? '', min: m.price?.min ?? '', max: m.price?.max ?? '', versions: m.versions || [], url: m.sources?.[0]?.url || '', sourceName: '', sha: L.data.sha });
    }
  }, [slug, L.data]);
  if (L.error) return <ErrorBox e={L.error} />;
  if (!f) return <Loading />;
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const setV = (i: number, k: string, v: string) => setF({ ...f, versions: f.versions.map((x: any, j: number) => (j === i ? { ...x, [k]: v } : x)) });
  return <form className="ad-card ad-giao" onSubmit={(e) => e.preventDefault()}>
    <h2>{f.isNew ? 'Thêm xe mới' : `Sửa ${f.brand} ${f.name}`}</h2>
    <div className="ad-grid2">
      <F label="Hãng"><input className="ad-input" value={f.brand} onChange={set('brand')} /></F>
      <F label="Tên xe"><input className="ad-input" value={f.name} onChange={set('name')} placeholder="vd. Vision 2025" /></F>
      <F label="Mã (đường dẫn /xe/…)" hint={f.isNew ? 'Chữ thường, nối bằng -, không đổi được sau khi lưu' : 'Không đổi được'}><input className="ad-input" value={f.slug} disabled={!f.isNew} onChange={set('slug')} placeholder="vd. vision-2025" /></F>
      <F label="Loại xe"><select className="select ad-select" value={f.type} onChange={set('type')}>{Object.entries<string>(meta.types).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></F>
      <F label="Tình trạng"><select className="select ad-select" value={f.status} onChange={set('status')}>{Object.entries<string>(meta.statuses).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></F>
      <F label="Dung tích (cc)"><input className="ad-input" inputMode="decimal" value={f.cc} onChange={set('cc')} /></F>
      <F label="Ăn xăng (lít/100 km)" hint="Số hãng công bố; chưa có thì để trống (xe ngừng bán)"><input className="ad-input" inputMode="decimal" value={f.l100} onChange={set('l100')} /></F>
      <F label="Cách đo ăn xăng"><select className="select ad-select" value={f.method} onChange={set('method')}>{Object.entries<string>(meta.methods).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></F>
      <F label="Bình xăng (lít)"><input className="ad-input" inputMode="decimal" value={f.tank} onChange={set('tank')} /></F>
    </div>
    <F label="Phiên bản và giá (đồng)" hint="Có phiên bản thì giá thấp/cao tự tính. Không chia bản thì xoá hết dòng và nhập giá bên dưới.">
      <div className="ad-rows">{f.versions.map((v: any, i: number) => <div key={i} className="ad-row">
        <input className="ad-input" aria-label="Tên bản" value={v.name} onChange={(e) => setV(i, 'name', e.target.value)} placeholder="Tên bản" />
        <input className="ad-input" aria-label="Giá" inputMode="numeric" value={v.price} onChange={(e) => setV(i, 'price', e.target.value.replace(/\D/g, ''))} placeholder="Giá" />
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setF({ ...f, versions: f.versions.filter((_: any, j: number) => j !== i) })}>Xoá</button></div>)}
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setF({ ...f, versions: [...f.versions, { name: '', price: '' }] })}>+ Thêm bản</button></div>
    </F>
    {f.versions.length ? null : <div className="ad-grid2">
      <F label="Giá thấp nhất (đ)"><input className="ad-input" inputMode="numeric" value={f.min} onChange={set('min')} /></F>
      <F label="Giá cao nhất (đ)"><input className="ad-input" inputMode="numeric" value={f.max} onChange={set('max')} /></F></div>}
    <div className="ad-grid2">
      <F label="Link nguồn (bắt buộc, https)" hint="Trang sản phẩm của hãng: ghi lại ngày tra hôm nay"><input className="ad-input" value={f.url} onChange={set('url')} placeholder="https://" /></F>
      <F label="Tên nguồn (không bắt buộc)"><input className="ad-input" value={f.sourceName} onChange={set('sourceName')} placeholder="vd. Honda Việt Nam" /></F>
    </div>
    <div className="ad-dlg__foot"><button type="button" className="btn btn--ghost btn--sm" onClick={onDone}>Huỷ</button>
      <Busy className="btn btn--primary btn--sm" run={async () => {
        try { saved(await api('noi-dung/xe', { method: 'POST', body: f })); onDone(); } catch (e: any) { toast(errText(e), 'danger'); }
      }}>{f.isNew ? 'Thêm xe' : 'Lưu'}</Busy></div>
  </form>;
}
function XeTab() {
  const L = useLoad(() => api('noi-dung/xe'));
  const [edit, setEdit] = useState<string | null | undefined>(undefined);
  const [q, setQ] = useState('');
  if (L.error) return <ErrorBox e={L.error} />;
  if (!L.data) return <Loading />;
  if (edit !== undefined) return <XeForm slug={edit} meta={L.data} onDone={() => { setEdit(undefined); L.reload(true); }} />;
  const list = L.data.list.filter((x: any) => `${x.brand} ${x.name} ${x.slug}`.toLowerCase().includes(q.toLowerCase()));
  return <section className="ad-card ad-card--flush">
    <div className="ad-toolbar"><input className="ad-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm xe…" aria-label="Tìm xe" />
      <button className="btn btn--primary btn--sm" type="button" onClick={() => setEdit(null)}>+ Thêm xe mới</button></div>
    <div className="table-wrap"><table className="table ad-table"><thead><tr><th>Xe</th><th>Mã</th><th>Tình trạng</th><th></th></tr></thead>
      <tbody>{list.map((x: any) => <tr key={x.slug}><td><b>{x.brand} {x.name}</b></td><td><code>{x.slug}</code></td><td>{L.data.statuses[x.status]}</td>
        <td className="ad-cell-act"><button className="btn btn--secondary btn--sm" type="button" onClick={() => setEdit(x.slug)}>Sửa</button></td></tr>)}</tbody></table></div>
    <p className="ad-muted ad-pad">Chỉ sửa giá nhanh thì dùng màn <a href="#/so-lieu">Số liệu</a>. Xe không bán nữa: đổi tình trạng sang “Ngừng bán” (trang xe vẫn giữ).</p>
  </section>;
}

// ---------- Ô tô ----------
const tr = (n: number) => `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`;
function OtoForm({ slug, kinds, onDone }: { slug: string; kinds: Record<string, string>; onDone: () => void }) {
  const L = useLoad(() => api(`noi-dung/o-to?slug=${encodeURIComponent(slug)}`), [slug]);
  const [f, setF] = useState<any>(null);
  useEffect(() => {
    const d = L.data;
    if (d?.model) setF({ slug, sha: d.sha, versions: d.model.versions || [{ name: 'Giá từ', price: d.model.range.min }], url: d.source.url, kind: d.source.kind, sourceName: '' });
  }, [L.data, slug]);
  if (L.error) return <ErrorBox e={L.error} />;
  if (!f) return <Loading />;
  const m = L.data.model;
  const known = L.data.sources.find((s: any) => s.url === f.url);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const setV = (i: number, k: string, v: string) => setF({ ...f, versions: f.versions.map((x: any, j: number) => (j === i ? { ...x, [k]: v } : x)) });
  return <form className="ad-card ad-giao" onSubmit={(e) => e.preventDefault()}>
    <h2>Sửa giá {m.brand} {m.name}</h2>
    <p className="ad-muted">Giá lấy trang chính hãng trước; hãng chặn thì trang đại lý ủy quyền (nhiều đại lý thì lấy giá thấp nhất, ghi link đại lý đó). Không lấy giá trang báo, trang rao bán.</p>
    <F label="Phiên bản và giá niêm yết (đồng)">
      <div className="ad-rows">{f.versions.map((v: any, i: number) => <div key={i} className="ad-row">
        <input className="ad-input" aria-label="Tên bản" value={v.name} onChange={(e) => setV(i, 'name', e.target.value)} placeholder="Tên bản" />
        <input className="ad-input" aria-label="Giá" inputMode="numeric" value={v.price} onChange={(e) => setV(i, 'price', e.target.value.replace(/\D/g, ''))} placeholder="Giá" />
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setF({ ...f, versions: f.versions.filter((_: any, j: number) => j !== i) })}>Xoá</button></div>)}
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setF({ ...f, versions: [...f.versions, { name: '', price: '' }] })}>+ Thêm bản</button></div>
    </F>
    <div className="ad-grid2">
      <F label="Link nguồn (bắt buộc, https)" hint={known ? `Nguồn đã có: ${known.name}, tra ${known.accessed.split('-').reverse().join('/')}. Lưu = ghi ngày tra hôm nay.` : 'Link mới: thêm vào nguồn của hãng, ngày tra hôm nay.'}>
        <input className="ad-input" value={f.url} onChange={set('url')} placeholder="https://" list="oto-src" />
        <datalist id="oto-src">{L.data.sources.map((s: any) => <option key={s.url} value={s.url}>{s.name}</option>)}</datalist></F>
      <F label="Loại nguồn"><select className="select ad-select" value={f.kind} onChange={set('kind')}>{Object.entries(kinds).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></F>
      {known ? null : <F label="Tên nguồn (không bắt buộc)"><input className="ad-input" value={f.sourceName} onChange={set('sourceName')} placeholder="vd. Hyundai Ngọc Phát (đại lý)" /></F>}
    </div>
    <div className="ad-dlg__foot"><a className="btn btn--ghost btn--sm" href={`/o-to/${slug}`} target="_blank" rel="noopener">Xem trang ↗</a>
      <button type="button" className="btn btn--ghost btn--sm" onClick={onDone}>Huỷ</button>
      <Busy className="btn btn--primary btn--sm" run={async () => {
        try { saved(await api('noi-dung/o-to', { method: 'POST', body: f })); onDone(); } catch (e: any) { toast(errText(e), 'danger'); }
      }}>Lưu</Busy></div>
  </form>;
}
function OtoTab({ q: q0 }: { q: URLSearchParams }) {
  const L = useLoad(() => api('noi-dung/o-to'));
  const [edit, setEdit] = useState<string | null>(q0.get('sua'));
  const [q, setQ] = useState('');
  if (L.error) return <ErrorBox e={L.error} />;
  if (!L.data) return <Loading />;
  if (edit) return <OtoForm slug={edit} kinds={L.data.kinds} onDone={() => { setEdit(null); L.reload(true); }} />;
  const list = L.data.list.filter((x: any) => `${x.brand} ${x.name} ${x.slug}`.toLowerCase().includes(q.toLowerCase()));
  return <section className="ad-card ad-card--flush">
    <div className="ad-toolbar"><input className="ad-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mẫu ô tô…" aria-label="Tìm mẫu ô tô" />
      <a className="btn btn--ghost btn--sm" href="#/viec?wf=cap-nhat-gia-o-to.yml">Việc kiểm giá hằng tuần</a></div>
    <p className="ad-muted ad-pad">Việc tự động kiểm giá mỗi thứ Ba: giá còn trên trang nguồn thì tự ghi ngày tra mới; giá không còn thì mở Issue để sửa ở đây.</p>
    <div className="table-wrap"><table className="table ad-table"><thead><tr><th>Mẫu xe</th><th>Bản</th><th>Giá</th><th>Tra ngày</th><th></th></tr></thead>
      <tbody>{list.map((x: any) => <tr key={x.slug}><td><b>{x.brand} {x.name}</b><br /><small className="ad-muted"><code>{x.slug}</code></small></td><td>{x.n || 'khoảng giá'}</td>
        <td>{x.min === x.max ? tr(x.min) : `${tr(x.min)} – ${tr(x.max)}`}</td><td>{x.accessed.split('-').reverse().join('/')}</td>
        <td className="ad-cell-act"><button className="btn btn--secondary btn--sm" type="button" onClick={() => setEdit(x.slug)}>Sửa giá</button></td></tr>)}</tbody></table></div>
  </section>;
}

// ---------- Trang trụ cột ----------
function HubForm({ id, onDone }: { id: string; onDone: () => void }) {
  const L = useLoad(() => api(`noi-dung/tru-cot?id=${id}`), [id]);
  const [f, setF] = useState<any>(null);
  useEffect(() => { if (L.data) setF(L.data); }, [L.data]);
  if (L.error) return <ErrorBox e={L.error} />;
  if (!f) return <Loading />;
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const setH = (i: number, k: string, v: string) => setF({ ...f, hoi: f.hoi.map((x: any, j: number) => (j === i ? { ...x, [k]: v } : x)) });
  return <form className="ad-card ad-giao" onSubmit={(e) => e.preventDefault()}>
    <h2>Trang /{id}</h2>
    <F label="Tiêu đề trên Google (title)"><input className="ad-input" value={f.title} onChange={set('title')} /></F>
    <F label="Tiêu đề lớn trên trang (để trống = dùng tiêu đề trên)"><input className="ad-input" value={f.h1} onChange={set('h1')} /></F>
    <F label="Mô tả trên Google" hint={`${f.description.length} ký tự (cần 120–160)`}><textarea className="ad-input" rows={2} value={f.description} onChange={set('description')} /></F>
    <F label="Đoạn mở đầu"><textarea className="ad-input" rows={2} value={f.lead} onChange={set('lead')} /></F>
    <F label="Nội dung (Markdown)" hint={<>Số liệu ghi bằng ô <code>{'{{khóa}}'}</code> để tự cập nhật. Dòng <code>[[tên-bảng]]</code> là bảng tự sinh, giữ nguyên.</>}>
      <textarea className="ad-input ad-code" rows={18} value={f.body} onChange={set('body')} /></F>
    <F label="Câu hỏi thường gặp">
      <div className="ad-rows">{f.hoi.map((x: any, i: number) => <div key={i} className="ad-hoi">
        <input className="ad-input" aria-label="Câu hỏi" value={x.q} onChange={(e) => setH(i, 'q', e.target.value)} placeholder="Câu hỏi" />
        <textarea className="ad-input" aria-label="Trả lời" rows={2} value={x.a} onChange={(e) => setH(i, 'a', e.target.value)} placeholder="Trả lời" />
        <div className="ad-row"><input className="ad-input" aria-label="Link đọc thêm" value={x.link || ''} onChange={(e) => setH(i, 'link', e.target.value)} placeholder="Link đọc thêm, vd. /blog/ten-bai" />
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setF({ ...f, hoi: f.hoi.filter((_: any, j: number) => j !== i) })}>Xoá</button></div></div>)}
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setF({ ...f, hoi: [...f.hoi, { q: '', a: '', link: '' }] })}>+ Thêm câu hỏi</button></div>
    </F>
    <div className="ad-dlg__foot"><a className="btn btn--ghost btn--sm" href={`/${id}`} target="_blank" rel="noopener">Xem trang ↗</a>
      <button type="button" className="btn btn--ghost btn--sm" onClick={onDone}>Huỷ</button>
      <Busy className="btn btn--primary btn--sm" run={async () => {
        try { saved(await api('noi-dung/tru-cot', { method: 'POST', body: f })); onDone(); } catch (e: any) { toast(errText(e), 'danger'); }
      }}>Lưu</Busy></div>
  </form>;
}
function HubTab() {
  const L = useLoad(() => api('noi-dung/tru-cot'));
  const [id, setId] = useState<string | null>(null);
  if (L.error) return <ErrorBox e={L.error} />;
  if (!L.data) return <Loading />;
  if (id) return <HubForm id={id} onDone={() => setId(null)} />;
  return <section className="ad-card ad-card--flush"><div className="table-wrap"><table className="table ad-table"><thead><tr><th>Trang</th><th>Đường dẫn</th><th></th></tr></thead>
    <tbody>{L.data.list.map((x: any) => <tr key={x.id}><td><b>{x.title}</b></td><td><a href={`/${x.id}`} target="_blank" rel="noopener">/{x.id} ↗</a></td>
      <td className="ad-cell-act"><button className="btn btn--secondary btn--sm" type="button" onClick={() => setId(x.id)}>Sửa</button></td></tr>)}</tbody></table></div></section>;
}

// ---------- Mốc quy định ----------
function MocTab() {
  const L = useLoad(() => api('noi-dung/moc'));
  const [ed, setEd] = useState<any>(null);
  if (L.error) return <ErrorBox e={L.error} />;
  if (!L.data) return <Loading />;
  const send = async (body: any) => {
    try { saved(await api('noi-dung/moc', { method: 'POST', body: { sha: L.data.sha, ...body } })); setEd(null); L.reload(true); return true; } catch (e: any) { toast(errText(e), 'danger'); return false; }
  };
  if (ed) {
    const it = ed.item;
    const set = (k: string) => (e: any) => setEd({ ...ed, item: { ...it, [k]: e.target.value } });
    const setS = (i: number, k: string, v: string) => setEd({ ...ed, item: { ...it, sources: it.sources.map((s: any, j: number) => (j === i ? { ...s, [k]: v } : s)) } });
    return <form className="ad-card ad-giao" onSubmit={(e) => e.preventDefault()}>
      <h2>{ed.op === 'add' ? 'Thêm mốc' : 'Sửa mốc'}</h2>
      <div className="ad-grid2"><F label="Ngày áp dụng"><input className="ad-input" type="date" value={it.date} onChange={set('date')} /></F>
        <F label="Tiêu đề"><input className="ad-input" value={it.title} onChange={set('title')} maxLength={120} /></F></div>
      <F label="Mô tả ngắn"><textarea className="ad-input" rows={2} value={it.desc} onChange={set('desc')} maxLength={400} /></F>
      <F label="Nguồn (ít nhất 1, link https)"><div className="ad-rows">{it.sources.map((s: any, i: number) => <div key={i} className="ad-row">
        <input className="ad-input" aria-label="Tên nguồn" value={s.name} onChange={(e) => setS(i, 'name', e.target.value)} placeholder="Tên báo / cơ quan" />
        <input className="ad-input" aria-label="Link" value={s.url} onChange={(e) => setS(i, 'url', e.target.value)} placeholder="https://" />
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEd({ ...ed, item: { ...it, sources: it.sources.filter((_: any, j: number) => j !== i) } })}>Xoá</button></div>)}
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setEd({ ...ed, item: { ...it, sources: [...it.sources, { name: '', url: '' }] } })}>+ Thêm nguồn</button></div></F>
      <div className="ad-dlg__foot"><button type="button" className="btn btn--ghost btn--sm" onClick={() => setEd(null)}>Huỷ</button>
        <Busy className="btn btn--primary btn--sm" run={() => send(ed)}>Lưu</Busy></div>
    </form>;
  }
  return <section className="ad-card ad-card--flush">
    <div className="ad-toolbar"><span className="ad-muted">Hiện ở trang chủ. Mốc bot tự dò (cần ≥ 2 báo) có dấu “Tự đăng”; sửa tay thì thành mốc đã duyệt.</span>
      <button className="btn btn--primary btn--sm" type="button" onClick={() => setEd({ op: 'add', item: { date: '', title: '', desc: '', sources: [{ name: '', url: '' }] } })}>+ Thêm mốc</button></div>
    <div className="table-wrap"><table className="table ad-table"><thead><tr><th>Ngày</th><th>Mốc</th><th>Nguồn</th><th></th></tr></thead>
      <tbody>{L.data.items.map((x: any, i: number) => <tr key={i}><td>{x.date.split('-').reverse().join('/')}</td>
        <td><b>{x.title}</b>{x.auto ? <> <span className="badge badge--neutral">Tự đăng</span></> : null}<br /><small className="ad-muted">{x.desc}</small></td>
        <td>{x.sources.map((s: any) => <div key={s.url}><a href={s.url} target="_blank" rel="noopener">{s.name} ↗</a></div>)}</td>
        <td className="ad-cell-act"><button className="btn btn--secondary btn--sm" type="button" onClick={() => setEd({ op: 'update', i, item: { date: x.date, title: x.title, desc: x.desc, sources: x.sources } })}>Sửa</button>
          <Busy className="btn btn--ghost btn--sm" run={async () => { if (confirm(`Xoá mốc “${x.title}”?`)) await send({ op: 'remove', i }); }}>Xoá</Busy></td></tr>)}</tbody></table></div>
  </section>;
}

// ---------- Mức phạt ----------
function PhatTab() {
  const [file, setFile] = useState('xe-may');
  const L = useLoad(() => api(`noi-dung/phat?file=${file}`), [file]);
  const [ed, setEd] = useState<any>(null);
  const [url, setUrl] = useState('');
  if (L.error) return <ErrorBox e={L.error} />;
  if (!L.data) return <Loading />;
  const groups: Record<string, string> = Object.fromEntries(L.data.groups.map((g: any) => [g.id, g.label]));
  const send = async (body: any) => {
    try { saved(await api('noi-dung/phat', { method: 'POST', body: { sha: L.data.sha, file, url, ...body } })); setEd(null); L.reload(true); } catch (e: any) { toast(errText(e), 'danger'); }
  };
  const src = <F label="Link nguồn (bắt buộc, https)" hint="Văn bản nghị định (congbao.chinhphu.vn, vbpl.vn…)"><input className="ad-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></F>;
  if (ed) {
    const it = ed.item;
    const set = (k: string) => (e: any) => setEd({ ...ed, item: { ...it, [k]: e.target.value } });
    return <form className="ad-card ad-giao" onSubmit={(e) => e.preventDefault()}>
      <h2>{ed.op === 'add' ? 'Thêm lỗi' : 'Sửa lỗi'}</h2>
      <F label="Nhóm"><select className="select ad-select" value={it.group} onChange={set('group')}><option value="">Chọn nhóm</option>{L.data.groups.map((g: any) => <option key={g.id} value={g.id}>{g.label}</option>)}</select></F>
      <F label="Lỗi vi phạm"><textarea className="ad-input" rows={2} value={it.name} onChange={set('name')} /></F>
      <div className="ad-grid2"><F label="Phạt từ (đ)"><input className="ad-input" inputMode="numeric" value={it.min} onChange={set('min')} /></F>
        <F label="Phạt đến (đ)"><input className="ad-input" inputMode="numeric" value={it.max} onChange={set('max')} /></F>
        <F label="Trừ điểm bằng lái (để trống nếu không)"><input className="ad-input" inputMode="numeric" value={it.points ?? ''} onChange={set('points')} /></F>
        <F label="Điều khoản"><input className="ad-input" value={it.ref} onChange={set('ref')} placeholder="vd. điểm a khoản 2 Điều 7" /></F></div>
      {src}
      <div className="ad-dlg__foot"><button type="button" className="btn btn--ghost btn--sm" onClick={() => setEd(null)}>Huỷ</button>
        <Busy className="btn btn--primary btn--sm" run={() => send({ op: ed.op, i: ed.i, item: it })}>Lưu</Busy></div>
    </form>;
  }
  return <section className="ad-card ad-card--flush">
    <div className="ad-toolbar"><div className="segmented ad-seg" role="tablist">{[['xe-may', 'Xe máy'], ['o-to', 'Ô tô']].map(([k, t]) =>
      <button key={k} type="button" className="segmented__item" role="tab" aria-selected={file === k} onClick={() => setFile(k)}>{t}</button>)}</div>
      <button className="btn btn--primary btn--sm" type="button" onClick={() => setEd({ op: 'add', item: { group: '', name: '', min: '', max: '', points: '', ref: '' } })}>+ Thêm lỗi</button></div>
    <p className="ad-muted ad-pad">Chỉ đổi số tiền thì dùng bảng ở màn <a href="#/so-lieu">Số liệu</a>. Ở đây thêm lỗi mới, sửa tên/điều khoản, xoá lỗi đã bỏ. Xoá cần nhập link nguồn ở ô dưới.</p>
    <div className="ad-pad">{src}</div>
    <div className="table-wrap"><table className="table ad-table"><thead><tr><th>Nhóm</th><th>Lỗi</th><th>Mức phạt</th><th></th></tr></thead>
      <tbody>{L.data.items.map((x: any, i: number) => <tr key={i}><td>{groups[x.group]}</td><td>{x.name}<br /><small className="ad-muted">{x.ref}{x.points ? ` · trừ ${x.points} điểm` : ''}</small></td>
        <td>{money(x.min)}–{money(x.max)} đ</td>
        <td className="ad-cell-act"><button className="btn btn--secondary btn--sm" type="button" onClick={() => setEd({ op: 'update', i, item: { ...x, points: x.points ?? '' } })}>Sửa</button>
          <Busy className="btn btn--ghost btn--sm" run={async () => { if (confirm(`Xoá lỗi “${x.name}”?`)) await send({ op: 'remove', i }); }}>Xoá</Busy></td></tr>)}</tbody></table></div>
  </section>;
}

export default function Content({ q }: ScreenProps) {
  const [tab, setTab] = useState(q.get('muc') || 'xe');
  useEffect(() => { setHashQuiet(`#/noi-dung${tab !== 'xe' ? `?muc=${tab}` : ''}`); }, [tab]);
  return <>
    <Head title="Nội dung" sub="Thêm, sửa xe máy; sửa giá ô tô; sửa trang trụ cột; mốc quy định; thêm, bớt lỗi trong bảng mức phạt. Mỗi lần lưu, web cập nhật sau vài phút." />
    <div className="segmented ad-seg ad-tabs" role="tablist">{TABS.map(([k, t]) =>
      <button key={k} type="button" className="segmented__item" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
    {tab === 'xe' ? <XeTab /> : tab === 'o-to' ? <OtoTab q={q} /> : tab === 'tru-cot' ? <HubTab /> : tab === 'moc' ? <MocTab /> : <PhatTab />}
  </>;
}
