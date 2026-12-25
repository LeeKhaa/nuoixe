// /o-to/:slug: một mẫu ô tô. Đầu trang: ảnh (xoay, đổi màu) cạnh khung giá + thông số chính + nút công cụ;
// dưới là bảng phiên bản (giá niêm yết, lăn bánh), bảng thông số, xe cùng tầm giá, xe cùng hãng, nguồn.
import type { Route } from './+types/oto';
import { oto } from '../lib/legacy';
import { Car360 } from '../components/oto/Car360';
import { CarCell } from '../components/oto/CarCell';
import { SpecTables } from '../components/oto/SpecTables';
import { Sources } from '../components/oto/Sources';
import type { Card, CarDetail } from '../components/oto/types';

export const loader = ({ params }: Route.LoaderArgs) => {
  try { return oto.detail(params.slug).data as CarDetail; } catch { throw new Response('Không có', { status: 404 }); }
};

const CarList = ({ items, id }: { items: Card[]; id: string }) => (
  <ul className="oto-list" aria-labelledby={id}>{items.map((c) => <li key={c.slug}><CarCell car={c} sub={c.price} /></li>)}</ul>
);

// Khung bên phải ảnh: giá, lăn bánh, thông số chính, nút sang công cụ
function Summary({ d }: { d: CarDetail }) {
  return (
    <div className="oto-sum">
      <p className="oto-tags">{d.tags.map((t) => <span key={t}>{t}</span>)}</p>
      <dl className="oto-sum__price">
        <div><dt>{d.price.label}</dt><dd>{d.price.value}</dd></div>
        {d.lb && <div><dt>Lăn bánh Hà Nội từ</dt><dd>{d.lb}</dd></div>}
      </dl>
      {d.specs && <dl className="oto-facts">{d.specs.facts.filter((f) => !['Nhiên liệu', 'Số chỗ'].includes(f.label)).map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>}
      <div className="btn-row">
        {d.links.lanBanh && <a className="btn btn--primary" href={d.links.lanBanh}>Tính lăn bánh</a>}
        <a className="btn btn--secondary" href={d.links.traGop}>Tính trả góp</a>
        <a className="btn btn--secondary" href={d.links.soSanh}>So sánh</a>
      </div>
    </div>
  );
}

export default function Oto({ loaderData: d }: Route.ComponentProps) {
  return (
    <div className="container xe-page oto-page">
      <h1 className="t-h1 oto-h1">{d.name}</h1>

      <div className="oto-hero">
        {d.images && <Car360 data={d.images} name={d.name} />}
        <Summary d={d} />
      </div>

      <div className="grid-12 xe-page__body">
        <div className="xe-page__main">
          <section className="xe-section" aria-labelledby="gia">
            <h2 className="t-h2" id="gia">Giá các phiên bản</h2>
            <div className="table-wrap"><table className="table oto-price oto-money">
              <caption className="visually-hidden">Giá niêm yết và giá lăn bánh {d.name}</caption>
              <thead><tr><th scope="col">Phiên bản</th><th scope="col" className="is-num">Giá niêm yết</th>{d.areas.map((a, i) => <th scope="col" className={`is-num${i ? ' hide-sm' : ''}`} key={a.value}>Lăn bánh {a.label}</th>)}</tr></thead>
              <tbody>{d.rows.map((r) => <tr key={r.name}><th scope="row">{r.name}</th><td className="is-num is-strong">{r.price}</td>{d.areas.map((a, i) => <td className={`is-num${i ? ' hide-sm' : ''}`} key={a.value}>{r[a.value]}</td>)}</tr>)}</tbody>
            </table></div>
            {d.note && <p className="t-small muted">{d.note}</p>}
            {d.links.lanBanh && <p className="tk-links"><a href={d.links.lanBanh}>Xem từng khoản lăn bánh, chọn tỉnh</a>{d.links.chiPhi && <a href={d.links.chiPhi}>Chi phí nuôi xe mỗi tháng</a>}</p>}
          </section>

          {d.pairs.length > 0 && <section className="xe-section" aria-labelledby="so-sanh">
            <h2 className="t-h2" id="so-sanh">So sánh {d.name}</h2>
            <p className="tk-links">{d.pairs.map((p) => <a href={p.href} key={p.href}>{p.label}</a>)}</p>
          </section>}

          <section className="xe-section" aria-labelledby="thong-so">
            <h2 className="t-h2" id="thong-so">Thông số kỹ thuật</h2>
            <SpecTables specs={d.specs} name={d.name} />
          </section>
        </div>

        <aside className="xe-page__side">
          {d.peers.length > 0 && <section aria-labelledby="cung-tam-gia">
            <h2 className="t-h3" id="cung-tam-gia">Cùng tầm giá</h2>
            <CarList items={d.peers} id="cung-tam-gia" />
          </section>}
          {d.sameBrand.length > 0 && <section aria-labelledby="cung-hang">
            <h2 className="t-h3" id="cung-hang">Xe {d.brand} khác</h2>
            <CarList items={d.sameBrand} id="cung-hang" />
            <p><a href={d.brandHref}>Bảng giá {d.sameBrandCount} mẫu {d.brand}</a></p>
          </section>}
          <Sources items={[
            { label: 'Giá', list: d.sources },
            { label: 'Thông số', list: d.specSource ? [d.specSource] : [] },
            { label: 'Ảnh', list: d.images ? [d.images.src] : [] },
          ]} note={d.moreNote} />
        </aside>
      </div>
    </div>
  );
}
