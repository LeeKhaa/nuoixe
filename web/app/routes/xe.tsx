// /xe/:slug: giá, tiền xăng, thông số, ví dụ trả góp, xe cùng tầm giá. Trang chỉ đọc.
import { Fragment } from 'react';
import type { Route } from './+types/xe';
import type { ViewData } from '../types/page';
import { xe } from '../lib/legacy';
import { WarnIcon } from '../components/ui/Warn';
import { SrcFold } from '../components/ui/SrcFold';

type LV = { label: string; value: string };
type BudgetRow = { self: boolean; name: string; href: string; type: string; price: string; priceDiff: string; fuel: string; fuelDiff: string; cheaperFuel: boolean; compare: string | null };

export const loader = ({ params }: Route.LoaderArgs) => {
  try { return xe.detail(params.slug).data as ViewData; } catch { throw new Response('Không có', { status: 404 }); }
};

export default function Xe({ loaderData: d }: Route.ComponentProps) {
  const b = d.budget;
  return (
    <div className="container xe-page">
      <div className="xe-page__head">
        <div className="xe-page__title">
          <div>
            <h1 className="t-h1">{d.xe.fullName}</h1>
            <p className="muted xe-page__sub">{d.subtitle}</p>
          </div>
        </div>
      </div>

      {d.stopped && <div className="alert alert--warning"><WarnIcon /><p><span className="alert__title">Xe đã ngừng bán.</span> {d.priceNote}</p></div>}

      <div className="stats">
        {(d.stats as (LV & { note: string })[]).map((s) => <div className="stat" key={s.label}><span className="stat__label">{s.label}</span><span className="stat__value">{s.value}</span><span className="stat__note">{s.note}</span></div>)}
      </div>

      <div className="grid-12 xe-page__body">
        <div className="xe-page__main">
          <section className="xe-section" aria-labelledby="tien-xang">
            <h2 className="t-h2" id="tien-xang">Tiền xăng mỗi tháng</h2>
            <div className="table-wrap"><table className="table">
              <caption><SrcFold>{d.xe.name}, đi 26 ngày/tháng, xăng {d.fuelPrice}/lít ({d.fuelNote}). Chưa gồm gửi xe, nhớt, bảo dưỡng.</SrcFold></caption>
              <thead><tr><th scope="col">Quãng đường</th><th scope="col" className="is-num hide-sm">Km/tháng</th><th scope="col" className="is-num">Lít/tháng</th><th scope="col" className="is-num">Tiền xăng</th></tr></thead>
              <tbody>{(d.fuelRows as { label: string; km: string; litres: string; cost: string; selected: boolean }[]).map((r) => <tr key={r.label} className={r.selected ? 'is-selected' : undefined}><th scope="row">{r.label}</th><td className="is-num hide-sm">{r.km}</td><td className="is-num">{r.litres}</td><td className="is-num is-strong">{r.cost}</td></tr>)}</tbody>
            </table></div>
            {d.xe.fuel.note && <p className="t-small muted">Ghi chú mức ăn xăng: {d.xe.fuel.note}</p>}
            {d.udc && <p className="t-small muted">Mức ăn xăng của {d.xe.name} đo theo cách mới (UDC) của Honda, thường cao hơn cách đo cũ. Đừng so trực tiếp với xe đo cách cũ.</p>}
            <p><a href={d.links.cost}>Tính thêm gửi xe, nhớt, bảo dưỡng theo cách đi của bạn</a></p>
          </section>

          <section className="xe-section" aria-labelledby="gia">
            <h2 className="t-h2" id="gia">Phiên bản và giá niêm yết</h2>
            <div className="table-wrap"><table className="table">
              <caption><SrcFold>Giá {d.xe.brand} đề xuất. Chưa gồm lệ phí trước bạ, biển số. Giá ở cửa hàng có thể khác.</SrcFold></caption>
              <thead><tr><th scope="col">Phiên bản</th><th scope="col" className="is-num">Giá</th></tr></thead>
              <tbody>{(d.versions as { name: string; price: string }[]).map((v) => <tr key={v.name}><th scope="row">{v.name}</th><td className="is-num is-strong">{v.price}</td></tr>)}</tbody>
            </table></div>
            {!d.stopped && d.priceNote && <p className="t-small muted">{d.priceNote}</p>}
            {d.rollon && <div className="xe-rollon"><span>Giá lăn bánh {d.rollon.version} ở Hà Nội, TP.HCM <b>{d.rollon.kv1}</b> · tỉnh khác <b>{d.rollon.kv2}</b></span><a href={d.rollon.href}>Xem từng phiên bản</a></div>}
          </section>

          <section className="xe-section" aria-labelledby="thong-so">
            <h2 className="t-h2" id="thong-so">Thông số kỹ thuật</h2>
            <div className="table-wrap"><table className="table">
              {d.specNote && <caption><SrcFold>{d.specNote}.</SrcFold></caption>}
              <tbody>{(d.facts as LV[]).map((f) => <tr key={f.label}><th scope="row">{f.label}</th><td className="is-num">{f.value}</td></tr>)}</tbody>
            </table></div>
            {!d.stopped && <p><a href={d.links.compare}>So sánh thông số với xe khác</a></p>}
          </section>

          <section className="xe-section" aria-labelledby="hoi-dap">
            <h2 className="t-h2" id="hoi-dap">Câu hỏi thường gặp</h2>
            <div className="accordion">
              {(d.faq as { q: string; a: string }[]).map((f) => <details className="accordion__item" key={f.q}><summary>{f.q}</summary><div className="accordion__body"><p>{f.a}</p></div></details>)}
            </div>
          </section>
        </div>

        <aside className="xe-page__side">
          <section className="xe-card" aria-labelledby="vd-tra-gop">
            <h2 className="t-h3" id="vd-tra-gop">Ví dụ trả góp</h2>
            <p className="t-small muted">{d.loan.base}, trả trước {d.loan.downPct}% ({d.loan.down}), lãi giảm dần {d.loan.rate}%/tháng. Lãi suất chỉ là ví dụ, gói thật có thể khác.</p>
            <div className="xe-card__loans">
              {(d.loan.items as { months: number; monthly: string; interest: string }[]).map((l) => <div className="stat" key={l.months}><span className="stat__label">{l.months} tháng</span><span className="stat__value">{l.monthly}</span><span className="stat__note">Tổng lãi {l.interest}</span></div>)}
            </div>
            <a className="btn btn--ghost xe-card__link" href={d.links.loan}>Tự tính gói của bạn</a>
          </section>

          {d.peers.length > 0 && <section aria-labelledby="cung-phan-khuc">
            <h2 className="t-h3" id="cung-phan-khuc">Xe cùng phân khúc</h2>
            <ul className="peer-list">
              {(d.peers as { name: string; href: string; meta: string; compare: string }[]).map((p) => <li className="peer" key={p.href}><span className="peer__name"><a href={p.href}>{p.name}</a><span className="t-small muted">{p.meta}</span></span><a className="btn btn--secondary btn--sm" href={p.compare}>So sánh<span className="visually-hidden"> chi phí với {p.name}</span></a></li>)}
            </ul>
          </section>}
        </aside>
      </div>

      {b && <section className="xe-section xe-budget" aria-labelledby="cung-tam-gia">
        <h2 className="t-h2" id="cung-tam-gia">Xe khác cùng tầm giá</h2>
        <p className="muted">Xe đang bán, giá đề xuất trong khoảng {b.range}, mọi loại xe. Tiền xăng tính cho 30 km/ngày, 26 ngày/tháng, xăng {d.fuelPrice}/lít.</p>
        <div className="table-wrap"><table className="table">
          <caption className="visually-hidden">So {d.xe.name} với xe khác cùng tầm giá</caption>
          <thead><tr><th scope="col">Xe</th><th scope="col" className="hide-sm">Loại</th><th scope="col" className="is-num">Giá từ</th><th scope="col" className="is-num hide-sm">Chênh giá</th><th scope="col" className="is-num">Tiền xăng/tháng</th><th scope="col" className="is-num hide-sm">Chênh xăng</th><th scope="col" className="hide-sm"><span className="visually-hidden">So sánh</span></th></tr></thead>
          <tbody>{(b.rows as BudgetRow[]).map((r) => <tr key={r.href} className={r.self ? 'is-selected' : undefined}>
            <th scope="row">{r.self ? <>{r.name} <span className="badge badge--primary">Xe này</span></> : <a href={r.href}>{r.name}</a>}</th>
            <td className="hide-sm">{r.type}</td><td className="is-num">{r.price}</td><td className="is-num hide-sm">{r.priceDiff}</td><td className="is-num">{r.fuel}</td>
            <td className={`is-num hide-sm${r.cheaperFuel ? ' xe-budget__less' : ''}`}>{r.fuelDiff}</td>
            <td className="hide-sm">{r.compare && <a className="btn btn--ghost btn--sm" href={r.compare}>So sánh<span className="visually-hidden"> {d.xe.name} với {r.name}</span></a>}</td>
          </tr>)}</tbody>
        </table></div>
        {b.udcMix && <p className="t-small muted">* Honda đo mức ăn xăng theo cách mới (UDC), thường cao hơn cách đo cũ, nên chênh tiền xăng giữa xe có * và xe không có * chỉ để tham khảo.</p>}
      </section>}

      <details className="tk-note xe-page__sources"><summary>Nguồn số liệu</summary><p>{(d.sources as { url: string; host: string; date: string; last: boolean }[]).map((s) => <Fragment key={s.url}><a href={s.url} rel="noopener" target="_blank">{s.host}</a> (tra {s.date}){!s.last && ' · '}</Fragment>)}. Thấy số sai? <a href="/lien-he">Báo cho chúng tôi</a>.</p></details>
    </div>
  );
}
