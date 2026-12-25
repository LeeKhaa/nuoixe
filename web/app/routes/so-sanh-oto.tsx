// /so-sanh-o-to và /so-sanh-o-to/<a>-vs-<b>: đặt 2 mẫu ô tô cạnh nhau (giá, lăn bánh, thông số theo phiên bản chọn).
// Cặp dựng sẵn có ngay; đổi xe thì tải dữ liệu trang /o-to/<mã> (tệp .data dựng sẵn lúc build) bằng useFetcher.
// Lựa chọn ghi trong địa chỉ (?a=&b=&va=&vb=) để chép link.
import { useEffect, useState } from 'react';
import { useFetcher } from 'react-router';
import type { Route } from './+types/so-sanh-oto';
import type { PageData } from '../types/page';
import { otoTools } from '../lib/legacy';
import { useCopy } from '../hooks/useCopy';
import { XeKind } from '../components/ui/XeKind';
import { CarPick } from '../components/oto/CarPick';
import { Sources } from '../components/oto/Sources';
import type { AreaKey, CarDetail, Cell, Group } from '../components/oto/types';
import { summary } from '../../../app/models/oto-sosanh.model.js';

type Data = PageData & { heading: string; groups: Group[]; def: { a: string; b: string }; a: CarDetail; b: CarDetail; pairs: { href: string; label: string }[] };
type Row = { label: string; a: Cell; b: Cell };

export const loader = ({ params }: Route.LoaderArgs) => {
  try { return (params.cap ? otoTools.soSanhCap(params.cap) : otoTools.soSanh()).data as unknown as Data; } catch { throw new Response('Không có', { status: 404 }); }
};

const NONE: Cell = { text: '–', kind: 'none' };
const text = (t: string | null | undefined): Cell => (t ? { text: t, kind: 'text' } : NONE);

