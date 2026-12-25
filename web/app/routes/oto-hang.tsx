// /o-to/hang/:hang: bảng giá mọi phiên bản của một hãng ô tô (giá niêm yết, lăn bánh Hà Nội và TP.HCM)
import type { Route } from './+types/oto-hang';
import type { PageData } from '../types/page';
import { oto } from '../lib/legacy';
import { CarCell } from '../components/oto/CarCell';
import { Sources } from '../components/oto/Sources';
import type { Area, Card, PriceRow, Src } from '../components/oto/types';

type Data = PageData & { brand: string; note: string; areas: Area[]; models: (Card & { rows: PriceRow[] })[]; sources: Src[]; brands: { name: string; href: string; count: number }[] };

export const loader = ({ params }: Route.LoaderArgs) => {
  try { return oto.brand(params.hang).data as Data; } catch { throw new Response('Không có', { status: 404 }); }
};

export const BrandLinks = ({ brands, current }: { brands: Data['brands']; current?: string }) => (
  <nav className="oto-brands" aria-label="Bảng giá theo hãng">
    {brands.map((b) => <a key={b.name} href={b.href} aria-current={b.name === current ? 'page' : undefined}>{b.name} <span className="muted">{b.count}</span></a>)}
  </nav>
);

export default function OtoHang({ loaderData: d }: Route.ComponentProps) {
  return (
    <div className="container xe-page oto-page">
      <h1 className="pg-h1">Bảng giá xe {d.brand}</h1>
      <div className="table-wrap"><table className="table oto-brand oto-money">
        <caption className="visually-hidden">Giá niêm yết và lăn bánh các mẫu {d.brand}</caption>
        <thead><tr><th scope="col">Phiên bản</th><th scope="col" className="is-num">Giá niêm yết</th>{d.areas.map((a, i) => <th scope="col" className={`is-num${i ? ' hide-sm' : ''}`} key={a.value}>Lăn bánh {a.label}</th>)}</tr></thead>
        {d.models.map((m) => (
          <tbody key={m.slug}>
            <tr className="oto-brand__model"><th scope="rowgroup" colSpan={2 + d.areas.length}><CarCell car={m} sub={[m.body, m.fuel, m.seats].filter(Boolean).join(' · ')} /></th></tr>
            {m.rows.map((r) => <tr key={r.name}><th scope="row">{r.name}</th><td className="is-num is-strong">{r.price}</td>{d.areas.map((a, i) => <td className={`is-num${i ? ' hide-sm' : ''}`} key={a.value}>{r[a.value] || '–'}</td>)}</tr>)}
          </tbody>
        ))}
      </table></div>
      {d.note && <p className="t-small muted">{d.note}</p>}
      <Sources items={[{ label: 'Giá', list: d.sources }]} />
      <section aria-labelledby="hang-khac">
        <h2 className="t-h3" id="hang-khac">Bảng giá hãng khác</h2>
        <BrandLinks brands={d.brands} current={d.brand} />
      </section>
    </div>
  );
}
