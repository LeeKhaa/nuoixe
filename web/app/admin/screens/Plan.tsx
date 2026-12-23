// Màn Kế hoạch bài: việc cần làm cho blog. Nguồn: từ khoá Google sắp lên trang 1 (trang Hiệu quả) + ý tưởng tự ghi.
// Mỗi việc có trạng thái và ghi chú; lưu ở Cloudflare KV (worker/admin-flow.js). Có bản sao lưu hằng ngày.
import { useEffect, useRef, useState } from 'react';
import { api, ago, meta, money, setHashQuiet, toast, useLoad, type ApiError, type ScreenProps } from '../lib';
import { Busy, Dialog, DlgHead, ErrorBox, Head, Loading, ReloadBtn, TrashIcon } from '../ui';
import { BOT_BADGE } from './Review';
import { Detail as RunDetail } from './Runs';
import { pos } from './Seo';

const FILTERS: [string, string][] = [['mo', 'Chưa xong'], ['xong', 'Xong'], ['bo-qua', 'Bỏ qua'], ['', 'Tất cả']];
const isOpen = (x: any) => x.status === 'can-lam' || x.status === 'dang-lam';
const inFilter = (x: any, f: string) => (f === 'mo' ? isOpen(x) : !f || x.status === f);
const isPost = (p: string) => /^\/blog\/[a-z0-9-]+$/.test(p || '');
const keyOf = (s: string) => String(s || '').trim().toLowerCase();
const KEY_NAME: Record<string, string> = { 'ke-hoach': 'Kế hoạch bài', 'hen-dang': 'Lịch hẹn giờ đăng' };
const dmy = (d: string) => d.split('-').reverse().join('/');

// Link GitHub của lần chạy → bảng theo dõi trong /admin
const runHref = (u: string) => { const m = String(u || '').match(/\/runs\/(\d+)/); return m ? `#/viec/${m[1]}?tu=plan` : u; };
const BOT_TEXT: Record<string, string> = { claude: 'Chờ lượt viết', cho: 'Chờ bot', lam: 'Bot đang làm', duyet: 'Chờ duyệt', xong: 'Đã đăng', 'tu-choi': 'Đã từ chối', loi: 'Lỗi' };

