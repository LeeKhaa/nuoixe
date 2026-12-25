// /xe: bảng giá, ăn xăng các mẫu xe. Lọc theo loại xe và hãng (1 hàng nút; bấm lại nút đang chọn để bỏ lọc đó),
// sắp xếp; bộ lọc giữ trong địa chỉ (?loai=, ?hang=). Không có JS thì bảng vẫn đủ, sắp theo ăn xăng.
import { useEffect, useMemo, useState } from 'react';
import type { Route } from './+types/xe-list';
import type { ViewData } from '../types/page';
import { xe } from '../lib/legacy';
import { WarnIcon } from '../components/ui/Warn';
import { SrcFold } from '../components/ui/SrcFold';
import { XeKind } from '../components/ui/XeKind';

type Car = { slug: string; name: string; brand: string; type: string; typeLabel: string; stopped: boolean; price: string; priceMin: number; l100: string; l100Raw: number; tank: string; versions: number };
type Sort = 'l100' | 'price' | 'name';

export const loader = () => xe.list().data as ViewData;

export default function XeList({ loaderData: d }: Route.ComponentProps) {
  const cars = d.cars as Car[];
  const types = d.types as { value: string; label: string }[];
  const brands = d.brands as { value: string }[];
  const [type, setType] = useState('');
  const [brand, setBrand] = useState('');
  const [sort, setSort] = useState<Sort>('l100');

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (types.some((t) => t.value === p.get('loai'))) setType(p.get('loai')!);
    if (brands.some((b) => b.value === p.get('hang'))) setBrand(p.get('hang')!);
  }, [types, brands]);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    type ? q.set('loai', type) : q.delete('loai');
    brand ? q.set('hang', brand) : q.delete('hang');
    history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`);
  }, [type, brand]);

  const match = (c: Car, t: string, b: string) => (!t || c.type === t) && (!b || c.brand === b);
  const rows = useMemo(() => [...cars].sort(sort === 'name' ? (a, b) => a.name.localeCompare(b.name, 'vi')
    : sort === 'price' ? (a, b) => a.priceMin - b.priceMin : (a, b) => a.l100Raw - b.l100Raw), [cars, sort]);
  const shown = rows.filter((c) => match(c, type, brand)).length;
  const count = (t: string, b: string) => cars.filter((c) => match(c, t, b)).length;

  return (
    <div className="container xe-page xe-page--list">
      <div className="xe-page__head">
        <h1 className="pg-h1">Danh sách xe</h1>
        <XeKind current="xe-may" />
      </div>

      <div className="xe-list__tools js-only" id="xe-tools">
        <div className="chips" role="group" aria-label="Lọc theo loại xe và hãng">
          <button className="chip" type="button" aria-pressed={!type && !brand} onClick={() => { setType(''); setBrand(''); }}>Tất cả · {d.count}</button>
          {types.map((t) => <button className="chip" type="button" aria-pressed={type === t.value} key={t.value} onClick={() => setType(type === t.value ? '' : t.value)}>{t.label} · <span>{count(t.value, brand)}</span></button>)}
          <span className="chips__sep" aria-hidden="true" />
          {brands.map((b) => <button className="chip" type="button" aria-pressed={brand === b.value} key={b.value} onClick={() => setBrand(brand === b.value ? '' : b.value)}>{b.value} · <span>{count(type, b.value)}</span></button>)}
        </div>
        <div className="xe-list__sort"><label htmlFor="sx" className="t-small muted">Sắp xếp</label>
          <select className="select" id="sx" value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="l100">Ăn xăng ít nhất</option><option value="price">Giá thấp nhất</option><option value="name">Tên A–Z</option></select>
        </div>
      </div>

      <div className="table-wrap">
        <table className="table">
          <caption><SrcFold>Giá niêm yết trên trang chủ hãng ({d.officialHosts}), từ thấp nhất đến cao nhất theo phiên bản, tr = triệu đồng; chưa gồm lệ phí trước bạ, biển số và chênh lệch của đại lý. Cập nhật ngày {d.dataDate}.{d.otherHosts && ` Xe không còn trên trang hãng lấy giá từ: ${d.otherHosts}.`}</SrcFold></caption>
          <thead><tr><th scope="col">Mẫu xe</th><th scope="col">Loại</th><th scope="col" className="is-num">Giá niêm yết hãng (tr)</th><th scope="col" className="is-num">Ăn xăng (L/100 km)</th><th scope="col" className="is-num">Bình xăng (lít)</th><th scope="col"><span className="visually-hidden">Thao tác</span></th></tr></thead>
          <tbody id="xe-rows">
            {rows.map((c) => <tr key={c.slug} hidden={!match(c, type, brand)}>
              <th scope="row"><a href={`/xe/${c.slug}`}>{c.name}</a>{c.stopped && <> <span className="badge badge--neutral">Ngừng bán</span></>}</th>
              <td>{c.typeLabel}</td>
              <td className="is-num">{c.price}{!!c.versions && <span className="xe-list__sub">{c.versions} phiên bản</span>}</td>
              <td className="is-num">{c.l100}</td><td className="is-num">{c.tank}</td>
              <td className="xe-list__act"><a className="btn btn--secondary btn--sm" href={`/chi-phi-nuoi-xe?xe=${c.slug}`} aria-label={`Tính chi phí nuôi ${c.name}`}>Tính chi phí</a></td>
            </tr>)}
          </tbody>
        </table>
        <p className="t-small muted xe-list__empty" id="xe-empty" hidden={shown > 0}>Không có xe nào khớp bộ lọc.</p>
      </div>

      {d.hasUdc && <div className="alert alert--warning xe-page__note"><WarnIcon /><p><span className="alert__title">* Đo theo cách mới (UDC) của Honda</span> nên con số cao hơn các xe đo cách cũ. Đừng so trực tiếp; xem ghi chú ở trang xe.</p></div>}
    </div>
  );
}