// Dữ liệu 1 bên: xe dựng sẵn có ngay, xe khác tải qua fetcher
function useCar(slug: string, ready: CarDetail[]) {
  const f = useFetcher<CarDetail>();
  const have = ready.find((c) => c.slug === slug);
  useEffect(() => { if (!have && f.data?.slug !== slug) f.load(`/o-to/${slug}`); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps
  return have || (f.data?.slug === slug ? f.data : null);
}

const priceRows = (A: CarDetail, B: CarDetail): Row[] => {
  const cheap = (c: CarDetail, k: AreaKey) => (c.lbSkip ? 'Chưa tính' : c.rows[0][k]);
  return [
    { label: 'Giá niêm yết', a: text(A.priceRange), b: text(B.priceRange) },
    { label: 'Bản thấp nhất', a: text(A.rows[0].name), b: text(B.rows[0].name) },
    { label: 'Lăn bánh Hà Nội từ', a: text(cheap(A, 'ha-noi')), b: text(cheap(B, 'ha-noi')) },
    { label: 'Lăn bánh TP.HCM từ', a: text(cheap(A, 'tp-hcm')), b: text(cheap(B, 'tp-hcm')) },
  ];
};
const factRows = (A: CarDetail, B: CarDetail): Row[] => {
  const of = (c: CarDetail, l: string) => text(c.specs?.facts.find((f) => f.label === l)?.value);
  return [...new Set([...(A.specs?.facts || []), ...(B.specs?.facts || [])].map((f) => f.label))].map((l) => ({ label: l, a: of(A, l), b: of(B, l) }));
};
// Nhóm thông số: gộp nhãn của 2 xe theo thứ tự xuất hiện
function specGroups(A: CarDetail, B: CarDetail, va: number, vb: number) {
  const out: { name: string; open: boolean; rows: Row[] }[] = [];
  for (const [car, side, i] of [[A, 'a', va], [B, 'b', vb]] as const) for (const g of car.specs?.groups || []) {
    let group = out.find((x) => x.name === g.name);
    if (!group) out.push(group = { name: g.name, open: g.open, rows: [] });
    for (const r of g.rows) {
      let row = group.rows.find((x) => x.label === r.label);
      if (!row) group.rows.push(row = { label: r.label, a: NONE, b: NONE });
      row[side] = r.cells[i] ?? NONE;
    }
  }
  return out;
}

const Rows = ({ rows }: { rows: Row[] }) => <>{rows.map((r) => (
  <tr key={r.label}><th scope="row">{r.label}</th>{[r.a, r.b].map((c, i) => <td key={i} className={`spec-cell spec-cell--${c.kind}`}>{c.text}</td>)}</tr>
))}</>;

export default function SoSanhOto({ loaderData: d }: Route.ComponentProps) {
  const [f, setF] = useState({ a: d.def.a, b: d.def.b, va: 0, vb: 0 });
  const [active, setActive] = useState(false);
  const [diffOnly, setDiffOnly] = useState(false);
  const link = useCopy('Chép link so sánh');
  const set = (n: Partial<typeof f>) => { setActive(true); setF({ ...f, ...n }); };

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const all = new Set(d.groups.flatMap((g) => g.cars.map((c) => c.slug)));
    if (!p.has('a') && !p.has('b')) return;
    setF({ a: all.has(p.get('a')!) ? p.get('a')! : f.a, b: all.has(p.get('b')!) ? p.get('b')! : f.b, va: Number(p.get('va')) || 0, vb: Number(p.get('vb')) || 0 });
    setActive(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (active) history.replaceState(null, '', `/so-sanh-o-to?${new URLSearchParams({ a: f.a, b: f.b, va: String(f.va), vb: String(f.vb) })}`);
  }, [f, active]);

  const A = useCar(f.a, [d.a, d.b]), B = useCar(f.b, [d.a, d.b]);
  const pick = (c: CarDetail, side: 'va' | 'vb') => {
    const list = c.specs?.versions || [];
    if (list.length < 2) return <span>{list[0] || 'Chưa có thông số'}</span>;
    return <select className="select" aria-label={`Phiên bản ${c.name}`} value={Math.min(f[side], list.length - 1)} onChange={(e) => set({ [side]: Number(e.target.value) })}>{list.map((x, i) => <option key={i} value={i}>{x}</option>)}</select>;
  };
  const at = (c: CarDetail, i: number) => Math.min(i, (c.specs?.versions.length || 1) - 1);
  const keep = (rows: Row[]) => (diffOnly ? rows.filter((r) => r.a.text !== r.b.text) : rows);
  const say = A && B ? summary(A, B) as string[] : [];

  return (
    <div className="container tool-page oto-page">
      <h1 className="pg-h1">{active ? 'So sánh 2 ô tô' : d.heading}</h1>
      <XeKind current="o-to" page="so-sanh" />

      <form className="oto-pair" noValidate onSubmit={(e) => e.preventDefault()}>
        <CarPick id="a" label="Xe thứ nhất" groups={d.groups} value={f.a} onChange={(a) => set({ a, va: 0 })} />
        <button className="btn btn--secondary oto-pair__swap" type="button" aria-label="Đổi chỗ 2 xe" title="Đổi chỗ 2 xe" onClick={() => set({ a: f.b, b: f.a, va: f.vb, vb: f.va })}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 7h13l-4-4M17 17H4l4 4" /></svg>
        </button>
        <CarPick id="b" label="Xe thứ hai" groups={d.groups} value={f.b} onChange={(b) => set({ b, vb: 0 })} />
      </form>

      <section className="oto-vs" aria-labelledby="kq" aria-busy={!A || !B}>
        <h2 className="visually-hidden" id="kq">Kết quả so sánh</h2>
        {!A || !B ? <p className="muted" role="status">Đang tải dữ liệu xe…</p> : <>
          <table className="table oto-vs__table oto-vs__head">
            <caption className="visually-hidden">Giá, lăn bánh, thông số chính của {A.name} và {B.name}</caption>
            <thead><tr><td />{[A, B].map((c, i) => (
              <th scope="col" key={i}>
                {c.images && <img src={c.images.colors[0].img} width={c.images.colors[0].w} height={c.images.colors[0].h} alt="" />}
                <a href={`/o-to/${c.slug}`}>{c.name}</a>
              </th>))}</tr></thead>
            <tbody><Rows rows={priceRows(A, B)} /><Rows rows={factRows(A, B)} /></tbody>
          </table>

          {say.length > 0 && <div className="oto-say"><h2 className="t-h3">Khác nhau chính</h2><ul>{say.map((x) => <li key={x}>{x}</li>)}</ul></div>}

          <div className="oto-vs__bar">
            <h2 className="t-h3">Thông số theo phiên bản</h2>
            <label className="oto-check"><input type="checkbox" checked={diffOnly} onChange={(e) => setDiffOnly(e.target.checked)} /> Chỉ hiện dòng khác nhau</label>
          </div>
          <table className="table oto-vs__table"><caption className="visually-hidden">Chọn phiên bản để so</caption><tbody><tr><th scope="row">Phiên bản</th><td>{pick(A, 'va')}</td><td>{pick(B, 'vb')}</td></tr></tbody></table>
          {specGroups(A, B, at(A, f.va), at(B, f.vb)).map((g) => ({ ...g, rows: keep(g.rows) })).filter((g) => g.rows.length).map((g) => (
            <details className="spec-group" key={g.name} open={g.open}>
              <summary>{g.name}</summary>
              <table className="table oto-vs__table"><caption className="visually-hidden">{g.name}</caption><tbody><Rows rows={g.rows} /></tbody></table>
            </details>
          ))}
          <div className="btn-row">
            <button className="btn btn--secondary" type="button" onClick={() => link.copy(`${location.origin}/so-sanh-o-to?${new URLSearchParams({ a: f.a, b: f.b, va: String(f.va), vb: String(f.vb) })}`)}>{link.text}</button>
          </div>
          <Sources items={[A, B].map((c) => ({ label: c.name, list: [...c.sources, ...(c.specSource ? [c.specSource] : [])] }))} />
        </>}
      </section>

      {d.pairs.length > 0 && <section className="oto-pairs" aria-labelledby="cap">
        <h2 className="t-h3" id="cap">So sánh khác</h2>
        <ul>{d.pairs.map((p) => <li key={p.href}><a href={p.href}>{p.label}</a></li>)}</ul>
      </section>}
    </div>
  );
}
