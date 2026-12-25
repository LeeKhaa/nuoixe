// /o-to/:slug: giá từng phiên bản của 1 mẫu ô tô, nguồn giá, mẫu cùng hãng, mẫu khác hãng cùng tầm giá. Trang chỉ đọc.
import type { Route } from './+types/oto';
import type { ViewData } from '../types/page';
import { oto } from '../lib/legacy';
import { Car360, type CarImages } from '../components/ui/Car360';

type LV = { label: string; value: string; note: string };
type Card = { name: string; href: string; price: string; versions: number; brand?: string };
type Cell = { text: string; kind: 'yes' | 'no' | 'none' | 'text' };
type Specs = {
  title: string; type: string | null; origin: string | null; url: string; date: string; sourceName: string;
  versions: string[]; facts: { label: string; value: string }[];
  groups: { name: string; open: boolean; rows: { label: string; cells: Cell[] }[] }[];
};
type Src = { name: string; url: string; host: string; date: string; kind: string; how: string };

export const loader = ({ params }: Route.LoaderArgs) => {
  try { return oto.detail(params.slug).data as ViewData; } catch { throw new Response('Không có', { status: 404 }); }
};

const CardList = ({ items, id }: { items: Card[]; id: string }) => (
  <ul className="peer-list" aria-labelledby={id}>
    {items.map((p) => <li className="peer" key={p.href}><span className="peer__name"><a href={p.href}>{p.name}</a><span className="t-small muted">{p.price}{p.versions > 1 ? ` · ${p.versions} phiên bản` : ''}</span></span></li>)}
  </ul>
);

