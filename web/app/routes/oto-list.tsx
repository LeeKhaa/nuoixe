// /o-to: bảng giá các mẫu ô tô. Lọc theo hãng (ô chọn) và tầm giá (nút; bấm lại để bỏ), sắp xếp;
// bộ lọc giữ trong địa chỉ (?hang=, ?gia=). Không có JS thì bảng vẫn đủ, sắp theo giá thấp nhất.
import { useEffect, useMemo, useState } from 'react';
import type { Route } from './+types/oto-list';
import type { ViewData } from '../types/page';
import { oto } from '../lib/legacy';
import { SrcFold } from '../components/ui/SrcFold';
import { XeKind } from '../components/ui/XeKind';

type Car = { slug: string; name: string; brand: string; band: string; price: string; priceMin: number; versions: number; dealer: boolean };
type Sort = 'price' | 'price-desc' | 'name';

export const loader = () => oto.list().data as ViewData;

export default function OtoList({ loaderData: d }: Route.ComponentProps) {
  const cars = d.cars as Car[];
  const brands = d.brands as { value: string; count: number }[];
  const bands = d.bands as { value: string; label: string }[];
  const [brand, setBrand] = useState('');
  const [band, setBand] = useState('');
  const [sort, setSort] = useState<Sort>('price');

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (brands.some((b) => b.value === p.get('hang'))) setBrand(p.get('hang')!);
    if (bands.some((b) => b.value === p.get('gia'))) setBand(p.get('gia')!);
  }, [brands, bands]);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    brand ? q.set('hang', brand) : q.delete('hang');
    band ? q.set('gia', band) : q.delete('gia');
    history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`);
  }, [brand, band]);

  const match = (c: Car, b: string, g: string) => (!b || c.brand === b) && (!g || c.band === g);
  const rows = useMemo(() => [...cars].sort(sort === 'name' ? (a, b) => a.name.localeCompare(b.name, 'vi')
    : sort === 'price-desc' ? (a, b) => b.priceMin - a.priceMin : (a, b) => a.priceMin - b.priceMin), [cars, sort]);
  const shown = rows.filter((c) => match(c, brand, band)).length;
  const count = (b: string, g: string) => cars.filter((c) => match(c, b, g)).length;

  return (
    <div className="container xe-page xe-page--list xe-page--oto">
      <div className="xe-page__head">
        <h1 className="pg-h1">Danh sách xe</h1>
        <XeKind current="o-to" />
        <p className="muted">Giá niêm yết từng phiên bản, chưa gồm thuế phí đăng ký. <a href="/gia-lan-banh-o-to">Tính giá lăn bánh ô tô</a></p>
      </div>

      <div className="xe-list__tools js-only" id="xe-tools">
        <div className="chips" role="group" aria-label="Lọc theo tầm giá">
          <button className="chip" type="button" aria-pressed={!band} onClick={() => setBand('')}>Mọi tầm giá · {count(brand, '')}</button>
          {bands.map((g) => <button className="chip" type="button" aria-pressed={band === g.value} key={g.value} onClick={() => setBand(band === g.value ? '' : g.value)}>{g.label} · <span>{count(brand, g.value)}</span></button>)}
        </div>
        <div className="xe-list__sort">
          <label htmlFor="hang" className="t-small muted">Hãng</label>
          <select className="select" id="hang" value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="">Tất cả {brands.length} hãng</option>
            {brands.map((b) => <option value={b.value} key={b.value}>{b.value} ({count(b.value, band)})</option>)}
          </select>
          <label htmlFor="sx" className="t-small muted">Sắp xếp</label>
          <select className="select" id="sx" value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="price">Giá thấp nhất</option><option value="price-desc">Giá cao nhất</option><option value="name">Tên A–Z</option></select>
        </div>
      </div>

      <div className="table-wrap">
        <table className="table">
          <caption><SrcFold>{d.count} mẫu xe, giá từ bản thấp nhất đến cao nhất theo trang chính hãng ({d.officialBrands}); hãng chặn máy chủ tải tự động lấy giá ở trang đại lý ủy quyền ({d.dealerBrands}), các đại lý chênh nhau thì lấy giá thấp nhất. Chưa gồm lệ phí trước bạ, biển số, bảo hiểm. Tra ngày {d.dataDate}.</SrcFold></caption>
          <thead><tr><th scope="col">Mẫu xe</th><th scope="col">Hãng</th><th scope="col" className="is-num">Giá</th><th scope="col" className="is-num">Phiên bản</th><th scope="col">Nguồn giá</th></tr></thead>
          <tbody>
            {rows.map((c) => <tr key={c.slug} hidden={!match(c, brand, band)}>
              <th scope="row"><a href={`/o-to/${c.slug}`}>{c.name}</a></th>
              <td>{c.brand}</td>
              <td className="is-num">{c.price}</td>
              <td className="is-num">{c.versions || '–'}</td>
              <td>{c.dealer ? 'Đại lý' : 'Chính hãng'}</td>
            </tr>)}
          </tbody>
        </table>
        <p className="t-small muted xe-list__empty" hidden={shown > 0}>Không có xe nào khớp bộ lọc.</p>
      </div>
    </div>
  );
}