// Giao bot: viết bài mới, hoặc thêm đoạn trả lời từ khoá cho bài cũ. Bot làm xong để nháp, nhắn Zalo chờ duyệt.
function GiaoDialog({ x, titles, cars, onDone, onClose }: { x: any; titles: Record<string, string>; cars: any[]; onDone: (items: any[], so: number) => void; onClose: () => void }) {
  const [loai, setLoai] = useState<'viet' | 'sua'>(x.slug ? 'sua' : 'viet');
  const [cach, setCach] = useState<'chuan' | 'nhanh'>('chuan');
  const [key, setKey] = useState(x.text);
  const [title, setTitle] = useState('');
  const [xe, setXe] = useState('');
  const [slug, setSlug] = useState(x.slug || '');
  const [yc, setYc] = useState(x.note || '');
  const [err, setErr] = useState('');
  return <Dialog mid onClose={onClose} label="Giao bot">
    <DlgHead>Giao bot</DlgHead>
    <form className="ad-giao" onSubmit={(e) => e.preventDefault()}>
      <div className="segmented ad-seg" role="tablist">{([['viet', 'Viết bài mới'], ['sua', 'Sửa bài cũ theo từ khoá']] as const).map(([k, t]) =>
        <button key={k} type="button" className="segmented__item" role="tab" aria-selected={loai === k} onClick={() => setLoai(k)}>{t}</button>)}</div>
      <label className="ad-field"><span>Từ khoá chính</span><input className="ad-input" value={key} maxLength={100} onChange={(e) => setKey(e.target.value)} /></label>
      {loai === 'viet' ? <>
        <label className="ad-field"><span>Tiêu đề (30–60 ký tự, để trống thì bot tự đặt)</span><input className="ad-input" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} /><small className="ad-muted">{title.length} ký tự</small></label>
        <label className="ad-field"><span>Xe liên quan (không bắt buộc)</span><select className="select ad-select" value={xe} onChange={(e) => setXe(e.target.value)}><option value="">Không chọn</option>{cars.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
      </> : <label className="ad-field"><span>Bài cần sửa</span><select className="select ad-select" value={slug} onChange={(e) => setSlug(e.target.value)}><option value="">Chọn bài</option>
        {Object.entries(titles).sort((a, b) => a[1].localeCompare(b[1], 'vi')).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>}
      <fieldset className="ad-field ad-cach"><legend>Cách viết</legend>
        <label><input type="radio" name="cach" checked={cach === 'chuan'} onChange={() => setCach('chuan')} /> <b>Quy trình chuẩn SEO</b> <small className="ad-muted">như 3 bài mỗi ngày: tra từ khóa, số liệu báo kèm nguồn, 4 ảnh, cổng chất lượng. Viết ở lượt kế tiếp (8:13 · 12:13 · 16:13), chiếm 1 trong 3 bài của ngày.</small></label>
        <label><input type="radio" name="cach" checked={cach === 'nhanh'} onChange={() => setCach('nhanh')} /> <b>Viết nhanh</b> <small className="ad-muted">bot Gemini/Groq viết ngay, xong trong vài phút, không ảnh, chỉ dùng số có sẵn trên web.</small></label>
      </fieldset>
      <label className="ad-field"><span>Yêu cầu thêm cho bot (không bắt buộc)</span><textarea className="ad-input" rows={2} maxLength={300} value={yc} onChange={(e) => setYc(e.target.value)} placeholder="vd. tập trung vào biển báo cửa chui, lỗi hay bị phạt" /><small className="ad-muted">Lấy sẵn từ ô Ghi chú. Bot viết theo hướng này.</small></label>
      <p className="ad-muted">{loai === 'viet' ? 'Bot viết cả bài (khoảng 5–10 phút), số liệu lấy từ ô tự cập nhật.' : 'Bot thêm 1 mục trả lời đúng từ khoá và 1–2 câu hỏi đáp, không sửa phần đã có.'} Xong bot để nháp và nhắn Zalo kèm link xem trước; bạn duyệt thì mới lên web. Mỗi ngày tối đa 5 việc.</p>
      {err ? <p className="ad-err" role="alert">{err}</p> : null}
      <div className="ad-dlg__foot"><button className="btn btn--ghost btn--sm" type="button" data-close>Huỷ</button>
        <Busy className="btn btn--primary btn--sm" run={async () => {
          setErr('');
          try { const r = await api('bot/giao', { method: 'POST', body: { id: x.id, loai, key, title, xe, slug, yeu_cau: yc, cach } }); toast(`Đã giao bot (#${r.so}).`, 'success'); onClose(); onDone(r.items, r.so); }
          catch (e: any) { setErr(e.message); }
        }}>Giao bot</Busy></div>
    </form>
  </Dialog>;
}

// Bot viết bài làm tốt đến đâu: đạt / trượt / lỗi, lỗi kiểm bài hay gặp (worker/bot-viec.js, bot:nhat-ky)
function BotStats() {
  const L = useLoad(() => api('bot/thong-ke'));
  if (L.error) return <p className="ad-muted">Chưa tải được: {L.error.message}</p>;
  if (!L.data) return <p className="ad-muted">Đang tải…</p>;
  const { kq, tbLanThu, nhom, list } = L.data;
  if (!list.length) return <p className="ad-muted">Chưa có lần chạy nào được ghi (bắt đầu ghi từ 23/12). Giao bot một việc để có số liệu.</p>;
  const tong = kq.dat + kq.truot + kq.loi;
  const KQ: Record<string, [string, string]> = { dat: ['Đạt', 'success'], truot: ['Trượt kiểm bài', 'warning'], loi: ['Lỗi', 'danger'] };
  return <>
    <div className="ad-stats">
      <div><b>{tong}</b><span>lần chạy</span></div>
      <div><b>{Math.round((kq.dat / tong) * 100)}%</b><span>đạt ({kq.dat})</span></div>
      <div><b>{kq.truot}</b><span>trượt kiểm bài</span></div>
      <div><b>{kq.loi}</b><span>lỗi khác</span></div>
      <div><b>{tbLanThu ?? '–'}</b><span>lần thử trung bình khi đạt</span></div>
      <div><b>{kq.duyet}/{kq['tu-choi']}</b><span>duyệt / từ chối</span></div>
    </div>
    {nhom.length ? <><h3 className="ad-sub">Lỗi kiểm bài hay gặp (lần thử cuối của bài trượt)</h3>
      <ul className="ad-bars">{nhom.map(([g, n]: [string, number]) => <li key={g}><span>{g}</span><i style={{ width: `${(n / nhom[0][1]) * 100}%` }} /><b>{n}</b></li>)}</ul></> : null}
    <div className="table-wrap"><table className="table ad-table"><thead><tr><th>#</th><th>Việc</th><th>Kết quả</th><th>Lỗi lần thử cuối</th></tr></thead>
      <tbody>{list.map((x: any) => <tr key={x.so}><td>{x.so}</td><td><b>{x.key}</b><br /><small className="ad-muted">{x.loai === 'sua' ? 'Sửa bài cũ' : 'Bài mới'} · {ago(x.at)}{x.provider ? ` · ${x.provider}` : ''}{x.tries ? ` · ${x.tries} lần thử` : ''}</small></td>
        <td><span className={`badge badge--${KQ[x.kq]?.[1] || 'neutral'}`}>{KQ[x.kq]?.[0] || x.kq}</span>{x.duyet ? <small className="ad-muted"> · {x.duyet === 'duyet' ? 'đã duyệt' : 'từ chối'}</small> : null}</td>
        <td><small>{(x.errors || []).slice(0, 3).join(' · ')}</small>{x.run ? <> <a href={runHref(x.run)}>lần chạy →</a></> : null}</td></tr>)}</tbody></table></div>
  </>;
}

// Bảng theo dõi việc giao bot, mở ngay trong Kế hoạch bài: các bước của việc + lần chạy trên GitHub (từng bước, nhật ký).
// Chưa xong thì tự làm mới mỗi 10 giây.
const TRACK = [['cho', 'Đã giao, chờ nhận việc'], ['lam', 'Bot đang viết'], ['duyet', 'Xong, chờ bạn duyệt'], ['xong', 'Đã đăng']] as const;
function TrackDialog({ so, onClose, onChange }: { so: number; onClose: () => void; onChange: () => void }) {
  const L = useLoad(() => api(`bot/theo-doi?so=${so}`), [so]);
  const b = L.data?.item.bot;
  const live = !!b && (b.state === 'cho' || b.state === 'lam');
  const prev = useRef('');
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') L.reload(true); }, 10e3);
    return () => clearInterval(t);
  }, [live]);
  useEffect(() => { if (b && prev.current && prev.current !== b.state) onChange(); if (b) prev.current = b.state; }, [b?.state]);
  const at = b ? (b.state === 'claude' ? 0 : b.state === 'loi' ? (b.run ? 1 : 0) : b.state === 'tu-choi' ? 2 : TRACK.findIndex(([k]) => k === b.state)) : -1;
  return <Dialog wide onClose={onClose} label={`Theo dõi việc bot #${so}`}>
    <DlgHead>Theo dõi việc bot #{so}{b ? ` · ${b.title || b.key}` : ''}</DlgHead>
    {L.error ? <ErrorBox e={L.error} /> : !b ? <Loading /> : <div className="ad-track">
      <ol className="ad-track__steps">{TRACK.map(([k, t], i) => {
        const cls = b.state === 'loi' && i === at ? 'is-fail' : i < at || (i === at && (k === 'xong' || b.state === 'tu-choi')) ? 'is-done' : i === at ? 'is-now' : '';
        return <li key={k} className={cls}><span className="ad-track__n">{cls === 'is-done' ? '✓' : cls === 'is-fail' ? '✕' : i + 1}</span>{t}</li>;
      })}</ol>
      {b.state === 'claude' ? <p className="ad-muted">Xếp cho lượt viết bài theo quy trình chuẩn lúc <b>{L.data.luot}</b>. Viết xong (khoảng 30–60 phút sau giờ đó) bot Zalo nhắn link duyệt. Chờ quá 30 tiếng thì bot nhanh viết thay.</p> : null}
      {b.state === 'cho' ? <p className="ad-muted">{L.data.busy ? `Bot đang làm việc khác, việc này xếp thứ ${L.data.queue} trong hàng chờ.` : 'Bot sẽ nhận việc trong ít phút (mỗi ngày tối đa 5 việc; hết lượt thì làm hôm sau).'}</p> : null}
      {b.state === 'lam' && !L.data.runId ? <p className="ad-muted">GitHub đang khởi động lần chạy…</p> : null}
      {b.state === 'loi' ? <p className="ad-err">{b.loi}</p> : null}
      {b.state === 'tu-choi' ? <p className="ad-muted">Bạn đã từ chối bản nháp này. Có thể bấm Giao bot lại.</p> : null}
      {b.state === 'duyet' ? <p><a className="btn btn--primary btn--sm" href={`#/duyet/${so}`}>Xem bài nháp và duyệt →</a></p> : null}
      {b.state === 'xong' ? <p><a href={`/blog/${b.slug}`} target="_blank" rel="noopener">Xem bài trên web ↗</a></p> : null}
      {L.data.runId ? <div className="ad-track__run"><h3 className="ad-sub">Lần chạy trên GitHub</h3><RunDetail id={L.data.runId} bare /></div> : null}
    </div>}
  </Dialog>;
}

