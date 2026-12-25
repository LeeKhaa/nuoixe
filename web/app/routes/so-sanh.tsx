// /so-sanh-xe: đặt 2 xe cạnh nhau (giá lăn bánh, thông số, tiền xăng, tổng chi phí). Cùng model với lúc build.
// Đọc/ghi lựa chọn trong địa chỉ (?a=&b=&km=&nam=&kv=) để chia sẻ link so sánh.
import { ChonXeSteps } from '../components/tool/ChonXeSteps';
import { XeKind } from '../components/ui/XeKind';
import { useEffect, useRef, useState } from 'react';
import type { Route } from './+types/so-sanh';
import type { ViewData } from '../types/page';
import { sosanh } from '../lib/legacy';
import { WarnIcon } from '../components/ui/Warn';
import { SrcFold } from '../components/ui/SrcFold';
import { compare2, rows as mkRows, summary } from '../../../app/models/sosanh.model.js';
import { parseSo } from '../../../app/models/so.js';

type Opt = { slug: string; label: string; selected: boolean };
type Group = { brand: string; cars: Opt[] };
type Row = { group?: string; key?: string; strong?: boolean; label?: string; hint?: string; a?: string; b?: string; better?: string };
type Car = { name: string; method: string; src: { name: string; url: string; label: string; date: string; note?: string } };
type Fee = { label: string; rule: string; src: string; url: string; date: string };

const METHOD: Record<string, string> = { cu: 'cách đo cũ', udc: 'cách đo mới (UDC)' };
const fuelWarning = (a: Car, b: Car) => a.method === b.method ? ''
  : `${a.name} và ${b.name} đo mức ăn xăng theo cách khác nhau (${METHOD[a.method]} và ${METHOD[b.method]}), không so trực tiếp được.`;

export const loader = () => {
  const { clientJson, ...d } = sosanh.soSanh().data as ViewData;
  return { ...d, ss: JSON.parse(clientJson) } as ViewData;
};

const Select = ({ id, label, groups, value, onChange }: { id: string; label: string; groups: Group[]; value: string; onChange: (v: string) => void }) => (
  <div className="field">
    <label className="field__label" htmlFor={id}>{label}</label>
    <select className="select" id={id} name={id} value={value} onChange={(e) => onChange(e.target.value)}>{groups.map((g) => <optgroup label={g.brand} key={g.brand}>{g.cars.map((c) => <option value={c.slug} key={c.slug}>{c.label}</option>)}</optgroup>)}</select>
  </div>
);

