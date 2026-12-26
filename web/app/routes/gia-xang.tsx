// /gia-xang: giá xăng, dầu hôm nay (vùng 1), lịch sử, bảng tiền đổ → lít, đổ đầy bình. Trang chỉ đọc, không cần JS riêng.
import type { Route } from './+types/gia-xang';
import type { ViewData } from '../types/page';
import { thongtin } from '../lib/legacy';
import { PriceChart, PriceLegend } from '../components/tool/PriceChart';
import { DeltaMark, FuelPair, type Delta, type Fuel } from '../components/FuelPair';

type Gia = Delta & { price: string };
type Row = { time: string; date: string; iso: string; url: string; xang: Gia; dau: Gia | null };
type Amount = { money: string; lit: string; litDau: string | null; km?: { v: number }[] };
type Tank = { slug: string; name: string; tank: string; money: string };

export const loader = () => thongtin.giaXang().data as ViewData;

const GiaKy = ({ g }: { g: Gia | null }) => (g ? <span className="gx-gia"><span>{g.price}</span><span className="gx-gia__d"><DeltaMark x={g} /></span></span> : <>–</>);

export default function GiaXang({ loaderData: d }: Route.ComponentProps) {
  const popular = d.popular as { name: string }[];
  return (
    <div className="container tool-page">
      <h1 className="pg-h1">Giá xăng, dầu hôm nay và lịch sử điều chỉnh</h1>

      <div className="tk-col">
        <section className="tk-card" aria-labelledby="gx-now">
          <div className="tk-card__h"><h2 id="gx-now">Giá đang áp dụng</h2></div>
          <FuelPair fuels={d.fuels as Fuel[]} showDate={false} />
          <dl className="tk-rows">
            <div><dt>Áp dụng từ</dt><dd>{d.since}</dd></div>
            {d.next && <div><dt>Kỳ điều chỉnh tới</dt><dd>Thứ Năm {d.next}</dd></div>}
          </dl>
        </section>

        <section className="tk-card" aria-labelledby="gx-chart">
          <div className="tk-card__h"><h2 id="gx-chart">Giá qua các kỳ</h2><span className="t-small muted">vùng 1, đ/lít</span></div>
          {d.chartD && <PriceLegend c={d.chartD} />}
          {d.chartD && <PriceChart c={d.chartD} kind="d" />}
          {d.chartM && <PriceChart c={d.chartM} kind="m" />}
          <div className="table-wrap"><table className="table t-cards t-cards--2 gx-ky">
            <caption className="visually-hidden">Giá xăng E10 RON 95-III và dầu DO 0,05S-II các kỳ điều chỉnh, vùng 1</caption>
            <thead><tr><th scope="col">Kỳ áp dụng</th><th scope="col" className="is-num">Xăng E10 RON 95-III</th><th scope="col" className="is-num">Dầu DO 0,05S-II</th></tr></thead>
            <tbody>{(d.rows as Row[]).map((r) => <tr key={r.iso + r.time}>
              <th scope="row"><a href={r.url} rel="noopener" target="_blank"><time dateTime={r.iso}>{r.time} {r.date}</time></a></th>
              <td className="is-num" data-l="Xăng RON 95-III"><GiaKy g={r.xang} /></td>
              <td className="is-num" data-l="Dầu DO 0,05S-II"><GiaKy g={r.dau} /></td>
            </tr>)}</tbody>
          </table></div>
          <p className="tk-note">Giá xăng, dầu điều chỉnh vào 15:00 thứ Năm hằng tuần. ▲ ▼ là mức tăng, giảm so với kỳ trước.</p>
        </section>
        <section className="tk-card" aria-labelledby="gx-lit">
          <div className="tk-card__h"><h2 id="gx-lit">Đổ bao nhiêu tiền được bao nhiêu lít?</h2><span className="t-small muted">giá kỳ này</span></div>
          <div className="table-wrap"><table className="table t-cards t-cards--2">
            <caption className="visually-hidden">Số lít xăng, dầu và quãng đường đi được theo số tiền đổ, giá vùng 1 kỳ này</caption>
            <thead><tr><th scope="col">Đổ</th><th scope="col" className="is-num">Xăng (lít)</th><th scope="col" className="is-num">Dầu (lít)</th>{popular.map((p) => <th scope="col" className="is-num" key={p.name}>{p.name} đi được</th>)}</tr></thead>
            <tbody>{(d.byAmount as Amount[]).map((a) => <tr key={a.money}><th scope="row">{a.money}</th><td className="is-num" data-l="Xăng (lít)">{a.lit}</td><td className="is-num" data-l="Dầu (lít)">{a.litDau ?? '–'}</td>{a.km?.map((k, i) => <td className="is-num" key={i} data-l={`${popular[i]?.name} đi được`}>khoảng {k.v} km</td>)}</tr>)}</tbody>
          </table></div>
          <p className="tk-note">Theo mức ăn xăng hãng công bố; đi trong phố thường được ít hơn. Xem <a href="/blog/cach-tinh-tien-xang-di-lam">cách tính tiền xăng đi làm</a>.</p>
        </section>

        <section className="tk-card" aria-labelledby="gx-tank">
          <div className="tk-card__h"><h2 id="gx-tank">Đổ đầy bình xăng xe máy hết bao nhiêu tiền?</h2><span className="t-small muted">xăng {d.price}/lít</span></div>
          <div className="table-wrap"><table className="table t-cards t-cards--2">
            <caption className="visually-hidden">Tiền đổ đầy bình xăng từng mẫu xe máy theo giá vùng 1 kỳ này</caption>
            <thead><tr><th scope="col">Xe</th><th scope="col" className="is-num">Bình xăng (lít)</th><th scope="col" className="is-num">Đổ đầy hết</th></tr></thead>
            <tbody>{(d.fullTank as Tank[]).map((t) => <tr key={t.slug}><th scope="row"><a href={`/xe/${t.slug}`}>{t.name}</a></th><td className="is-num" data-l="Bình xăng (lít)">{t.tank}</td><td className="is-num" data-l="Đổ đầy hết">khoảng {t.money}</td></tr>)}</tbody>
          </table></div>
        </section>

        <p className="tk-links"><a href="/chi-phi-nuoi-xe">Tính tiền xăng mỗi tháng cho xe của bạn</a><a href="/xe-dien-hay-xe-xang">So với xe máy điện</a></p>
      </div>
    </div>
  );
}