function Backups({ after }: { after: () => void }) {
  const L = useLoad(() => api('backup'));
  if (L.error) return <p className="ad-empty">Chưa tải được: {L.error.message}</p>;
  if (!L.data) return <p className="ad-empty">Đang tải…</p>;
  if (!L.data.items.length) return <p className="ad-empty">Chưa có bản sao lưu. Bản đầu tiên được tạo lúc 3 giờ sáng sau khi có dữ liệu.</p>;
  return <ul className="ad-backup__list">{L.data.items.slice(0, 20).map((x: any) => {
    const name = `${KEY_NAME[x.key] || x.key} ngày ${dmy(x.day)}`;
    return <li key={x.key + x.day}><span><b>{KEY_NAME[x.key] || x.key}</b> · {dmy(x.day)}</span>
      <Busy className="btn btn--ghost btn--sm" run={async () => {
        try {
          const r = await api(`backup?key=${encodeURIComponent(x.key)}&day=${encodeURIComponent(x.day)}`);
          const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(r.data, null, 2)], { type: 'application/json' })), download: `${x.key}-${x.day}.json` });
          a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        } catch (e: any) { toast(e.message, 'danger'); }
      }}>Tải về</Busy>
      <Busy run={async () => {
        if (!confirm(`Khôi phục ${name}? Dữ liệu hiện tại được sao lưu trước, nên vẫn quay lại được.`)) return;
        try { await api('backup/restore', { method: 'POST', body: { key: x.key, day: x.day } }); toast(`Đã khôi phục ${name}.`, 'success'); after(); }
        catch (e: any) { toast(e.message, 'danger'); }
      }}>Khôi phục</Busy></li>;
  })}</ul>;
}

