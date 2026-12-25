// /o-to: mọi mẫu ô tô. Tìm theo tên, lọc theo hãng, tầm giá, kiểu dáng, nhiên liệu, số chỗ; lựa chọn giữ trong địa chỉ.
// Bảng dựng sẵn đủ mọi xe (Google, máy tắt JS đều đọc được); có JS thì hiện từng PAGE dòng cho trang gọn.
import { useEffect, useMemo, useState } from 'react';
import type { Route } from './+types/oto-list';
import type { PageData } from '../types/page';
import { oto } from '../lib/legacy';
import { XeKind } from '../components/ui/XeKind';
import { CarCell } from '../components/oto/CarCell';
import type { Card } from '../components/oto/types';
import { BrandLinks } from './oto-hang';

type Car = Card & { min: number; band: string; kieu: string; fuels: string[]; maxSeats: number };
type Opt = { value: string; label: string };
type Data = PageData & { cars: Car[]; brands: { name: string; href: string; count: number }[]; bands: Opt[]; bodies: Opt[]; fuels: Opt[]; dataDate: string };

export const loader = () => oto.list().data as Data;

const PAGE = 40;
const EMPTY = { q: '', hang: '', gia: '', kieu: '', nl: '', cho: '', sx: 'gia' };
type Filter = typeof EMPTY;
const SEATS: Opt[] = [{ value: '4', label: '2–4 chỗ' }, { value: '5', label: '5 chỗ' }, { value: '7', label: '6–8 chỗ' }];
const SORT: Opt[] = [{ value: 'gia', label: 'Giá thấp trước' }, { value: 'gia-cao', label: 'Giá cao trước' }, { value: 'ten', label: 'Tên A–Z' }];
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const seatOk = (n: number, v: string) => (v === '4' ? n > 0 && n < 5 : v === '5' ? n === 5 : n >= 6 && n <= 9);
const match = (c: Car, f: Filter) => (!f.q || fold(c.name).includes(fold(f.q.trim()))) && (!f.hang || c.brand === f.hang) && (!f.gia || c.band === f.gia)
  && (!f.kieu || c.kieu === f.kieu) && (!f.nl || c.fuels.includes(f.nl)) && (!f.cho || seatOk(c.maxSeats, f.cho));

export default function OtoList({ loaderData: d }: Route.ComponentProps) {
  const [f, setF] = useState<Filter>(EMPTY);
  const [size, setSize] = useState(PAGE);
  const set = (n: Partial<Filter>) => { setF({ ...f, ...n }); setSize(PAGE); };

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.size) setF(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, p.get(k) ?? EMPTY[k as keyof Filter]])) as Filter);
  }, []);
  useEffect(() => {
    const q = new URLSearchParams(Object.entries(f).filter(([k, v]) => v && v !== EMPTY[k as keyof Filter]));
    history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`);
  }, [f]);

  const rows = useMemo(() => {
    const out = d.cars.filter((c) => match(c, f));
    if (f.sx === 'gia-cao') out.sort((a, b) => b.min - a.min);
    if (f.sx === 'ten') out.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    return out;
  }, [d.cars, f]);

  const pick = (id: keyof Filter, label: string, all: string, opts: Opt[]) => (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      <select className="select" id={id} value={f[id]} onChange={(e) => set({ [id]: e.target.value })}>
        {all && <option value="">{all}</option>}
        {opts.map((o) => <option value={o.value} key={o.value}>{o.label}</option>)}
      </select>
    </div>
  );

  return (
    <div className="container xe-page oto-page">
      <div className="xe-page__head">
        <h1 className="pg-h1">Danh sách xe</h1>
        <XeKind current="o-to" />
      </div>

      <form className="oto-filter js-only" role="search" aria-label="Lọc ô tô" onSubmit={(e) => e.preventDefault()}>
        <div className="field oto-filter__q">
          <label className="field__label" htmlFor="q">Tìm xe</label>
          <div className="field__control"><input className="field__input" id="q" type="search" autoComplete="off" placeholder="Tên xe, vd. CX-5" value={f.q} onChange={(e) => set({ q: e.target.value })} /></div>
        </div>
        {pick('hang', 'Hãng', 'Mọi hãng', d.brands.map((b) => ({ value: b.name, label: b.name })))}
        {pick('gia', 'Tầm giá', 'Mọi giá', d.bands)}
        {pick('kieu', 'Kiểu dáng', 'Mọi kiểu', d.bodies)}
        {pick('nl', 'Nhiên liệu', 'Mọi loại', d.fuels)}
        {pick('cho', 'Số chỗ', 'Mọi số chỗ', SEATS)}
        {pick('sx', 'Sắp xếp', '', SORT)}
      </form>
      <p className="oto-count js-only" role="status"><b>{rows.length}</b> mẫu xe{rows.length < d.cars.length && <button className="btn btn--ghost btn--sm" type="button" onClick={() => set(EMPTY)}>Bỏ lọc</button>}</p>

      {rows.length > 0 ? <div className="table-wrap"><table className="table oto-table oto-money">
        <caption className="visually-hidden">Giá niêm yết các mẫu ô tô, tra ngày {d.dataDate}</caption>
        <thead><tr><th scope="col">Mẫu xe</th><th scope="col" className="hide-sm">Kiểu dáng</th><th scope="col" className="hide-sm">Nhiên liệu</th><th scope="col" className="hide-sm">Số chỗ</th><th scope="col" className="is-num">Giá niêm yết</th><th scope="col" className="is-num hide-sm">Lăn bánh Hà Nội từ</th></tr></thead>
        <tbody>
          {rows.map((c, i) => <tr key={c.slug} className={i >= size ? 'is-more' : undefined}>
            <th scope="row"><CarCell car={c} sub={<><span className="oto-cell__n">{c.versions > 1 && `${c.versions} phiên bản`}</span><span className="oto-cell__body">{c.body}</span></>} /></th>
            <td className="hide-sm">{c.body}</td>
            <td className="hide-sm">{c.fuel}</td>
            <td className="hide-sm">{c.seats?.replace(' chỗ', '') || '–'}</td>
            <td className="is-num is-strong">{c.price}</td>
            <td className="is-num hide-sm">{c.lb || '–'}</td>
          </tr>)}
        </tbody>
      </table></div> : <p className="muted xe-list__empty">Không có xe nào khớp bộ lọc.</p>}
      {rows.length > size && <button className="btn btn--secondary oto-more js-only" type="button" onClick={() => setSize(size + PAGE)}>Xem thêm {Math.min(PAGE, rows.length - size)} xe</button>}

      <section aria-labelledby="theo-hang">
        <h2 className="t-h3" id="theo-hang">Bảng giá theo hãng</h2>
        <BrandLinks brands={d.brands} />
      </section>
    </div>
  );
}
