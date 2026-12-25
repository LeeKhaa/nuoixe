// /so-sanh-o-to: đặt 2 mẫu ô tô cạnh nhau: giá, lăn bánh, thông số chính, bảng thông số theo phiên bản chọn.
// Cặp mặc định dựng sẵn; đổi xe thì tải dữ liệu trang /o-to/<mã> (tệp .data dựng sẵn lúc build) bằng useFetcher.
// Lựa chọn ghi trong địa chỉ (?a=&b=&va=&vb=) để chép link.
import { useEffect, useState } from 'react';
import { useFetcher } from 'react-router';
import type { Route } from './+types/so-sanh-oto';
import type { ViewData } from '../types/page';
import { oto } from '../lib/legacy';
import { XeKind } from '../components/ui/XeKind';
import type { CarImages } from '../components/ui/Car360';

type Cell = { text: string; kind: string };
type Specs = { url: string; date: string; sourceName: string; versions: string[]; facts: { label: string; value: string }[]; groups: { name: string; rows: { label: string; cells: Cell[] }[] }[] } | null;
type Car = ViewData & { name: string; slug: string; priceRange: string; versions: { name: string; price: string }[]; specs: Specs; images: CarImages | null; lanBanh: { rows?: Record<string, string>[]; skip?: string } };
type Group = { brand: string; cars: { slug: string; label: string }[] };

export const loader = () => oto.soSanh().data as ViewData;

