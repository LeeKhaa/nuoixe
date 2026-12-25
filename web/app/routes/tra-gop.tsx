// /tra-gop-xe-may: 1 xe và giá, tới 3 gói vay (mỗi gói 1 cột), bảng so các gói, giải thích lãi thật, lịch trả.
// Công thức, bảng, câu chữ lấy từ model (tragop.*.js). Lựa chọn ghi vào địa chỉ + localStorage
// (cùng dạng tham số với bản cũ: kl, tt, kl2, tt2… nên link, số đã nhớ trước đây vẫn đọc được).
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Route } from './+types/tra-gop';
import type { ViewData } from '../types/page';
import { tragop } from '../lib/legacy';
import { XeKind } from '../components/ui/XeKind';
import { Field, type FieldView } from '../components/tool/Field';
import { Bar } from '../components/tool/Bar';
import { SrcFold } from '../components/ui/SrcFold';
import { plan } from '../../../app/models/tragop.model.js';
import { formatVND, toInput } from '../../../app/models/so.js';
import { FIELDS, METHODS, MAX_PLANS, LETTERS, suffix, idOf, paramOf, planLabel, checkField, crossCheck, toPlanInput, planTable, verdict, explain } from '../../../app/models/tragop.fields.js';

const STORE = 'nx-tragop';
const PLAN_FIELDS = FIELDS.filter((f) => f.group === 'goi');
const PRICE = FIELDS.find((f) => f.id === 'price')!;
type F = (typeof FIELDS)[number];
type Plan = Record<string, string>; // chữ trong các ô: name, method, down, downUnit, months, rate, rateUnit…
type Cell = { text: string; best: boolean; low?: boolean; share?: string };
type TRow = { key: string; label: string; total?: boolean; big?: boolean; strong?: boolean; cells: Cell[] };
type P = { monthly: number; totalPaid: number; schedule: { month: number; payment: number; principal: number; interest: number; balance: number }[] } | null;

const fromDefaults = (d: Record<string, unknown>): Plan => ({
  name: (d.name as string) || '', method: d.method as string,
  ...Object.fromEntries(PLAN_FIELDS.flatMap((f) => [[f.id, toInput((d[f.id] as number) ?? NaN)], ...(f.units ? [[`${f.id}Unit`, d[`${f.id}Unit`]]] : [])])),
});
const loose = (f: F) => ({ ...f, units: null, min: 0, max: Infinity, integer: false }) as unknown as F;

export const loader = () => {
  const { clientJson, ...d } = tragop.traGop().data as ViewData;
  return { ...d, tg: JSON.parse(clientJson) } as ViewData;
};

