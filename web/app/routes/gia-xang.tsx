// /gia-xang: giá hôm nay, lịch sử, bảng tiền đổ → lít, đổ đầy bình. Trang chỉ đọc, không cần JS riêng.
import type { Route } from './+types/gia-xang';
import type { ViewData } from '../types/page';
import { thongtin } from '../lib/legacy';
import { PriceChart } from '../components/tool/PriceChart';

type Row = { time: string; date: string; iso: string; v1: string; v2: string; url: string; delta: string; down: boolean; up: boolean };
type Amount = { money: string; lit: string; km?: { v: number }[] };
type Tank = { slug: string; name: string; tank: string; money: string };

export const loader = () => thongtin.giaXang().data as ViewData;

export default function GiaXang({ loaderData: d }: Route.ComponentProps) {
  const c = d.change;
  return (
    <div className="container tool-page">
      <h1 className="pg-h1">Giá xăng hôm nay và lịch sử điều chỉnh</h1>

      <div className="tk-col">
        <section className="tk-card" aria-labelledby="gx-now">
          <div className="tk-card__h"><h2 id="gx-now">Xăng E10 RON 95-III · vùng 1</h2></div>
          <div className="tk-big"><small>Áp dụng từ {d.time} {d.date}</small><strong>{d.price}/lít</strong></div>
          <dl className="tk-rows">
            {c && <div><dt>So với kỳ trước ({c.date})</dt><dd className={c.down ? 'gx-down' : c.same ? '' : 'gx-up'}>{c.same ? 'không đổi' : <>{c.down ? '▼ giảm' : '▲ tăng'} {c.diff}</>}</dd></div>}
            <div><dt>Vùng 2 (xa kho, vùng sâu)</dt><dd>{d.region2}/lít</dd></div>
            {d.next && <div><dt>Kỳ điều chỉnh tới</dt><dd>Thứ Năm {d.next}</dd></div>}
          </dl>
        </section>

        <section className="tk-card" aria-labelledby="gx-chart">
          <div className="tk-card__h"><h2 id="gx-chart">Giá qua các kỳ</h2><span className="t-small muted">vùng 1, đ/lít</span></div>
          {d.chartD && <PriceChart c={d.chartD} kind="d" />}
          {d.chartM && <PriceChart c={d.chartM} kind="m" />}
          <div className="table-wrap"><table className="table t-cards">
            <caption className="visually-hidden">Giá xăng E10 RON 95-III các kỳ điều chỉnh</caption>
            <thead><tr><th scope="col">Kỳ áp dụng</th><th scope="col" className="is-num">Vùng 1</th><th scope="col" className="is-num">Vùng 2</th><th scope="col" className="is-num">So kỳ trước</th></tr></thead>
            <tbody>{(d.rows as Row[]).map((r) => <tr key={r.iso + r.time}>
              <th scope="row"><a href={r.url} rel="noopener" target="_blank"><time dateTime={r.iso}>{r.time} {r.date}</time></a></th>
              <td className="is-num" data-l="Vùng 1">{r.v1}</td><td className="is-num" data-l="Vùng 2">{r.v2}</td>
              <td className={`is-num${r.down ? ' gx-down' : ''}${r.up ? ' gx-up' : ''}`} data-l="So kỳ trước">{r.delta}</td>
            </tr>)}</tbody>
          </table></div>
          <p className="tk-note">Lịch sử giá lưu từ kỳ {d.since}, mỗi kỳ mới tự thêm vào. Giá xăng điều chỉnh vào thứ Năm hằng tuần, áp dụng từ 15:00.</p>
        </section>
        <section className="tk-card" aria-labelledby="gx-lit">
          <div className="tk-card__h"><h2 id="gx-lit">Đổ xăng bao nhiêu tiền được bao nhiêu lít?</h2><span className="t-small muted">giá {d.price}/lít</span></div>
          <div className="table-wrap"><table className="table t-cards">
            <caption className="visually-hidden">Số lít xăng và quãng đường đi được theo số tiền đổ, giá vùng 1 kỳ này</caption>
            <thead><tr><th scope="col">Đổ</th><th scope="col" className="is-num">Được (lít)</th>{(d.popular as { name: string }[]).map((p) => <th scope="col" className="is-num" key={p.name}>{p.name} đi được</th>)}</tr></thead>
            <tbody>{(d.byAmount as Amount[]).map((a) => <tr key={a.money}><th scope="row">{a.money}</th><td className="is-num" data-l="Được (lít)">{a.lit}</td>{a.km?.map((k, i) => <td className="is-num" key={i} data-l={`${(d.popular as { name: string }[])[i]?.name} đi được`}>khoảng {k.v} km</td>)}</tr>)}</tbody>
          </table></div>
          <p className="tk-note">Số lít = tiền đổ ÷ giá vùng 1 kỳ này. Số km tính theo mức tiêu hao nhiên liệu hãng công bố, đi thực tế trong phố thường được ít hơn. Xem cách tính chi tiết ở bài <a href="/blog/cach-tinh-tien-xang-di-lam">cách tính tiền xăng đi làm</a>.</p>
        </section>

        <section className="tk-card" aria-labelledby="gx-tank">
          <div className="tk-card__h"><h2 id="gx-tank">Đổ đầy bình xăng xe máy hết bao nhiêu tiền?</h2><span className="t-small muted">giá {d.price}/lít</span></div>
          <div className="table-wrap"><table className="table t-cards">
            <caption className="visually-hidden">Tiền đổ đầy bình xăng từng mẫu xe máy theo giá vùng 1 kỳ này</caption>
            <thead><tr><th scope="col">Xe</th><th scope="col" className="is-num">Bình xăng (lít)</th><th scope="col" className="is-num">Đổ đầy hết</th></tr></thead>
            <tbody>{(d.fullTank as Tank[]).map((t) => <tr key={t.slug}><th scope="row"><a href={`/xe/${t.slug}`}>{t.name}</a></th><td className="is-num" data-l="Bình xăng (lít)">{t.tank}</td><td className="is-num" data-l="Đổ đầy hết">khoảng {t.money}</td></tr>)}</tbody>
          </table></div>
          <p className="tk-note">Dung tích bình theo thông số của hãng; tiền đổ đầy làm tròn 100 đ, tính khi bình cạn hẳn nên đổ thực tế thường ít hơn.</p>
        </section>

        <p className="tk-links"><a href="/chi-phi-nuoi-xe">Tính tiền xăng mỗi tháng cho xe của bạn</a><a href="/xe-dien-hay-xe-xang">So với xe máy điện</a></p>
      </div>
    </div>
  );
}
