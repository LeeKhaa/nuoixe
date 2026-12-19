// /gia-lan-banh/<xe>: giá lăn bánh từng phiên bản của 1 mẫu xe (trang tĩnh, không có form).
import type { Route } from './+types/lan-banh-xe';
import type { ViewData } from '../types/page';
import { congcu } from '../lib/legacy';

type Row = { label: string; value: string };

export const loader = ({ params }: Route.LoaderArgs) => congcu.giaLanBanhXe(params.slug).data as ViewData;

export default function LanBanhXe({ loaderData: d }: Route.ComponentProps) {
  const others = d.others as { href: string; name: string }[];
  return (
    <div className="container tool-page">
      <h1 className="pg-h1">Giá lăn bánh {d.name} {d.site.year}</h1>

      <div className="alert alert--info lbx-ans"><p><b>Trả lời ngắn:</b> {d.name} lăn bánh từ <b>{d.total1}</b> ở {d.kv1} và từ <b>{d.total2}</b> ở tỉnh khác (bản {d.v0.name}, giá đề xuất {d.v0.price}). Chưa gồm chênh giá đại lý.</p></div>

      <div className="lbx-grid">
        <section className="tk-card" aria-labelledby="lbx-all">
          <div className="tk-card__h"><h2 id="lbx-all">Giá lăn bánh từng phiên bản</h2><span className="lbx-upd">cập nhật {d.updated}</span></div>
          <div className="table-wrap"><table className="table lbx-table">
            <caption className="visually-hidden">Giá lăn bánh {d.name} từng phiên bản theo nơi đăng ký</caption>
            <thead><tr><th scope="col">Phiên bản</th><th scope="col" className="is-num lbx-price">Giá đề xuất</th><th scope="col" className="is-num"><span className="lbx-long">{d.kv1}</span><span className="lbx-short">HN, HCM<span className="lbx-hu"> (đ)</span></span></th><th scope="col" className="is-num">Tỉnh khác<span className="lbx-hu"> (đ)</span></th></tr></thead>
            <tbody>{(d.versions as { name: string; price: string; kv1: string; kv2: string }[]).map((v) => <tr key={v.name}><th scope="row">{v.name}<small className="lbx-sub">Đề xuất {v.price}</small></th><td className="is-num lbx-price">{v.price}</td><td className="is-num"><b>{v.kv1}<span className="lbx-u">&nbsp;đ</span></b></td><td className="is-num"><b>{v.kv2}<span className="lbx-u">&nbsp;đ</span></b></td></tr>)}</tbody>
          </table></div>
          <FeeNote rules={d.feeRules} />
        </section>

        <div className="tk-col">
          <section className="tk-card" aria-labelledby="lbx-how">
            <div className="tk-card__h"><h2 id="lbx-how">Cách tính: bản {d.v0.name}, Hà Nội</h2></div>
            <div className="tk-big"><small>Giá lăn bánh ước tính</small><strong>{d.total1}</strong></div>
            <dl className="tk-rows">{(d.rows as Row[]).map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>
          </section>
          <p className="tk-links"><a href={`/gia-lan-banh?xe=${d.slug}`}>Đổi phiên bản, nơi đăng ký</a><a href="/tra-gop-xe-may">Tính trả góp {d.name}</a><a href={`/xe/${d.slug}`}>Thông số, ăn xăng</a></p>
        </div>
      </div>

      {others.length > 0 && <section className="lbx-more" aria-labelledby="lbx-more">
        <h2 id="lbx-more" className="t-h3">Giá lăn bánh xe {d.typeLabel} khác</h2>
        <p className="lbx-chips">{others.map((o) => <a className="chip" href={o.href} key={o.href}>{o.name}</a>)}</p>
      </section>}
    </div>
  );
}

// Khối "Nguồn và cách tính" dùng chung cho 2 trang lăn bánh
export function FeeNote({ rules }: { rules: { label: string; rule: string; url: string; src: string; date: string }[] }) {
  return (
    <details className="tk-note">
      <summary>Chưa gồm chênh giá đại lý · Nguồn và cách tính</summary>
      <p><b>Giá lăn bánh ước tính</b> = giá đề xuất của hãng + thuế phí nhà nước khi đăng ký lần đầu. Giá ở cửa hàng thường cao hơn giá đề xuất, nhất là xe hot.</p>
      <ul>{rules.map((r) => <li key={r.label}>{r.label}: {r.rule} Nguồn: <a href={r.url} rel="noopener" target="_blank">{r.src}</a>, tra {r.date}.</li>)}</ul>
    </details>
  );
}