// Dữ liệu 1 bên: cặp dựng sẵn có ngay, xe khác tải qua fetcher
function useCar(slug: string, initial: Car) {
  const f = useFetcher<Car>();
  useEffect(() => { if (slug !== initial.slug && f.data?.slug !== slug) f.load(`/o-to/${slug}`); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps
  const car = slug === initial.slug ? initial : f.data?.slug === slug ? f.data : null;
  return { car, loading: !car };
}

const Pick = ({ id, label, groups, value, onChange }: { id: string; label: string; groups: Group[]; value: string; onChange: (v: string) => void }) => (
  <div className="field">
    <label className="field__label" htmlFor={id}>{label}</label>
    <select className="select" id={id} name={id} value={value} onChange={(e) => onChange(e.target.value)}>{groups.map((g) => <optgroup label={g.brand} key={g.brand}>{g.cars.map((c) => <option value={c.slug} key={c.slug}>{c.label}</option>)}</optgroup>)}</select>
  </div>
);

// Dòng thông số: gộp nhãn của 2 xe theo thứ tự xuất hiện
function specRows(A: Car, B: Car, va: number, vb: number) {
  const out: { group: string; rows: { label: string; a: Cell | null; b: Cell | null }[] }[] = [];
  const add = (car: Car, side: 'a' | 'b', vi: number) => {
    for (const g of car.specs?.groups || []) {
      let G = out.find((x) => x.group === g.name);
      if (!G) out.push(G = { group: g.name, rows: [] });
      for (const r of g.rows) {
        let R = G.rows.find((x) => x.label === r.label);
        if (!R) G.rows.push(R = { label: r.label, a: null, b: null });
        R[side] = r.cells[vi] ?? null;
      }
    }
  };
  add(A, 'a', va); add(B, 'b', vb);
  return out;
}
const factRows = (A: Car, B: Car) => {
  const labels = [...new Set([...(A.specs?.facts || []), ...(B.specs?.facts || [])].map((f) => f.label))];
  return labels.map((l) => ({ label: l, a: A.specs?.facts.find((f) => f.label === l)?.value || '–', b: B.specs?.facts.find((f) => f.label === l)?.value || '–' }));
};
const cellText = (c: Cell | null) => (c ? c.text : '–');
const cellCls = (c: Cell | null) => `spec-cell spec-cell--${c ? c.kind : 'none'}`;

export default function SoSanhOto({ loaderData: d }: Route.ComponentProps) {
  const groups = d.groups as Group[];
  const [f, setF] = useState({ a: d.def.a as string, b: d.def.b as string, va: 0, vb: 0 });
  const [active, setActive] = useState(false);
  const [msg, setMsg] = useState('');
  const set = (n: Partial<typeof f>) => { setActive(true); setF({ ...f, ...n }); };
  const all = new Set(groups.flatMap((g) => g.cars.map((c) => c.slug)));

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (![...p.keys()].length) return;
    setF({ a: all.has(p.get('a')!) ? p.get('a')! : f.a, b: all.has(p.get('b')!) ? p.get('b')! : f.b, va: Number(p.get('va')) || 0, vb: Number(p.get('vb')) || 0 });
    setActive(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (active) history.replaceState(null, '', `?${new URLSearchParams({ a: f.a, b: f.b, va: String(f.va), vb: String(f.vb) })}`);
  }, [f, active]);

  const ra = useCar(f.a, d.a as Car), rb = useCar(f.b, d.b as Car);
  const A = ra.car, B = rb.car;
  const ready = A && B;
  const va = A?.specs && f.va < A.specs.versions.length ? f.va : 0;
  const vb = B?.specs && f.vb < B.specs.versions.length ? f.vb : 0;

  const copy = async () => {
    try { await navigator.clipboard.writeText(location.href); setMsg('Đã chép link. Ai mở link sẽ thấy đúng 2 xe này.'); }
    catch { setMsg(`Chép link này: ${location.href}`); }
  };
  const lb = (c: Car, k: string) => (c.lanBanh.rows ? c.lanBanh.rows[0][k] : `Chưa tính (${c.lanBanh.skip})`);
  const verSelect = (c: Car, side: 'va' | 'vb', v: number) => c.specs && c.specs.versions.length > 1
    ? <select className="select" aria-label={`Phiên bản ${c.name} để so thông số`} value={v} onChange={(e) => set({ [side]: Number(e.target.value) })}>
        {c.specs.versions.map((x, i) => <option key={i} value={i}>{x}</option>)}
      </select>
    : c.specs ? <span className="t-small muted">{c.specs.versions[0]}</span> : null;

  return (
    <div className="container tool-page">
      <XeKind current="o-to" page="so-sanh" />
      <h1 className="pg-h1">So sánh 2 ô tô</h1>

      <form className="ss-form ss-form--oto" noValidate onSubmit={(e) => e.preventDefault()}>
        <Pick id="a" label="Xe thứ nhất" groups={groups} value={f.a} onChange={(a) => set({ a, va: 0 })} />
        <button className="btn btn--secondary ss-form__swap" type="button" aria-label="Đổi chỗ 2 xe" title="Đổi chỗ 2 xe" onClick={() => set({ a: f.b, b: f.a, va: f.vb, vb: f.va })}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 7h13l-4-4M17 17H4l4 4" /></svg>
        </button>
        <Pick id="b" label="Xe thứ hai" groups={groups} value={f.b} onChange={(b) => set({ b, vb: 0 })} />
      </form>

      <section className="result ss-result" aria-labelledby="kq" aria-busy={!ready}>
        <h2 className="visually-hidden" id="kq">Kết quả so sánh</h2>
        {!ready && <p className="muted" role="status">Đang tải dữ liệu xe…</p>}
        {ready && <>
          <div className="table-wrap"><table className="table ss-table ss-table--oto">
            <caption className="visually-hidden">So sánh giá, lăn bánh và thông số {A.name} và {B.name}</caption>
            <thead><tr><th scope="col">Khoản</th>{[A, B].map((c) => (
              <th scope="col" key={c.slug} className="ss-car">
                {c.images && <img src={c.images.colors[0].img} width={c.images.colors[0].w} height={c.images.colors[0].h} alt={c.name} loading="lazy" />}
                <a href={`/o-to/${c.slug}`}>{c.name}</a>
              </th>))}</tr></thead>
            <tbody>
              <tr className="ss-group"><th scope="colgroup" colSpan={3}>Giá</th></tr>
              <tr className="is-strong"><th scope="row">Khoảng giá niêm yết</th><td>{A.priceRange}</td><td>{B.priceRange}</td></tr>
              <tr><th scope="row">Số phiên bản</th><td>{A.versions.length}</td><td>{B.versions.length}</td></tr>
              <tr><th scope="row">Bản rẻ nhất</th><td>{A.versions[0].name}: {A.versions[0].price}</td><td>{B.versions[0].name}: {B.versions[0].price}</td></tr>
              <tr><th scope="row">Lăn bánh Hà Nội<span className="ss-hint">bản rẻ nhất</span></th><td>{lb(A, 'ha-noi')}</td><td>{lb(B, 'ha-noi')}</td></tr>
              <tr><th scope="row">Lăn bánh TP.HCM<span className="ss-hint">bản rẻ nhất</span></th><td>{lb(A, 'tp-hcm')}</td><td>{lb(B, 'tp-hcm')}</td></tr>
              <tr className="ss-group"><th scope="colgroup" colSpan={3}>Thông số chính</th></tr>
              {factRows(A, B).map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td>{r.a}</td><td>{r.b}</td></tr>)}
              <tr><th scope="row">Phiên bản so thông số</th><td>{verSelect(A, 'va', va) || '–'}</td><td>{verSelect(B, 'vb', vb) || '–'}</td></tr>
              {specRows(A, B, va, vb).map((g) => [
                <tr className="ss-group" key={g.group}><th scope="colgroup" colSpan={3}>{g.group}</th></tr>,
                ...g.rows.map((r) => <tr key={g.group + r.label}><th scope="row">{r.label}</th><td className={cellCls(r.a)}>{cellText(r.a)}</td><td className={cellCls(r.b)}>{cellText(r.b)}</td></tr>),
              ])}
            </tbody>
          </table></div>
          <p className="t-small muted">
            Giá niêm yết theo trang hãng/đại lý (xem nguồn ở trang từng xe). Lăn bánh ước tính cho bản rẻ nhất: trước bạ, biển số, phí đường bộ 12 tháng, bảo hiểm bắt buộc, đăng kiểm.
            {' '}Thông số theo <a href={d.specSource.url} rel="noopener" target="_blank">{d.specSource.name}</a>{[A, B].some((c) => !c.specs) ? `; ${[A, B].filter((c) => !c.specs).map((c) => c.name).join(', ')} chưa có thông số` : ''}.
          </p>
        </>}
        <div className="btn-row">
          <button className="btn btn--secondary" type="button" onClick={copy}>Chép link so sánh</button>
          <a className="btn btn--ghost" href={`/gia-lan-banh-o-to?xe=${f.a}`}>Tính lăn bánh chi tiết</a>
        </div>
        <p className="t-small muted" role="status">{msg}</p>
      </section>
    </div>
  );
}
