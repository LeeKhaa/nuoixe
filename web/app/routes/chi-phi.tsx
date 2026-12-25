// /chi-phi-nuoi-xe: thông số chung nhập 1 lần, chọn tới 4 xe, bảng so chi phí mỗi tháng.
// Công thức, bảng, kiểm ô lấy từ model của site (chiphi.*.js). Lựa chọn ghi vào địa chỉ + localStorage
// (cùng dạng tham số với bản cũ: xe, xe2, l, l2, ntr2… nên link, số đã nhớ trước đây vẫn đọc được).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Route } from './+types/chi-phi';
import type { ViewData } from '../types/page';
import { chiphi } from '../lib/legacy';
import { XeKind } from '../components/ui/XeKind';
import { Field, type FieldView } from '../components/tool/Field';
import { Bar } from '../components/tool/Bar';
import { WarnIcon } from '../components/ui/Warn';
import { SrcFold } from '../components/ui/SrcFold';
import { fold } from '../lib/text';
import { monthly } from '../../../app/models/chiphi.model.js';
import { costTable } from '../../../app/models/chiphi.table.js';
import { formatSo, toInput } from '../../../app/models/so.js';
import { FIELDS, MAX_CARS, OWN_OIL, suffix, paramOf, checkField, crossCheck } from '../../../app/models/chiphi.fields.js';

const STORE = 'nx-chiphi2';
const OLD_STORE = 'nx-chiphi'; // bản đầu luôn lưu giá xăng, kể cả khi người dùng không sửa
const CUSTOM = 'tu-nhap';
const COMMON = FIELDS.filter((f) => f.group === 'chung');
const L100 = FIELDS.find((f) => f.id === 'l100')!;
const PRICE = FIELDS.find((f) => f.id === 'price')!;

type Info = { name: string; brand: string; l100: number; method: string; tank?: number; price: number | null; stopped: boolean };
type Own = { oilCost: string; oilKm: string };
type Car = { slug: string; l100: string; own: Own | null };
type Data = { defaults: Record<string, number | null>; defaultCar: string; cars: Record<string, Info> };
type Cell = { text: string; best: boolean; share?: string };
type TRow = { key: string; label: string; total?: boolean; muted?: boolean; cells: Cell[] };

export const loader = () => {
  const { clientJson, ...d } = chiphi.chiPhi().data as ViewData;
  return { ...d, cp: JSON.parse(clientJson) } as ViewData;
};

