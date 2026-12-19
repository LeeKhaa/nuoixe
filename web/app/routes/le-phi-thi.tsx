// le-phi-thi. Loader = controller cũ, component = view.
import type { Route } from './+types/le-phi-thi';
import type { ViewData } from '../types/page';
import { gplx } from '../lib/legacy';

type Fee = { name: string; money: string; dropped?: boolean };

export const loader = () => gplx.lePhi().data as ViewData;

export default function LePhiThi({ loaderData: d }: Route.ComponentProps) {
  return <>
    <div className="container tool-page">
      <h1 className="pg-h1">Lệ phí thi bằng lái xe máy, ô tô {d.site.year}</h1>

      <div className="lp-sum">
        <div className="lp-sum__item"><small>Xe máy A1, A · thi đạt 1 lần</small><b>{d.motoTotal}</b><span>Lý thuyết + thực hành + cấp bằng</span></div>
        <div className="lp-sum__item"><small>Ô tô hạng B · thi đạt 1 lần</small><b>{d.otoTotal}</b><span>Lý thuyết + sa hình + đường trường + cấp bằng</span></div>
      </div>
      <p className="pg-src lp-note">Gồm phí sát hạch nộp khi thi và lệ phí cấp bằng khi đạt. Mức thu áp dụng thống nhất cả nước từ {d.fs.effectiveDate}.</p>

      <div className="gx-layout">
        <div className="lp-tables">
          <section className="tk-card" aria-labelledby="lp-moto">
            <div className="tk-card__h"><h2 id="lp-moto">{d.moto.label}</h2></div>
            <div className="table-wrap"><table className="table">
              <thead><tr><th scope="col">Khoản</th><th scope="col" className="is-num">Mức thu</th></tr></thead>
              <tbody>{d.moto.items.map((it: Fee) => <tr key={it.name}><th scope="row">{it.name}</th><td className="is-num">{it.money}/lần</td></tr>)}
              <tr><th scope="row">{d.license.name}</th><td className="is-num">{d.license.money}/lần</td></tr>
              <tr className="lp-total"><th scope="row">Thi đạt ngay lần đầu</th><td className="is-num">{d.motoTotal}</td></tr></tbody>
            </table></div>
          </section>
          <section className="tk-card" aria-labelledby="lp-oto">
            <div className="tk-card__h"><h2 id="lp-oto">{d.oto.label}</h2></div>
            <div className="table-wrap"><table className="table">
              <thead><tr><th scope="col">Khoản</th><th scope="col" className="is-num">Mức thu</th></tr></thead>
              <tbody>{d.oto.items.map((it: Fee) => <tr key={it.name} className={it.dropped ? 'lp-off' : undefined}><th scope="row">{it.name}{it.dropped && <small>Hạng B không còn thi phần này từ {d.tt108.date}</small>}</th><td className="is-num">{it.money}/lần</td></tr>)}
              <tr><th scope="row">{d.license.name}</th><td className="is-num">{d.license.money}/lần</td></tr>
              <tr className="lp-total"><th scope="row">Hạng B thi đạt ngay lần đầu</th><td className="is-num">{d.otoTotal}</td></tr></tbody>
            </table></div>
          </section>
          <ul className="tk-facts">
            <li>Phí sát hạch tính theo lần thi (đồng/lần).</li>
            <li>{d.noRefund}</li>
            <li>Chưa gồm học phí ở cơ sở đào tạo lái xe và tiền khám sức khỏe.</li>
          </ul>
        </div>
        <aside className="gx-aside" aria-labelledby="gx-aside-h">
          <div className="gx-start">
            <h2 id="gx-aside-h">Ôn thi cho chắc</h2>
            <p className="gx-small">Thi trượt là mất thêm phí. Thi thử đến khi đạt đều rồi hãy đi thi.</p>
            <ul className="pg-list">{d.kinds.map((k: { href: string; label: string }) => <li key={k.href}><a href={k.href}>{k.label}</a></li>)}</ul>
          </div>
        </aside>
      </div>

      <details className="tk-note gx-src">
        <summary>Nguồn</summary>
        <ul>
          <li><a href={d.fs.url} rel="noopener" target="_blank">{d.fs.name}</a> của {d.fs.by}, ký {d.fs.signedDate}, hiệu lực {d.fs.effectiveDate}, thay {d.fs.replaces}: biểu mức thu phí sát hạch lái xe và lệ phí cấp giấy phép lái xe.</li>
          <li><a href={d.tt108.url} rel="noopener" target="_blank">{d.tt108.name}</a>: bỏ phần thi mô phỏng tình huống giao thông từ {d.tt108.date}.</li>
          <li>Cập nhật {d.updated}.</li>
        </ul>
      </details>
    </div>
  </>;
}