export default function Plan({ q }: ScreenProps) {
  const L = useLoad(() => Promise.all([api('plan'), meta()]));
  const [f, setF] = useState(q.get('loc') ?? 'mo');
  const [items, setItems] = useState<any[] | null>(null);
  const [text, setText] = useState(''); const [slug, setSlug] = useState('');
  const [seo, setSeo] = useState<{ d?: any; e?: ApiError }>({});
  const [giao, setGiao] = useState<any>(null);
  const [track, setTrack] = useState<number | null>(null);
  useEffect(() => { setHashQuiet(`#/ke-hoach${f !== 'mo' ? `?loc=${f}` : ''}`); }, [f]);
  useEffect(() => { if (L.data) setItems(L.data[0].items); }, [L.data]);
  useEffect(() => { api('seo?days=28').then((d) => setSeo({ d }), (e) => setSeo({ e })); }, []);
  const head = <Head title="Kế hoạch bài" sub="Việc cần làm cho blog: từ khoá Google sắp lên trang 1 và ý tưởng của bạn. Bấm “Giao bot” để bot viết nháp, duyệt trên Zalo hoặc ở đây.">
    <a className="btn btn--primary btn--sm" href="#/bai/moi">Viết bài mới</a><ReloadBtn reload={() => L.reload()} /></Head>;
  if (L.error) return <>{head}<ErrorBox e={L.error} /></>;
  if (!L.data || !items) return <>{head}<Loading /></>;
  const [plan, m] = L.data;
  const titles: Record<string, string> = Object.fromEntries(Object.entries<any>(m.posts || {}).map(([k, v]) => [k, v.title]));
  const send = async (body: any, msg?: string) => {
    try { const r = await api('plan', { method: 'POST', body }); setItems(r.items); if (msg) toast(msg, 'success'); return true; }
    catch (e: any) { toast(e.message, 'danger'); return false; }
  };
  const list = items.filter((x) => inFilter(x, f));
  const have = new Set(items.map((x) => keyOf(x.text)));
  return <>
    {head}
    <div className="ad-plan">
      <section className="ad-card ad-card--flush">
        <form className="ad-plan__add" onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim()) return;
          if (await send({ op: 'add', kind: 'y-tuong', text: text.trim(), slug }, 'Đã thêm việc.')) { setText(''); setSlug(''); }
        }}>
          <label className="visually-hidden" htmlFor="kh-text">Việc mới</label>
          <input className="ad-input" id="kh-text" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ý tưởng bài mới hoặc việc cần sửa, vd. “Bài: chi phí nuôi Vision 1 năm”" autoComplete="off" />
          <label className="visually-hidden" htmlFor="kh-slug">Bài liên quan</label>
          <select className="select ad-select" id="kh-slug" value={slug} onChange={(e) => setSlug(e.target.value)}><option value="">Bài mới (chưa có)</option>
            {Object.entries(titles).sort((a, b) => a[1].localeCompare(b[1], 'vi')).map(([k, t]) => <option key={k} value={k}>Sửa: {t}</option>)}</select>
          <button className="btn btn--primary btn--sm" type="submit">Thêm việc</button>
        </form>
        <div className="ad-toolbar ad-toolbar--plain">
          <div className="segmented ad-seg" role="tablist" aria-label="Lọc">{FILTERS.map(([k, t]) =>
            <button key={k} className="segmented__item" type="button" role="tab" aria-selected={f === k} onClick={() => setF(k)}>{t} <span className="ad-n">{items.filter((x) => inFilter(x, k)).length}</span></button>)}</div>
        </div>
        <div className="table-wrap"><table className="table ad-table ad-plan__table">
          <thead><tr><th>Việc</th><th>Bài</th><th>Trạng thái</th><th>Bot</th><th>Ghi chú</th><th></th></tr></thead>
          <tbody>{list.map((x) => <tr key={x.id} className={x.status === 'xong' || x.status === 'bo-qua' ? 'is-done' : ''}>
            <td><div className="ad-plan__what">{x.kind === 'seo' ? <span className="badge badge--primary">Google</span> : <span className="badge badge--neutral">Ý tưởng</span>}<b>{x.text}</b></div>
              <small className="ad-muted">{x.stats ? `Vị trí ${pos(x.stats.position)} · ${money(x.stats.impressions)} hiển thị · ${money(x.stats.clicks)} bấm · ` : ''}thêm {ago(x.at)}</small></td>
            <td>{x.slug ? <a href={`#/bai/${x.slug}`}>{titles[x.slug] || x.slug}</a> : <a className="ad-muted" href="#/bai/moi">Viết bài mới →</a>}</td>
            <td><select className="select ad-select ad-select--sm" aria-label="Trạng thái" value={x.status} onChange={(e) => send({ op: 'update', id: x.id, status: e.target.value }, e.target.value === 'xong' ? 'Đã đánh dấu xong.' : 'Đã đổi trạng thái.')}>
              {Object.entries<string>(plan.statuses).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></td>
            <td className="ad-plan__bot">{x.bot && x.bot.state !== 'tu-choi' && x.bot.state !== 'loi'
              ? <button type="button" className="ad-plan__track" onClick={() => setTrack(x.bot.so)} title="Mở bảng theo dõi"><span className={`badge badge--${BOT_BADGE[x.bot.state]}`}>{BOT_TEXT[x.bot.state]}</span> #{x.bot.so}</button>
              : x.status === 'xong' || x.status === 'bo-qua' ? null
              : <>{x.bot ? <button type="button" className="ad-plan__track ad-muted" onClick={() => setTrack(x.bot.so)}>{BOT_TEXT[x.bot.state]} #{x.bot.so}</button> : null}
                <button className="btn btn--secondary btn--sm" type="button" onClick={() => setGiao(x)}>Giao bot</button></>}</td>
            <td><input className="ad-input ad-input--sm" defaultValue={x.note} maxLength={500} placeholder="Thêm ghi chú" aria-label="Ghi chú"
              onBlur={(e) => { if (e.target.value !== (x.note || '')) send({ op: 'update', id: x.id, note: e.target.value }, 'Đã lưu ghi chú.'); }} /></td>
            <td className="ad-cell-act"><button className="ad-ext ad-ext--del" type="button" title="Xoá việc" aria-label={`Xoá việc ${x.text}`}
              onClick={() => { if (confirm(`Xoá việc “${x.text}” khỏi kế hoạch?`)) send({ op: 'remove', id: x.id }, 'Đã xoá việc.'); }}><TrashIcon /></button></td>
          </tr>)}</tbody>
        </table></div>
        {giao ? <GiaoDialog x={giao} titles={titles} cars={m.cars || []} onDone={(items, so) => { setItems(items); setTrack(so); }} onClose={() => setGiao(null)} /> : null}
        {track ? <TrackDialog so={track} onClose={() => setTrack(null)} onChange={() => api('plan').then((r) => setItems(r.items), () => {})} /> : null}
        {list.length ? null : <p className="ad-empty">{items.length ? 'Không có việc nào ở mục này.' : 'Chưa có việc nào. Thêm ý tưởng ở ô trên, hoặc bấm “Thêm vào kế hoạch” ở gợi ý từ Google bên dưới.'}</p>}
      </section>
      <section className="ad-card">
        <div className="ad-card__head"><h2>Bot viết bài</h2><span className="ad-muted">30 lần chạy gần nhất · trượt nhiều ở nhóm nào thì báo để chỉnh lời dặn bot</span></div>
        <BotStats />
      </section>
      <section className="ad-card">
        <div className="ad-card__head"><h2>Gợi ý từ Google</h2><span className="ad-muted">Từ khoá sắp lên trang 1 · 28 ngày</span></div>
        {seo.e ? <p className="ad-muted">{seo.e.status === 503 ? <>Chưa kết nối Search Console. Xem các bước ở trang <a href="#/hieu-qua">Hiệu quả</a>.</> : `Chưa tải được số liệu Google: ${seo.e.message}`}</p>
          : !seo.d ? <p className="ad-muted">Đang tải…</p>
          : !seo.d.near.length ? <p className="ad-muted">Chưa có từ khoá nào ở vị trí 8–20 đủ lượt hiển thị. Quay lại sau vài tuần.</p>
          : <><p className="ad-muted ad-near__tip">Người ta đã tìm các từ khoá này mà bài còn ở trang 2. Thêm vào kế hoạch rồi bổ sung đoạn trả lời đúng ý từ khoá (hoặc một câu hỏi đáp) vào bài.</p>
            <div className="table-wrap"><table className="table ad-table ad-table--num ad-plan__seo">
              <thead><tr><th>Từ khoá</th><th>Vị trí</th><th>Hiển thị</th><th>Bấm</th><th>Bài</th><th></th></tr></thead>
              <tbody>{seo.d.near.map((r: any) => {
                const s = isPost(r.path) ? r.path.slice(6) : '';
                return <tr key={r.query + r.path}><td><b>{r.query}</b></td><td>{pos(r.position)}</td><td>{money(r.impressions)}</td><td>{money(r.clicks)}</td>
                  <td className="ad-seo__page">{s ? <a href={`#/bai/${s}`}>{titles[s] || s}</a> : <code>{r.path}</code>}</td>
                  <td className="ad-cell-act">{have.has(keyOf(r.query)) ? <span className="badge badge--success">Đã có</span>
                    : <Busy run={() => send({ op: 'add', kind: 'seo', text: r.query, slug: s, stats: { position: r.position, impressions: r.impressions, clicks: r.clicks } }, 'Đã thêm vào kế hoạch.')}>Thêm vào kế hoạch</Busy>}</td></tr>;
              })}</tbody></table></div></>}
      </section>
      <section className="ad-card ad-card--flush">
        <div className="ad-card__head"><h2>Bản sao lưu</h2><span className="ad-muted">Kế hoạch và lịch hẹn giờ đăng tự sao lưu mỗi ngày lúc 3 giờ sáng (khi có thay đổi), giữ 60 ngày</span></div>
        <Backups after={() => L.reload()} />
      </section>
    </div>
  </>;
}
