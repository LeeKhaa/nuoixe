// /muc-phat-xe-may, /muc-phat-o-to: bảng lỗi dựng sẵn, lọc theo loại xe, nhóm lỗi, chữ tìm (hàm match của model)
import { useEffect, useMemo, useState } from 'react';
import type { Route } from './+types/muc-phat';
import type { ViewData } from '../types/page';
import { thongtin } from '../lib/legacy';
import { match } from '../../../app/models/mucphat.model.js';

type Item = { group: string; name: string; money: string; ref: string; nd238?: boolean; from?: string; note?: string; points?: number; ban?: string; extra?: string };
type Chip = { v: string; label: string };

export const loader = ({ request }: Route.LoaderArgs) => {
  const oto = new URL(request.url).pathname.startsWith('/muc-phat-o-to');
  const d = (oto ? thongtin.mucPhatOto() : thongtin.mucPhat()).data as ViewData;
  const { clientJson: _, ...rest } = d; // trình duyệt dùng thẳng d.items
  return rest as ViewData;
};

export default function MucPhat({ loaderData: d }: Route.ComponentProps) {
  const [q, setQ] = useState('');
  const [pick, setPick] = useState({ g: '', xe: '' });
  const items = d.items as Item[];
  const on = useMemo(() => items.map((it) => match(it, pick.g, q, pick.xe)), [items, pick, q]);
  const n = on.filter(Boolean).length;
  // Điện thoại: hiện 20 lỗi đầu, bấm "Xem thêm" để mở tiếp (mobile.css ẩn dòng data-over; máy tính hiện hết)
  const STEP = 20;
  const [limit, setLimit] = useState(STEP);
  useEffect(() => setLimit(STEP), [pick, q]);
  const rank = useMemo(() => { let k = 0; return on.map((x) => (x ? k++ : -1)); }, [on]);
  const chip = (k: 'g' | 'xe', c: Chip) => <button className="chip" type="button" key={c.v} aria-pressed={pick[k] === c.v} onClick={() => setPick({ ...pick, [k]: c.v })}>{c.label}</button>;
  return (
    <div className="container tool-page">
      <div className="mp-head">
        <h1 className="pg-h1">{d.h1}</h1>
        <nav className="mp-veh" aria-label="Loại phương tiện">{(d.tabs as { href: string; label: string; on: boolean }[]).map((t) => <a href={t.href} key={t.href} {...(t.on ? { 'aria-current': 'page' as const } : {})}>{t.label}</a>)}</nav>
      </div>

      <div className="tk-col">
        <form className="tk-card mp-filter" id="muc-phat" role="search" onSubmit={(e) => e.preventDefault()}>
          <label className="visually-hidden" htmlFor="mp-q">Tìm lỗi</label>
          <input className="field__input mp-q" id="mp-q" type="search" placeholder={d.placeholder} autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
          {d.xe?.length > 0 && <div className="mp-row"><span className="mp-row__h">Loại xe</span><div className="chips" data-k="xe" aria-label="Loại xe">{(d.xe as Chip[]).map((c) => chip('xe', c))}</div></div>}
          <div className="mp-row"><span className="mp-row__h">Nhóm lỗi</span><div className="chips" data-k="g" aria-label="Nhóm lỗi">
            {chip('g', { v: '', label: 'Tất cả' })}
            {(d.groups as { id: string; label: string }[]).map((g) => chip('g', { v: g.id, label: g.label }))}
          </div></div>
        </form>

        <section className="tk-card" aria-labelledby="mp-title">
          <div className="tk-card__h"><h2 id="mp-title"><span data-r="count" aria-live="polite">{n}</span> {d.countLabel}</h2><span className="t-small muted">{d.countSub}</span></div>
          <div className="table-wrap"><table className="table mp-table"><colgroup><col /><col className="mp-c-tien" /><col className="mp-c-diem" /><col className="mp-c-them" /><col className="mp-c-cc" /></colgroup>
            <thead><tr><th scope="col">Lỗi</th><th scope="col" className="is-num">Phạt tiền</th><th scope="col" className="is-num">Trừ điểm bằng</th><th scope="col">Phạt thêm</th><th scope="col">Căn cứ (NĐ 168)</th></tr></thead>
            <tbody>{items.map((it, i) => <tr data-i="" key={i} hidden={!on[i]} data-over={rank[i] >= limit ? '' : undefined}>
              <th scope="row">{it.name}{it.nd238 && <> <span className="mp-tag">Sửa theo NĐ 238</span></>}{it.from && <> <span className="mp-tag mp-tag--soon">Áp dụng từ {it.from}</span></>}{it.note && <span className="mp-note">{it.note}</span>}</th>
              <td className="is-num mp-money">{it.money}</td>
              <td className="is-num mp-pts">{it.points ? <span className="badge badge--warning">−{it.points} điểm</span> : <span className="mp-none">–</span>}</td>
              <td className="mp-extra">{it.ban && <span className="badge badge--danger">Tước bằng {it.ban}</span>}{it.extra && <span className="badge badge--neutral">{it.extra}</span>}{!it.ban && !it.extra && <span className="mp-none">–</span>}</td>
              <td className="mp-ref">{it.ref}</td>
            </tr>)}</tbody>
          </table></div>
          {n > limit && <button type="button" className="btn btn--secondary mp-more" onClick={() => setLimit(limit + STEP * 2)}>Xem thêm {Math.min(STEP * 2, n - limit)} lỗi <span className="muted">(còn {n - limit})</span></button>}
          <p className="mp-empty" data-r="empty" hidden={n > 0}>Không thấy lỗi nào khớp. Thử từ khác, ví dụ {d.emptyHint}.</p>
          <p className="pg-src">{d.lead}</p>
          <details className="tk-note">
            <summary>Nguồn · Lưu ý</summary>
            <ul>
              <li><a href={d.decree.url} rel="noopener" target="_blank">{d.decree.name}</a> (hiệu lực {d.decree.date}): {d.decree.note}</li>
              <li><a href={d.amend.url} rel="noopener" target="_blank">{d.amend.name}</a> (hiệu lực {d.amend.date}): {d.amend.note}</li>
              <li>{d.scope} Mức phạt cụ thể trong khung do người có thẩm quyền quyết định. Cập nhật {d.updated}.</li>
            </ul>
          </details>
        </section>
        <p className="tk-links">{(d.links as { href: string; label: string }[]).map((l) => <a href={l.href} key={l.href}>{l.label}</a>)}</p>
      </div>
    </div>
  );
}