export default function ChiPhi({ loaderData: d }: Route.ComponentProps) {
  const D = d.cp as Data;
  const fieldsDi = d.fieldsDi as FieldView[], fieldsKhac = d.fieldsKhac as FieldView[];
  const init = Object.fromEntries([...fieldsDi, ...fieldsKhac].map((f) => [f.id, f.value])) as Record<string, string>;
  const newCar = (slug: string): Car => ({ slug, l100: D.cars[slug] ? toInput(D.cars[slug].l100) : '', own: null });

  const [vals, setVals] = useState(init);
  const [cars, setCars] = useState<Car[]>([newCar(D.defaultCar)]);
  const [ready, setReady] = useState(false); // đã đọc địa chỉ / số đã nhớ → bắt đầu ghi lại
  const [pick, setPick] = useState({ open: false, q: '', brand: '' });
  const [msg, setMsg] = useState('');
  const focusId = useRef('');
  const addBtn = useRef<HTMLButtonElement>(null);
  const addWrap = useRef<HTMLDivElement>(null);
  const qRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const info = (c: Car) => D.cars[c.slug] as Info | undefined;
  const carName = (c: Car, i: number) => info(c)?.name || (cars.filter((x) => x.slug === CUSTOM).length > 1 ? `Xe khác ${i + 1}` : 'Xe khác');

  // ---------- Địa chỉ / bộ nhớ máy ----------
  useEffect(() => {
    let p = new URLSearchParams(location.search);
    if (![...p.keys()].length) {
      try {
        const old = localStorage.getItem(OLD_STORE);
        if (old !== null) {
          const o = new URLSearchParams(old);
          o.delete(paramOf(PRICE));
          localStorage.setItem(STORE, o.toString());
          localStorage.removeItem(OLD_STORE);
        }
        p = new URLSearchParams(localStorage.getItem(STORE) || '');
      } catch { /* chế độ riêng tư: bỏ qua */ }
    }
    const v = { ...init };
    for (const f of COMMON) if (p.has(paramOf(f))) v[f.id] = p.get(paramOf(f))!;
    const list: Car[] = [];
    for (let i = 0; i < MAX_CARS; i++) {
      const s = suffix(i), slug = p.get(`xe${s}`);
      if (!slug || (slug !== CUSTOM && !D.cars[slug])) continue;
      const c = newCar(slug);
      if (p.has(paramOf(L100, i))) c.l100 = p.get(paramOf(L100, i))!;
      if (p.has(`ntr${s}`) || p.has(`nkr${s}`)) c.own = { oilCost: p.get(`ntr${s}`) || '', oilKm: p.get(`nkr${s}`) || '' };
      // Link cũ "So 2 xe": nhớt riêng của xe 2 nằm ở nt2, nk2
      else if (i === 1 && (p.has('nt2') || p.has('nk2')) && (p.get('nt2') !== p.get('nt') || p.get('nk2') !== p.get('nk'))) {
        c.own = { oilCost: p.get('nt2') || '', oilKm: p.get('nk2') || '' };
      }
      list.push(c);
    }
    setVals(v);
    if (list.length) setCars(list);
    setReady(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams();
    for (const f of COMMON) {
      const v = vals[f.id].trim();
      // Giá xăng cập nhật tự động mỗi ngày: chỉ nhớ khi người dùng tự sửa
      if (f === PRICE && checkField(f, v).value === D.defaults.price) continue;
      if (v !== '') p.set(paramOf(f), v);
    }
    cars.forEach((c, i) => {
      const s = suffix(i);
      p.set(`xe${s}`, c.slug);
      const inf = info(c);
      if (!inf || checkField(L100, c.l100).value !== inf.l100) p.set(paramOf(L100, i), c.l100.trim());
      if (c.own) { p.set(`ntr${s}`, c.own.oilCost.trim()); p.set(`nkr${s}`, c.own.oilKm.trim()); }
    });
    const qs = p.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
    try { localStorage.setItem(STORE, qs); } catch { /* bỏ qua */ }
  }, [vals, cars, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // Chuyển con trỏ sau khi thêm/bỏ xe
  useLayoutEffect(() => {
    if (!focusId.current) return;
    (document.getElementById(focusId.current) || addBtn.current)?.focus();
    focusId.current = '';
  });

  // ---------- Kiểm ô + tính ----------
  const errs: Record<string, string | null> = {};
  const values: Record<string, number | null> = {};
  let commonOk = true;
  for (const f of COMMON) {
    const r = checkField(f, vals[f.id]);
    values[f.id] = r.value; errs[f.id] = r.error;
    if (r.error) commonOk = false;
  }
  for (const [k, m] of Object.entries(crossCheck(values) as Record<string, string>)) { if (!errs[k]) errs[k] = m; commonOk = false; }

  let allOk = commonOk;
  const per = cars.map((c, i) => {
    const l = checkField(L100, c.l100);
    let ownErr = '', own: Record<string, number | null> = {};
    if (c.own) {
      const es: string[] = [];
      for (const f of OWN_OIL) {
        const r = checkField(f, c.own[f.id as keyof Own]);
        own[f.id] = r.value;
        if (r.error) es.push(`${f.id === 'oilKm' ? 'Số km' : 'Tiền'}: ${r.error}`);
      }
      es.push(...(Object.values(crossCheck(own)) as string[]));
      ownErr = es.join(' ');
    } else own = {};
    if (l.error || ownErr) allOk = false;
    const inf = info(c);
    const hint = !inf ? 'Nhập mức ăn xăng của xe bạn.'
      : l.value === inf.l100 ? `Hãng công bố${inf.method === 'udc' ? ' (cách đo mới UDC)' : ''} ≈ ${formatSo(100 / inf.l100, 1)} km/lít`
        : `Số bạn tự nhập (hãng: ${toInput(inf.l100)}).`;
    const v = values;
    const result = !commonOk || l.error || ownErr ? null : monthly({
      kmPerDay: v.km, daysPerMonth: v.days, weekendKm: v.weekend, fuelPrice: v.price,
      parkingMonthly: v.parking, washMonthly: v.wash,
      l100: l.value, oilCost: c.own ? own.oilCost : v.oilCost, oilEveryKm: c.own ? own.oilKm : v.oilKm,
      serviceYearly: v.service, insuranceYearly: v.insurance, tank: inf?.tank,
    });
    return { l100Err: l.error, ownErr, ownBad: c.own ? OWN_OIL.map((f) => !!checkField(f, c.own![f.id as keyof Own]).error) : [], hint, result };
  });
  const results = per.map((x) => x.result);
  const table = costTable(results, cars.map(carName)) as { head: { name: string; best: boolean; tag: string }[]; rows: TRow[] };
  const first = results.find(Boolean) as { km: number } | undefined;

  const hang = cars.filter((c) => info(c) && checkField(L100, c.l100).value === info(c)!.l100);
  const methods = new Set(hang.map((c) => info(c)!.method));
  const warn = methods.size > 1 ? `${hang.filter((c) => info(c)!.method === 'udc').map((c) => info(c)!.name).join(', ')} đo mức ăn xăng theo cách mới (UDC) của Honda, thường ra số cao hơn cách cũ. Chênh lệch tiền xăng giữa các xe chỉ để tham khảo.` : '';
  const known = cars.filter((c) => info(c));
  const latest = values.price === D.defaults.price;

  // ---------- Thao tác ----------
  const setCar = (i: number, c: Partial<Car>) => setCars(cars.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const addCar = (slug: string) => {
    if (cars.length >= MAX_CARS) return;
    const next = [...cars, newCar(slug)];
    setCars(next);
    setPick({ ...pick, open: false });
    focusId.current = slug === CUSTOM || next.length >= MAX_CARS ? `l100${suffix(next.length - 1)}` : 'cp-add';
  };
  const removeCar = (i: number) => {
    const next = cars.filter((_, j) => j !== i);
    setCars(next);
    focusId.current = `l100${suffix(Math.min(i, next.length - 1))}`;
  };
  // Rời ô tiền thì viết lại có dấu chấm hàng nghìn: 150000 → 150.000
  const pretty = (f: (typeof FIELDS)[number] | (typeof OWN_OIL)[number], raw: string) => {
    if ('decimal' in f && f.decimal) return raw;
    const { value, error } = checkField(f, raw);
    return !error && value !== null ? toInput(value) : raw;
  };
  const closePicker = (back = true) => { if (!pick.open) return; setPick({ ...pick, open: false }); if (back) addBtn.current?.focus(); };
  useEffect(() => {
    if (!pick.open) return;
    const out = (e: MouseEvent) => { if (!addWrap.current?.contains(e.target as Node)) setPick((p) => ({ ...p, open: false })); };
    document.addEventListener('click', out);
    return () => document.removeEventListener('click', out);
  }, [pick.open]);

  const chosen = new Set(cars.map((c) => c.slug));
  const q = fold(pick.q).replace(/[^a-z0-9]/g, '');
  const items = Object.entries(D.cars)
    .filter(([slug, c]) => !chosen.has(slug) && (!pick.brand || c.brand === pick.brand) && (!q || fold(c.name).replace(/[^a-z0-9]/g, '').includes(q)))
    .sort(([, a], [, b]) => Number(a.stopped) - Number(b.stopped) || a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name, 'vi'));
  const pickKeys = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (e.key === 'Escape') { e.preventDefault(); closePicker(); return; }
    if (t === qRef.current) {
      if (e.key === 'Enter') { e.preventDefault(); listRef.current?.querySelector<HTMLButtonElement>('.cp-pick__item')?.click(); }
      if (e.key === 'ArrowDown') { e.preventDefault(); listRef.current?.querySelector<HTMLButtonElement>('.cp-pick__item')?.focus(); }
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !t.matches('.cp-pick__item')) return;
    e.preventDefault();
    const all = [...listRef.current!.querySelectorAll<HTMLButtonElement>('.cp-pick__item')];
    (all[all.indexOf(t as HTMLButtonElement) + (e.key === 'ArrowDown' ? 1 : -1)] || qRef.current)?.focus();
  };

  const reset = () => {
    try { localStorage.removeItem(STORE); localStorage.removeItem(OLD_STORE); } catch { /* bỏ qua */ }
    setVals(Object.fromEntries(COMMON.map((f) => [f.id, toInput(D.defaults[f.id] ?? NaN)])));
    setCars([newCar(D.defaultCar)]);
    setMsg('');
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(location.href); setMsg('Đã chép link. Ai mở link sẽ thấy đúng các xe và số bạn đã nhập.'); }
    catch { setMsg(`Chép link này: ${location.href}`); }
  };

  const field = (f: FieldView) => <Field key={f.id} f={f} value={vals[f.id]} error={errs[f.id]}
    onChange={(v) => setVals({ ...vals, [f.id]: v })}
    onBlur={() => setVals((s) => ({ ...s, [f.id]: pretty(COMMON.find((x) => x.id === f.id)!, s[f.id]) }))}
    action={f.action ? { text: latest ? 'Đang dùng giá mới nhất' : 'Dùng giá mới nhất', disabled: latest, onClick: () => { setVals({ ...vals, price: toInput(D.defaults.price!) }); document.getElementById('price')?.focus(); } } : undefined} />;

  const oilCell = (c: Car, i: number) => {
    const s = suffix(i), name = carName(c, i);
    if (!ready) return null; // nút sửa riêng chỉ có khi trang đã chạy JS
    if (!c.own) return <button className="cp-link" type="button" aria-label={`Sửa riêng tiền thay nhớt cho ${name}`} onClick={() => { setCar(i, { own: { oilCost: vals.oilCost, oilKm: vals.oilKm } }); focusId.current = `nkr${s}`; }}>Sửa riêng</button>;
    const inp = (f: (typeof OWN_OIL)[number], k: number) => {
      const id = `${f.param}${s}`, key = f.id as keyof Own;
      return <label className="cp-oil__in" htmlFor={id}><span className="visually-hidden">{f.label} ({name})</span>
        <input id={id} name={id} inputMode="numeric" autoComplete="off" value={c.own![key]} aria-invalid={per[i].ownBad[k] || undefined}
          onChange={(e) => setCar(i, { own: { ...c.own!, [key]: e.target.value } })}
          onBlur={() => setCars((cs) => cs.map((x, j) => (j === i && x.own ? { ...x, own: { ...x.own, [key]: pretty(f, x.own[key]) } } : x)))} />{f.id === 'oilKm' ? 'km' : 'đ/lần'}</label>;
    };
    return <><span className="cp-own">riêng</span><div className="cp-oil">{inp(OWN_OIL[1], 1)}{inp(OWN_OIL[0], 0)}<p className="cp-oil__err" id={`oil${s}-err`} role="alert">{per[i].ownErr}</p><button className="cp-link" type="button" onClick={() => setCar(i, { own: null })}>Dùng chung</button></div></>;
  };

  return (
    <div className="container pg cp cpn">
      <h1 className="pg-h1">Tính chi phí nuôi xe máy mỗi tháng</h1>
      <XeKind current="xe-may" page="chi-phi" />

      <form id="chiphi" className="cp-form" noValidate onSubmit={(e) => e.preventDefault()}>
        <section className="cp-sec cp-in" aria-labelledby="cp-1">
          <h2 className="cp-sec__title" id="cp-1">Quãng đường, giá xăng</h2>
          <div className="cp-grid">{fieldsDi.map(field)}</div>
          <details className="cp-more" open data-mobile-collapse>
            <summary className="cp-sec__title">Chi phí khác <span className="cp-sub">không bắt buộc, để trống là 0</span></summary>
            <div className="cp-grid">{fieldsKhac.map(field)}</div>
          </details>
        </section>

        <div className="cp-out">
          <h2 className="cp-sec__title cp-res-h" id="cp-3">Chi phí mỗi tháng <span className="cp-sub" data-r="km">{first ? `${formatSo(first.km)} km/tháng` : ''}</span></h2>
          <section className="cp-sec cp-pick-sec" aria-labelledby="cp-2">
            <h3 className="cp-sub-h" id="cp-2">Xe đang so <span className="cp-sub" data-r="count">tối đa {MAX_CARS} xe · đã chọn {cars.length}</span></h3>
            <div className="cp-cars" id="cp-cars">
              {cars.map((c, i) => {
                const id = `l100${suffix(i)}`, name = carName(c, i);
                return <div className="cp-car" data-slug={c.slug} key={`${i}-${c.slug}`}>
                  <div className="cp-car__head"><b className="cp-car__name">{name}</b><button className="cp-car__x" type="button" aria-label={`Bỏ ${name}`} disabled={cars.length === 1} onClick={() => removeCar(i)}>×</button></div>
                  <div className={`field cp-car__field${per[i].l100Err ? ' field--error' : ''}`} data-field={id}><label className="field__label" htmlFor={id}>Mức ăn xăng</label><div className="field__control"><input className="field__input" id={id} name={id} inputMode="decimal" autoComplete="off" value={c.l100} aria-invalid={per[i].l100Err ? true : undefined} aria-describedby={`${id}-hint ${id}-err`} onChange={(e) => setCar(i, { l100: e.target.value })} /><span className="field__unit">L/100 km</span></div><p className="field__hint" id={`${id}-hint`}>{per[i].hint}</p><p className="field__error" id={`${id}-err`} role="alert">{per[i].l100Err || ''}</p></div>
                </div>;
              })}
              <div className="cp-add-wrap" id="cp-add-wrap" ref={addWrap} hidden={cars.length >= MAX_CARS}>
                <button className="cp-add" type="button" id="cp-add" ref={addBtn} aria-expanded={pick.open} aria-controls="cp-pick" onClick={() => (pick.open ? closePicker() : (setPick({ ...pick, open: true, q: '' }), setTimeout(() => qRef.current?.focus())))}>+ Thêm xe</button>
                <div className="cp-pick" id="cp-pick" role="dialog" aria-label="Thêm xe để so" hidden={!pick.open} onKeyDown={pickKeys}>
                  <label className="visually-hidden" htmlFor="cp-q">Tìm mẫu xe</label>
                  <div className="field__control"><input className="cp-pick__q" id="cp-q" type="search" autoComplete="off" placeholder="Gõ tên xe, vd: vision" ref={qRef} value={pick.q} onChange={(e) => setPick({ ...pick, q: e.target.value })} /></div>
                  <div className="chips" role="group" aria-label="Lọc theo hãng">{['', ...(d.brands as string[])].map((b) => <button className="chip" type="button" key={b} aria-pressed={pick.brand === b} data-brand={b} onClick={() => { setPick({ ...pick, brand: b }); qRef.current?.focus(); }}>{b || 'Mọi hãng'}</button>)}</div>
                  <ul className="cp-pick__list" id="cp-list" ref={listRef}>{pick.open && <>
                    {items.map(([slug, c]) => <li key={slug}><button className="cp-pick__item" type="button" onClick={() => addCar(slug)}>{c.name}<span>{toInput(c.l100)} L/100 km{c.price ? ` · từ ${formatSo(c.price / 1e6, 2)} tr` : ''}{c.stopped ? ' · ngừng bán' : ''}</span></button></li>)}
                    {!items.length && <li className="cp-pick__empty">Không thấy xe khớp. Chọn "Xe khác" để tự nhập.</li>}
                    <li><button className="cp-pick__item" type="button" onClick={() => addCar(CUSTOM)}>Xe khác<span>tự nhập mức ăn xăng</span></button></li>
                  </>}</ul>
                </div>
              </div>
            </div>
            <p className="t-small muted cp-full" data-r="full" hidden={cars.length < MAX_CARS}>Đã đủ {MAX_CARS} xe. Bỏ bớt một xe (nút ×) để thêm xe khác.</p>
          </section>

          <section className="cp-sec" id="ket-qua" aria-labelledby="cp-3">
            <p className="cp-error" data-r="error" role="status" hidden={allOk}>Sửa các ô đang báo lỗi để xem đủ kết quả.</p>
            <div className="table-wrap" aria-live="polite">
              <table className="table cp-table" id="cp-table">
                <thead><tr><th scope="col">Khoản</th>{table.head.map((h, i) => <th scope="col" className={`is-num cp-col${h.best ? ' is-best' : ''}`} key={i}>{h.name}<span className="cp-tag">{h.tag}</span></th>)}</tr></thead>
                <tbody>{table.rows.map((r) => <tr className={`cp-row--${r.key}${r.total ? ' cp-total' : ''}${r.muted ? ' cp-muted' : ''}`} data-row={r.key} key={r.key}><th scope="row">{r.label}</th>{r.cells.map((c, i) => <td className={`is-num${c.best ? ' is-best' : ''}`} key={i}><span className="cp-v">{c.text}</span>{c.share && <Bar width={c.share} />}{r.key === 'nhot' && oilCell(cars[i], i)}</td>)}</tr>)}</tbody>
                <caption><SrcFold>Xăng = km/tháng × L/100 km ÷ 100 × giá xăng. Mức ăn xăng: số hãng công bố; thực tế thường khác.{d.fuelExample ? ' Giá xăng mặc định là số ví dụ, hãy sửa theo giá gần bạn.' : ` Giá xăng mặc định: ${d.fuelNote}.`} Không tính tiền mua xe, lăn bánh.</SrcFold></caption>
              </table>
            </div>
            <div className="alert alert--warning" data-r="warn" hidden={!warn}>
              <WarnIcon />
              <p data-r="warn-text">{warn}</p>
            </div>
            <div className="btn-row">
              <button className="btn btn--secondary" type="button" id="chia-se" onClick={copy}>Chép link kết quả</button>
              <button className="btn btn--ghost" type="button" id="dat-lai" onClick={reset}>Đặt lại</button>
              <a className="btn btn--ghost" href={known.length >= 2 ? `/so-sanh-xe?a=${known[0].slug}&b=${known[1].slug}` : '/so-sanh-xe'} id="ss-link">So thông số, giá lăn bánh</a>
            </div>
            <p className="t-small muted" id="chia-se-tb" role="status">{msg}</p>
          </section>
        </div>
      </form>

      <section className="cp-faq" aria-labelledby="cp-faq-h">
        <h2 id="cp-faq-h">Câu hỏi thường gặp</h2>
        <div className="accordion">
          {(d.faq as { q: string; a: string }[]).map((x) => <details className="accordion__item" key={x.q}><summary>{x.q}</summary><div className="accordion__body"><p>{x.a}</p></div></details>)}
        </div>
      </section>
    </div>
  );
}