export default function TraGop({ loaderData: d }: Route.ComponentProps) {
  const D = d.tg as { defaults: { price: number; priceKey: string; plans: Record<string, unknown>[] }; prices: Record<string, number> };
  const rowsIn = d.inputRows as { f: string; label: string; hint?: string }[];
  const [xe, setXe] = useState(D.defaults.priceKey);
  const [price, setPrice] = useState(toInput(D.defaults.price));
  const [plans, setPlans] = useState<Plan[]>(() => D.defaults.plans.map(fromDefaults));
  const [show, setShow] = useState(0); // gói đang xem trên điện thoại (mỗi lần 1 cột)
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState('');
  const focusId = useRef('');

  // ---------- Địa chỉ / bộ nhớ máy ----------
  useEffect(() => {
    let p = new URLSearchParams(location.search);
    if (![...p.keys()].length) { try { p = new URLSearchParams(localStorage.getItem(STORE) || ''); } catch { /* bỏ qua */ } }
    const keyOk = (k: string | null) => k !== null && (k === 'tu-nhap' || k in D.prices);
    let x = keyOk(p.get('xe')) ? p.get('xe')! : D.defaults.priceKey;
    if (p.has('gia')) {
      const g = checkField(PRICE, p.get('gia'));
      setPrice(g.value !== null ? toInput(g.value) : p.get('gia')!);
      // Giá đến từ trang xe không có trong danh sách (vd. xe ngừng bán): ghi là tự nhập
      if (x !== p.get('xe')) x = 'tu-nhap';
    }
    setXe(x);
    const list: Plan[] = [];
    for (let i = 0; i < MAX_PLANS; i++) {
      const s = suffix(i);
      if (!p.has(`kl${s}`)) continue;
      const v: Plan = { name: p.get(`ten${s}`) || '', method: p.get(`kl${s}`) === 'phang' ? 'phang' : 'giam-dan' };
      for (const f of PLAN_FIELDS) {
        v[f.id] = p.get(paramOf(f, i)) ?? ''; // có lưu gói này thì ô trống nghĩa là người dùng đã xóa
        if (f.units) { const u = p.get(`${paramOf(f, i)}u`); v[`${f.id}Unit`] = f.units.some((y) => y.value === u) ? u! : f.units[0].value; }
      }
      list.push(v);
      if (i === 0 && p.get('goi') === '1') break; // link cũ chế độ "1 gói"
    }
    if (list.length) setPlans(list);
    setReady(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams();
    p.set('xe', xe);
    p.set('gia', price.trim());
    plans.forEach((v, i) => {
      const s = suffix(i);
      p.set(`kl${s}`, v.method);
      if (v.name.trim()) p.set(`ten${s}`, v.name.trim());
      for (const f of PLAN_FIELDS) {
        if (v[f.id].trim() !== '') p.set(paramOf(f, i), v[f.id].trim());
        if (f.units) p.set(`${paramOf(f, i)}u`, v[`${f.id}Unit`]);
      }
    });
    const qs = p.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
    try { localStorage.setItem(STORE, qs); } catch { /* bỏ qua */ }
  }, [xe, price, plans, ready]);

  useLayoutEffect(() => {
    if (!focusId.current) return;
    document.getElementById(focusId.current)?.focus();
    focusId.current = '';
  });

  // ---------- Kiểm ô + tính ----------
  const pr = checkField(PRICE, price);
  const read = plans.map((src) => {
    const v: Record<string, unknown> = { method: src.method, name: src.name };
    const errs: Record<string, string | null> = {};
    let ok = true;
    for (const f of PLAN_FIELDS) {
      const unit = f.units ? src[`${f.id}Unit`] : undefined;
      if (f.units) v[`${f.id}Unit`] = unit;
      const r = checkField(f, src[f.id], unit);
      v[f.id] = r.value; errs[f.id] = r.error;
      if (r.error) ok = false;
    }
    for (const [k, m] of Object.entries(crossCheck(v, pr.value) as Record<string, string>)) { if (!errs[k]) errs[k] = m; ok = false; }
    return { v, ok, errs };
  });
  const ps = read.map((r) => (pr.value !== null && r.ok ? plan(toPlanInput(pr.value, r.v) as never) : null)) as P[];
  const labels = plans.map((v, i) => planLabel(i, v.name.trim()));
  const table = planTable(ps, labels) as { head: { label: string; best: boolean; tag: string }[]; rows: TRow[] };
  const best = table.head.findIndex((h) => h.best);
  const verdictText = ps.every(Boolean) ? verdict(ps, read.map((r) => r.v)) as string : '';
  const filler = plans.length < MAX_PLANS;

  // ---------- Thao tác ----------
  const setPlan = (i: number, n: Plan) => setPlans(plans.map((x, j) => (j === i ? { ...x, ...n } : x)));
  const addPlan = () => {
    const prev = plans[plans.length - 1];
    // Gói mới chép sẵn trả trước và kỳ hạn của gói trước, các ô khác để trống
    setPlans([...plans, { ...fromDefaults({ method: 'giam-dan', downUnit: prev.downUnit, rateUnit: 'thang' }), down: prev.down, months: prev.months }]);
    setShow(plans.length);
    focusId.current = `ten${suffix(plans.length)}`;
  };
  const removePlan = (i: number) => {
    const next = plans.filter((_, j) => j !== i);
    setPlans(next);
    setShow(Math.min(show, next.length - 1));
    focusId.current = next.length < MAX_PLANS ? 'tg-add' : `ten${suffix(Math.min(i, next.length - 1))}`;
  };
  // Đổi đơn vị: đổi luôn số đang nhập cho khớp (30% ⇄ 17.127.000 đ; %/tháng ⇄ %/năm)
  const changeUnit = (i: number, f: F, unit: string) => {
    const v = { ...plans[i], [`${f.id}Unit`]: unit };
    const raw = checkField(loose(f), v[f.id]).value;
    if (raw !== null && f.id === 'down' && pr.value !== null) v.down = unit === 'vnd' ? toInput(Math.round((pr.value * raw) / 100)) : toInput(Math.round((raw / pr.value) * 1000) / 10);
    if (raw !== null && f.id === 'rate') v.rate = toInput(Math.round((unit === 'nam' ? raw * 12 : raw / 12) * 1000) / 1000);
    setPlan(i, v);
  };
  // Rời ô tiền thì viết lại có dấu chấm hàng nghìn: 57090000 → 57.090.000
  const pretty = (f: F, raw: string, unit?: string) => {
    if ('decimal' in f && f.decimal && unit !== 'vnd') return raw;
    const { value, error } = checkField(loose(f), raw);
    return !error && value !== null ? toInput(value) : raw;
  };
  const reset = () => {
    try { localStorage.removeItem(STORE); } catch { /* bỏ qua */ }
    setXe(D.defaults.priceKey); setPrice(toInput(D.defaults.price));
    setPlans(D.defaults.plans.map(fromDefaults)); setShow(0); setMsg('');
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(location.href); setMsg('Đã chép link. Ai mở link sẽ thấy đúng các gói bạn đã nhập.'); }
    catch { setMsg(`Chép link này: ${location.href}`); }
  };

  const tabs = ready && plans.map((_, i) => <button type="button" className="tg-tab" key={i} aria-pressed={i === show} onClick={() => setShow(i)}>Gói {LETTERS[i]}{i === best && plans.length > 1 && <span className="tg-tab__best">Rẻ nhất</span>}</button>);
  const tabAdd = ready && filler && <button type="button" className="tg-tab tg-tab--add" onClick={addPlan}>+ Thêm gói</button>;

  const cell = (row: { f: string; label: string }, i: number) => {
    const s = suffix(i), v = plans[i];
    const lab = (id: string) => <label className="field__label visually-hidden" htmlFor={id} data-part="label">{row.label}, {planLabel(i)}</label>;
    if (row.f === 'name') {
      const id = `ten${s}`;
      return <>{lab(id)}<div className="field__control"><input className="field__input" id={id} name={id} data-f="name" data-part="input" autoComplete="off" maxLength={40} value={v.name} placeholder={planLabel(i)} onChange={(e) => setPlan(i, { name: e.target.value })} /></div><p className="field__error" id={`${id}-err`} data-part="err" role="alert"></p></>;
    }
    if (row.f === 'method') {
      const id = `method${s}`;
      return <>{lab(id)}<select className="select" id={id} name={id} data-f="method" data-part="input" value={v.method} onChange={(e) => setPlan(i, { method: e.target.value })}>{METHODS.map((m) => <option value={m.value} key={m.value}>{m.value === 'phang' ? 'Phẳng' : 'Giảm dần'}</option>)}</select><p className="field__error" id={`${id}-err`} data-part="err" role="alert"></p></>;
    }
    const f = FIELDS.find((x) => x.id === row.f)!;
    const id = idOf(f, i), err = read[i].errs[f.id];
    return <div className={`field${err ? ' field--error' : ''}`} data-field={id} data-part="wrap">{lab(id)}<div className="field__control">
      <input className="field__input" id={id} name={id} data-f={f.id} data-part="input" inputMode={'decimal' in f && f.decimal ? 'decimal' : 'numeric'} autoComplete="off" value={v[f.id]} aria-invalid={err ? true : undefined} aria-describedby={`${id}-err`}
        onChange={(e) => setPlan(i, { [f.id]: e.target.value })} onBlur={() => setPlans((cur) => cur.map((x, j) => (j === i ? { ...x, [f.id]: pretty(f, x[f.id], x[`${f.id}Unit`]) } : x)))} />
      {f.units
        ? <select className="field__unit-select" id={`${id}U`} name={`${id}U`} data-f={f.id} data-part="unit" aria-label={`Đơn vị của ô ${f.label}, ${planLabel(i)}`} value={v[`${f.id}Unit`]} onChange={(e) => changeUnit(i, f, e.target.value)}>{f.units.map((u) => <option value={u.value} key={u.value}>{u.label}</option>)}</select>
        : <span className="field__unit">{'unit' in f ? f.unit : ''}</span>}
    </div><p className="field__error" id={`${id}-err`} data-part="err" role="alert">{err || ''}</p></div>;
  };

  return (
    <div className="container tool-page cp tg">
      <h1 className="pg-h1">Tính trả góp xe máy</h1>
      <XeKind current="xe-may" page="tra-gop" />

      <form id="tragop" className="cp-form" noValidate onSubmit={(e) => e.preventDefault()} data-show={ready ? show : undefined}>
        <section className="cp-sec" aria-labelledby="tg-1">
          <h2 className="t-h3 cp-sec__title" id="tg-1">Xe và giá <span className="cp-sub">dùng chung cho mọi gói</span></h2>
          <div className="tg-row1">
            <div className="field">
              <label className="field__label" htmlFor="xe">Giá theo mẫu xe</label>
              <select className="select" id="xe" name="xe" value={xe} onChange={(e) => { setXe(e.target.value); if (D.prices[e.target.value]) setPrice(toInput(D.prices[e.target.value])); }}>{(d.priceOptions as { brand: string; items: { key: string; text: string }[] }[]).map((g) => <optgroup label={g.brand} key={g.brand}>{g.items.map((o) => <option value={o.key} key={o.key}>{o.text}</option>)}</optgroup>)}<option value="tu-nhap">Tự nhập giá</option></select>
              <p className="field__hint">Giá niêm yết của hãng. Giá ở cửa hàng thường khác.</p>
            </div>
            <Field f={d.priceField as FieldView} value={price} error={pr.error} onChange={(v) => { setPrice(v); setXe('tu-nhap'); }} onBlur={() => setPrice((s) => pretty(PRICE, s))} />
          </div>
        </section>

        <section className="cp-sec" aria-labelledby="tg-2">
          <h2 className="t-h3 cp-sec__title" id="tg-2">Các gói vay <span className="cp-sub" data-r="count">tối đa {MAX_PLANS} gói · đã có {plans.length}</span></h2>
          <div className="tg-tabs" role="group" aria-label="Chọn gói để sửa">{tabs}{tabAdd}</div>
          <div className="table-wrap">
            <table className="table tg-in" id="tg-in">
              <caption className="visually-hidden">Điều kiện của từng gói vay</caption>
              <thead><tr><th scope="col">Điều kiện</th>{plans.map((_, i) => <th scope="col" key={i}><div className="tg-gh"><span className="tg-letter">{LETTERS[i]}</span><button className="cp-car__x" type="button" aria-label={`Bỏ ${planLabel(i)}`} disabled={ready && plans.length === 1} onClick={() => removePlan(i)}>×</button></div></th>)}{filler && <th scope="col" className="tg-addcol"><button className="tg-add" type="button" id="tg-add" onClick={addPlan}>+ Thêm gói</button></th>}</tr></thead>
              <tbody>{rowsIn.map((row) => <tr data-row={row.f} key={row.f}><th scope="row">{row.label}{row.hint && <span className="tg-hint">{row.hint}</span>}</th>{plans.map((_, i) => <td key={i}>{cell(row, i)}</td>)}{filler && <td className="tg-addcol"></td>}</tr>)}</tbody>
            </table>
          </div>
          <p className="t-small muted cp-full" data-r="full" hidden={filler}>Đã đủ {MAX_PLANS} gói. Bỏ bớt một gói (nút ×) để thêm gói khác.</p>
        </section>

        <section className="cp-sec" id="ket-qua" aria-labelledby="tg-3">
          <h2 className="t-h3 cp-sec__title" id="tg-3">So các gói <span className="cp-sub">gói rẻ nhất = tổng phải trả ít nhất</span></h2>
          <p className="cp-error" data-r="error" role="status" hidden={ps.every(Boolean)}>Sửa các ô đang báo lỗi để xem đủ kết quả.</p>
          <div className="tg-tabs" role="group" aria-label="Chọn gói để xem">{tabs}{tabAdd}</div>
          <div className="table-wrap" aria-live="polite">
            <table className="table cp-table tg-out" id="tg-out">
              <thead><tr><th scope="col">Khoản</th>{table.head.map((h, i) => <th scope="col" className={`is-num cp-col${h.best ? ' is-best' : ''}`} key={i}><span className="cp-name">{h.label}</span><span className="cp-tag">{h.tag}</span></th>)}{filler && <th scope="col" className="tg-filler"></th>}</tr></thead>
              <tbody>{table.rows.map((r) => <tr data-row={r.key} className={`cp-row--${r.key}${r.total ? ' cp-total' : ''}${r.big ? ' tg-big' : ''}${r.strong ? ' tg-strong' : ''}`} key={r.key}><th scope="row">{r.label}</th>{r.cells.map((c, i) => <td className={`is-num${c.best ? ' is-best' : ''}`} key={i}><span className="cp-v">{c.text}</span>{c.low && <span className="tg-low">trả tháng thấp nhất</span>}{c.share && <Bar width={c.share} />}</td>)}{filler && <td className="tg-filler"></td>}</tr>)}</tbody>
              <caption><SrcFold>Hợp đồng thật có thể khác. Lãi suất thật: mức lãi giảm dần tương đương, sau khi trừ các khoản trả lúc ký khỏi số tiền vay. Số mặc định chỉ là ví dụ minh họa, không phải gói của cửa hàng nào.</SrcFold></caption>
            </table>
          </div>
          <p className="tg-verdict" data-r="verdict" hidden={!verdictText}>{verdictText}</p>
          <div className="tg-why-wrap" data-r="why-wrap" hidden={!ps.some(Boolean)}>
            <h3 className="t-h3 tg-why-title">Vì sao lãi thật khác lãi quảng cáo</h3>
            <div className="tg-why" data-r="why">{ps.map((p, i) => {
              if (!p) return null;
              const lines = explain(p, `Gói ${LETTERS[i]}`) as string[];
              return <div className="alert alert--info tg-why__box" key={i}><div><p className="t-label">{labels[i]}</p>{lines.length ? <ul className="tg-explain">{lines.map((t) => <li key={t}>{t}</li>)}</ul> : <p className="tg-explain-none">Không có phí nào làm lãi thật cao hơn lãi quảng cáo.</p>}</div></div>;
            })}</div>
          </div>
          <div className="btn-row">
            <button className="btn btn--secondary" type="button" id="chia-se" onClick={copy}>Chép link kết quả</button>
            <button className="btn btn--ghost" type="button" id="dat-lai" onClick={reset}>Đặt lại</button>
          </div>
          <p className="t-small muted" id="chia-se-tb" role="status">{msg}</p>
        </section>
      </form>

      <section className="section tg-schedule" aria-labelledby="lich-tra">
        <h2 className="t-h2" id="lich-tra">Lịch trả nợ từng tháng</h2>
        <div data-r="schedules">{plans.map((v, i) => {
          const p = ps[i], fee = (read[i].v.collection as number) || 0;
          return <details className="accordion__item" data-schedule={i} key={i} hidden={!p}><summary>{labels[i]}{ready ? (p ? ` · ${p.schedule.length} kỳ` : '') : ` · ${v.months} kỳ`}</summary><div className="table-wrap"><table className="table"><thead><tr>{['Tháng', 'Trả kỳ này', 'Tiền gốc', 'Tiền lãi', 'Phí thu hộ', 'Còn nợ'].map((t, k) => <th scope="col" className={k ? 'is-num' : undefined} key={t}>{t}</th>)}</tr></thead>
            <tbody>{ready && p && p.schedule.map((r) => <tr key={r.month}><th scope="row">{r.month}</th>{[r.payment + fee, r.principal, r.interest, fee, r.balance].map((n, k) => <td className="is-num" key={k}>{formatVND(n)}</td>)}</tr>)}</tbody></table></div></details>;
        })}</div>
        <noscript><p className="muted">Bật JavaScript để xem lịch trả nợ.</p></noscript>
      </section>

      <section className="section tool-page__faq">
        <h2 className="t-h2">Câu hỏi thường gặp</h2>
        <div className="accordion">
          {(d.faq as { q: string; a: string }[]).map((x) => <Fragment key={x.q}><details className="accordion__item"><summary>{x.q}</summary><div className="accordion__body"><p>{x.a}</p></div></details></Fragment>)}
        </div>
      </section>
    </div>
  );
}