// Bảng thông số: mỗi nhóm một khối gập (2 nhóm đầu mở sẵn), cột = phiên bản
function SpecSection({ specs: s, name }: { specs: Specs | null; name: string }) {
  if (!s) return (
    <section className="xe-section" aria-labelledby="thong-so">
      <h2 className="t-h2" id="thong-so">Thông số kỹ thuật</h2>
      <p className="muted">Chưa có thông số kỹ thuật của {name} từ nguồn đã tra. Mục này sẽ tự thêm khi nguồn đăng.</p>
    </section>
  );
  const many = s.versions.length > 1;
  return (
    <section className="xe-section" aria-labelledby="thong-so">
      <h2 className="t-h2" id="thong-so">Thông số kỹ thuật</h2>
      <p className="muted">
        Theo <a href={s.url} rel="noopener" target="_blank">{s.sourceName}</a> ({s.title}{s.type ? `, ${s.type}` : ''}{s.origin ? `, ${s.origin.toLowerCase()}` : ''}), tra ngày {s.date}.
        {' '}Tên phiên bản theo trang nguồn, có thể khác bảng giá ở trên.
      </p>
      {s.facts.length > 0 && <dl className="spec-facts">
        {s.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
      </dl>}
      {s.groups.map((g) => (
        <details className="spec-group" key={g.name} open={g.open}>
          <summary>{g.name} <span className="t-small muted">{g.rows.length} mục</span></summary>
          <div className="table-wrap"><table className={`table spec-table${many ? ' spec-table--multi' : ''}`}>
            <caption className="visually-hidden">{g.name} của {name}</caption>
            {many && <thead><tr><th scope="col">Thông số</th>{s.versions.map((v, i) => <th scope="col" key={i}>{v}</th>)}</tr></thead>}
            <tbody>{g.rows.map((r) => (
              <tr key={r.label}><th scope="row">{r.label}</th>{r.cells.map((c, i) => <td key={i} className={`spec-cell spec-cell--${c.kind}`}>{c.text}</td>)}</tr>
            ))}</tbody>
          </table></div>
        </details>
      ))}
    </section>
  );
}

export default function Oto({ loaderData: d }: Route.ComponentProps) {
  const sources = d.sources as Src[];
  return (
    <div className="container xe-page">
      <div className="xe-page__head">
        <div className="xe-page__title">
          <div>
            <h1 className="t-h1">{d.name}</h1>
            <p className="muted xe-page__sub">{d.subtitle}</p>
          </div>
        </div>
      </div>

      {d.images && <Car360 data={d.images as CarImages} name={d.name} />}

      <div className="stats">
        {(d.stats as LV[]).map((s) => <div className="stat" key={s.label}><span className="stat__label">{s.label}</span><span className="stat__value">{s.value}</span><span className="stat__note">{s.note}</span></div>)}
      </div>

      <div className="grid-12 xe-page__body">
        <div className="xe-page__main">
          <section className="xe-section" aria-labelledby="gia">
            <h2 className="t-h2" id="gia">Phiên bản và giá</h2>
            <div className="table-wrap"><table className="table">
              <caption>{d.priceFrom}, tra ngày {d.dataDate}. Chưa gồm lệ phí trước bạ, biển số, bảo hiểm; giá ở đại lý có thể khác.</caption>
              <thead><tr><th scope="col">Phiên bản</th><th scope="col" className="is-num">{d.label}</th>{d.multiSource && <th scope="col" className="hide-sm">Nguồn</th>}</tr></thead>
              <tbody>{(d.versions as { name: string; price: string; from: string }[]).map((v) => <tr key={v.name}><th scope="row">{v.name}</th><td className="is-num is-strong">{v.price}</td>{d.multiSource && <td className="hide-sm">{v.from}</td>}</tr>)}</tbody>
            </table></div>
            {d.note && <p className="t-small muted">{d.note}</p>}
          </section>

          <SpecSection specs={d.specs as Specs | null} name={d.name} />

          {d.lanBanh.rows && <section className="xe-section" aria-labelledby="lan-banh">
            <h2 className="t-h2" id="lan-banh">Giá lăn bánh ước tính</h2>
            <p className="muted">Giá niêm yết + trước bạ (Hà Nội 12%, TP.HCM và tỉnh khác 10%) + biển số + phí đường bộ 12 tháng + bảo hiểm bắt buộc + đăng kiểm xe mới. {d.lanBanh.note}</p>
            <div className="table-wrap"><table className="table">
              <caption className="visually-hidden">Giá lăn bánh {d.name} theo nơi đăng ký</caption>
              <thead><tr><th scope="col">Phiên bản</th>{(d.lanBanh.areas as { value: string; label: string }[]).map((a) => <th scope="col" className="is-num" key={a.value}>{a.label}</th>)}</tr></thead>
              <tbody>{(d.lanBanh.rows as Record<string, string>[]).map((r) => <tr key={r.name}><th scope="row">{r.name}</th>{(d.lanBanh.areas as { value: string }[]).map((a) => <td className="is-num" key={a.value}>{r[a.value]}</td>)}</tr>)}</tbody>
            </table></div>
            <p><a href={d.lanBanh.href}>Tính chi tiết từng khoản, đổi mức trước bạ của tỉnh</a></p>
          </section>}
          {d.lanBanh.skip && <p className="t-small muted">Chưa tính giá lăn bánh cho mẫu này ({d.lanBanh.skip}): biển số, bảo hiểm, phí đường bộ khác xe con.</p>}

          {d.peers.length > 0 && <section className="xe-section" aria-labelledby="cung-tam-gia">
            <h2 className="t-h2" id="cung-tam-gia">Mẫu xe hãng khác cùng tầm giá</h2>
            <p className="muted">Giá bản thấp nhất chênh không quá 15% so với {d.name}. <a href={d.compareHref}>So sánh giá và thông số 2 xe</a></p>
            <div className="table-wrap"><table className="table">
              <caption className="visually-hidden">Mẫu xe hãng khác cùng tầm giá với {d.name}</caption>
              <thead><tr><th scope="col">Mẫu xe</th><th scope="col" className="hide-sm">Hãng</th><th scope="col" className="is-num">Giá</th></tr></thead>
              <tbody>{(d.peers as Card[]).map((p) => <tr key={p.href}><th scope="row"><a href={p.href}>{p.name}</a></th><td className="hide-sm">{p.brand}</td><td className="is-num">{p.price}</td></tr>)}</tbody>
            </table></div>
          </section>}
        </div>

        <aside className="xe-page__side">
          <section className="xe-card" aria-labelledby="nguon-gia">
            <h2 className="t-h3" id="nguon-gia">Nguồn giá</h2>
            <ul className="xe-src">
              {sources.map((s) => <li key={s.url}><a href={s.url} rel="noopener" target="_blank">{s.name}</a><span className="t-small muted">{s.kind}, tra ngày {s.date}{s.how ? `. ${s.how}` : ''}</span></li>)}
            </ul>
          </section>

          {d.sameBrand.length > 0 && <section aria-labelledby="cung-hang">
            <h2 className="t-h3" id="cung-hang">Mẫu khác của {d.brand}</h2>
            <CardList items={d.sameBrand as Card[]} id="cung-hang" />
            <p className="t-small"><a href={d.listHref}>Xem bảng giá {d.brand}</a></p>
          </section>}
        </aside>
      </div>
    </div>
  );
}