export default function SoSanh({ loaderData: d }: Route.ComponentProps) {
  const D = d.ss;
  const years = d.years as { value: number; selected: boolean }[];
  const areas = d.areas as { value: string; label: string; selected: boolean }[];
  const pick = (g: Group[]) => g.flatMap((x) => x.cars).find((c) => c.selected)!.slug;
  const [f, setF] = useState({ a: pick(d.carsA), b: pick(d.carsB), km: String(d.km), nam: String(years.find((y) => y.selected)!.value), kv: areas.find((a) => a.selected)!.value });
  const [active, setActive] = useState(false);
  const [msg, setMsg] = useState('');
  const set = (n: Partial<typeof f>) => { setActive(true); setF({ ...f, ...n }); };

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (![...p.keys()].length) return;
    const n = { ...f };
    if (D.cars[p.get('a')!]) n.a = p.get('a')!;
    if (D.cars[p.get('b')!]) n.b = p.get('b')!;
    if (p.get('km')) n.km = p.get('km')!;
    if (years.some((y) => String(y.value) === p.get('nam'))) n.nam = p.get('nam')!;
    if (areas.some((a) => a.value === p.get('kv'))) n.kv = p.get('kv')!;
    setF(n); setActive(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (active) history.replaceState(null, '', `?${new URLSearchParams({ a: f.a, b: f.b, km: f.km.trim(), nam: f.nam, kv: f.kv })}`);
  }, [f, active]);

  const { value: km, error } = parseSo(f.km) as { value: number | null; error?: string };
  const kmErr = error || (km === null ? 'Nhập số km mỗi ngày.' : km < 1 || km > 500 ? 'Nhập từ 1 đến 500 km.' : '');
  const ok = !kmErr;
  // Khi ô km lỗi: ẩn bảng nhưng giữ nội dung lần tính đúng trước đó
  const good = useRef({ ...f, km: km ?? d.km });
  if (ok) good.current = { ...f, km: km! };
  const g = good.current, y = Number(g.nam);
  const A = D.cars[g.a] as Car, B = D.cars[g.b] as Car;
  const r = compare2(A, B, { kmPerDay: g.km, years: y, fuelPrice: D.fuelPrice, area: g.kv, fees: D.fees });
  const rows = mkRows(r, A, B, y, D.fees.bienSo.areas[g.kv].label) as Row[];
  const warn = fuelWarning(A, B);
  const feeRules = d.feeRules as Fee[];

  const copy = async () => {
    try { await navigator.clipboard.writeText(location.href); setMsg('Đã chép link. Ai mở link sẽ thấy đúng 2 xe này.'); }
    catch { setMsg(`Chép link này: ${location.href}`); }
  };

  return (
    <div className="container tool-page">
      <ChonXeSteps at={1} />
      <XeKind current="xe-may" page="so-sanh" />
      <h1 className="pg-h1">So sánh 2 xe máy</h1>

      <form id="sosanh" className="ss-form" noValidate onSubmit={(e) => e.preventDefault()}>
        <Select id="a" label="Xe thứ nhất" groups={d.carsA} value={f.a} onChange={(a) => set({ a })} />
        <button className="btn btn--secondary ss-form__swap" type="button" id="doi-cho" aria-label="Đổi chỗ 2 xe" title="Đổi chỗ 2 xe" onClick={() => set({ a: f.b, b: f.a })}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 7h13l-4-4M17 17H4l4 4" /></svg>
        </button>
        <Select id="b" label="Xe thứ hai" groups={d.carsB} value={f.b} onChange={(b) => set({ b })} />
        <div className={`field${kmErr ? ' field--error' : ''}`}>
          <label className="field__label" htmlFor="km">Quãng đường mỗi ngày</label>
          <div className="field__control"><input className="field__input" id="km" name="km" inputMode="decimal" autoComplete="off" value={f.km} onChange={(e) => set({ km: e.target.value })} aria-describedby="km-err" /><span className="field__unit">km/ngày</span></div>
          <p className="field__error" id="km-err" role="alert">{kmErr}</p>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="kv">Nơi đăng ký xe</label>
          <select className="select" id="kv" name="kv" value={f.kv} onChange={(e) => set({ kv: e.target.value })}>{areas.map((a) => <option value={a.value} key={a.value}>{a.label}</option>)}</select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="nam">Tính trong</label>
          <select className="select" id="nam" name="nam" value={f.nam} onChange={(e) => set({ nam: e.target.value })}>{years.map((o) => <option value={o.value} key={o.value}>{o.value} năm</option>)}</select>
        </div>
      </form>

      <section className="result ss-result" id="ket-qua" aria-labelledby="kq-title">
        <h2 className="visually-hidden" id="kq-title">Kết quả so sánh</h2>
        <p className="ss-result__summary" data-r="summary" aria-live="polite" hidden={!ok}>{summary(r, A, B, y)}</p>
        <p className="result__error" data-r="error" hidden={ok}>Nhập quãng đường mỗi ngày từ 1 đến 500 km để xem kết quả.</p>
        <div className="table-wrap" data-r="table-wrap" hidden={!ok}>
          <table className="table ss-table">
            <caption className="visually-hidden">So sánh giá, ăn xăng và chi phí của 2 xe. Ô tô màu là ô có số tốt hơn.</caption>
            <thead><tr><th scope="col">Khoản</th><th scope="col" className="is-num"><a href={`/xe/${g.a}`} data-r="a-name">{A.name}</a></th><th scope="col" className="is-num"><a href={`/xe/${g.b}`} data-r="b-name">{B.name}</a></th></tr></thead>
            <tbody data-r="rows">
              {rows.map((x, i) => x.group
                ? <tr className="ss-group" key={i}><th scope="colgroup" colSpan={3}>{x.group}</th></tr>
                : <tr data-row={x.key} className={x.strong ? 'is-strong' : undefined} key={i}><th scope="row">{x.label}{x.hint && <span className="ss-hint">{x.hint}</span>}</th><td className={`is-num${x.better === 'a' ? ' is-better' : ''}`} data-c="a">{x.a}</td><td className={`is-num${x.better === 'b' ? ' is-better' : ''}`} data-c="b">{x.b}</td></tr>)}
            </tbody>
          </table>
        </div>
        <div className="alert alert--warning" data-r="warn" hidden={!warn}>
          <WarnIcon />
          <p data-r="warn-text">{warn}</p>
        </div>
        <div className="result__note ss-notes"><SrcFold>
          <p>Thông số theo phiên bản trên trang hãng; phiên bản khác có thể khác (nhất là phanh ABS).</p>
          <p><b>Giá lăn bánh ước tính</b> = giá đề xuất thấp nhất + thuế phí nhà nước khi đăng ký lần đầu. <b>Chưa gồm chênh lệch giá đại lý</b> (thường cao hơn giá đề xuất, nhất là xe hot).</p>
          <ul>{feeRules.map((x) => <li key={x.label}>{x.label}: {x.rule}</li>)}</ul>
          <p><b>Tiền xăng:</b> 26 ngày/tháng, mức ăn xăng hãng công bố, giá xăng {d.fuelPrice}/lít ({d.fuelNote}). Chưa gồm nhớt, bảo dưỡng.</p>
          <details className="tk-note"><summary>Nguồn</summary><p>{[A, B].map((c, i) => { const s = c.src; return <span key={i}><span data-r="src">{s.name}: <a href={s.url} rel="noopener" target="_blank">{s.label}</a>, tra {s.date}{s.note && ` (${s.note})`}.</span> </span>; })}</p><ul>{feeRules.map((x) => <li key={x.label}>{x.label}: <a href={x.url} rel="noopener" target="_blank">{x.src}</a>, tra {x.date}.</li>)}</ul></details>
        </SrcFold></div>
        <div className="btn-row">
          <a className="btn btn--primary" href={`/chi-phi-nuoi-xe?xe=${g.a}&xe2=${g.b}&km=${active ? encodeURIComponent(f.km.trim()) : d.km}`} data-r="cost-link">Tính thêm gửi xe, nhớt, bảo dưỡng</a>
          <button className="btn btn--secondary" type="button" id="chia-se" onClick={copy}>Chép link so sánh</button>
        </div>
        <p className="t-small muted" id="chia-se-tb" role="status">{msg}</p>
      </section>
    </div>
  );
}
