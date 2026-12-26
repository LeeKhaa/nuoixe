// Bộ lọc tìm xe theo nhu cầu, chung cho /tim-xe (xe máy) và /tim-o-to (ô tô). Công thức ở app/models/timxe.model.js.
// Lựa chọn khác mặc định được giữ trong địa chỉ (?tu=30&den=45&hang=Honda,Yamaha) để gửi link cho người khác.
import { useEffect, useState, type ReactNode } from 'react';
import { BudgetRange } from './BudgetRange';
import { find, oldBudget, YEARS } from '../../../../app/models/timxe.model.js';
import { formatVND, formatSo, formatTr, formatGia } from '../../../../app/models/so.js';

type Group = { id: string; legend: string; multi?: boolean; more?: boolean; options: { value: string; label: string }[] };
type State = Record<string, string | string[]>;
type Car = { slug: string; name: string; href: string; version: string; fuel: string | null; use: number | null; udc?: boolean; electric?: boolean; rollon: number; fuelMonth: number | null; total: number | null; power: number | null; why: string[]; lack: string[] };
export type FinderData = { groups: Group[]; def: State; stops: string[]; cars: unknown[]; ctx: { kind: 'xe-may' | 'o-to' } & Record<string, unknown> };

const PRICE = ['tu', 'den'];
const TOP = 5, STEP = 10;
const FUEL: Record<string, string> = { dien: 'Điện', hybrid: 'Hybrid', dau: 'Dầu' };
const SORT: Record<string, string> = { tong: `xếp theo tổng chi phí ${YEARS} năm`, xang: 'xếp theo tiền xăng, điện mỗi tháng', may: 'xếp theo công suất máy' };
const sameVal = (a: unknown, b: unknown) => String(a) === String(b);

export function Finder({ data, children }: { data: FinderData; children: ReactNode }) {
  const { groups, def, stops, cars, ctx } = data;
  const car = ctx.kind === 'o-to';
  const [st, setSt] = useState<State>(def);
  const [touched, setTouched] = useState(false);
  const [top, setTop] = useState(TOP);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(location.search), n: State = { ...def, ...oldBudget(p.get('budget')) };
    for (const k of PRICE) if (/^(\d+(\.\d+)?)?$/.test(p.get(k) ?? 'x')) n[k] = p.get(k)!;
    for (const g of groups) {
      const v = p.get(g.id), ok = (x: string) => g.options.some((o) => o.value === x);
      if (v === null) continue;
      if (g.multi) n[g.id] = v.split(',').filter(ok);
      else if (ok(v)) n[g.id] = v;
    }
    setSt(n);
    if (groups.some((g) => g.more && !sameVal(n[g.id], def[g.id]))) setMore(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!touched) return;
    // Chờ kéo xong mới ghi: Safari chặn khi đổi địa chỉ quá nhiều lần liền nhau
    const t = setTimeout(() => {
      const q = new URLSearchParams();
      for (const k of [...PRICE, ...groups.map((g) => g.id)]) if (!sameVal(st[k], def[k])) q.set(k, String(st[k]));
      history.replaceState(null, '', q.size ? `?${q}` : location.pathname);
    }, 300);
    return () => clearTimeout(t);
  }, [st, touched]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (n: State) => { setTouched(true); setTop(TOP); setSt({ ...st, ...n }); };
  const pick = (g: Group, v: string) => {
    if (!g.multi) return set({ [g.id]: v });
    const now = st[g.id] as string[];
    set({ [g.id]: now.includes(v) ? now.filter((x) => x !== v) : [...now, v] });
  };
  const extra = groups.filter((g) => g.more);
  const picked = extra.filter((g) => !sameVal(st[g.id], def[g.id])).length;
  const clear = () => set(Object.fromEntries(extra.map((g) => [g.id, def[g.id]])));

  const { list, missing } = find(cars as never, st as never, ctx as never) as unknown as { list: Car[]; missing: Car[] };
  const money = car ? formatGia : (n: number) => `${formatTr(n)} tr`;
  const month = (n: number) => formatVND(Math.round(n / 1000) * 1000);
  const main = (c: Car): [string, string] => (st.uu === 'xang' ? [month(c.fuelMonth!), 'mỗi tháng']
    : st.uu === 'may' ? [`${formatSo(c.power!, car ? 0 : 1)} ${car ? 'mã lực' : 'kW'}`, 'công suất'] : [money(c.total!), `${YEARS} năm`]);
  const pair = list.filter((c) => !c.electric).slice(0, 2);

  const field = (g: Group) => (
    <fieldset className="tk-set" key={g.id}>
      <legend className="field__label">{g.legend}{g.multi && g.options.length > 1 && <span className="tx-multi"> chọn được nhiều</span>}</legend>
      <div className="chips" data-group={g.id}>{g.options.map((o) => (
        <button className="chip" type="button" key={o.value} data-v={o.value} aria-pressed={g.multi ? (st[g.id] as string[]).includes(o.value) : st[g.id] === o.value} onClick={() => pick(g, o.value)}>{o.label}</button>
      ))}</div>
    </fieldset>
  );

  return (
    <div className="tk-grid">
      <form id="tim-xe" className="tk-form tx-form" noValidate onSubmit={(e) => e.preventDefault()}>
        <BudgetRange from={st.tu as string} to={st.den as string} stops={stops} onChange={(tu, den) => set({ tu, den })} />
        {groups.filter((g) => !g.more).map(field)}
        <details className="tx-more" open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
          <summary>Thêm nhu cầu{picked > 0 && <span className="badge badge--neutral">đang chọn {picked}</span>}</summary>
          <div className="tx-more__in">
            {extra.map(field)}
            {picked > 0 && <button className="btn btn--secondary btn--sm" type="button" onClick={clear}>Bỏ các nhu cầu thêm</button>}
          </div>
        </details>
      </form>

      <section className="tk-card" id="ket-qua" aria-labelledby="tx-title">
        <div className="tk-card__h"><h2 id="tx-title" aria-live="polite"><span data-r="count" data-bar="Số xe">{list.length} xe</span> hợp với bạn</h2><span className="t-small muted">{SORT[st.uu as string]}</span></div>
        {list.length > 0 && <ol className="tk-cars" data-r="list">{list.slice(0, top).map((c, i) => {
          const [big, unit] = main(c);
          return (
            <li className={`tk-car${i ? '' : ' is-top'}`} key={c.slug}>
              <span className="tk-rank">{i + 1}</span>
              <span className="tk-car__main">
                <a href={c.href} data-bar={i ? undefined : 'Hợp nhất'}>{c.name}</a>
                {c.fuel && FUEL[c.fuel] && <span className="badge badge--neutral">{FUEL[c.fuel]}</span>}
                {c.udc && <span className="badge badge--neutral">đo cách mới</span>}
                {c.version && <span className="tk-car__meta">Bản {c.version}</span>}
                <span className="tk-car__meta">Lăn bánh {money(c.rollon)}{c.fuelMonth != null && ` · ${c.fuel === 'dien' ? 'sạc' : c.fuel === 'dau' ? 'dầu' : 'xăng'} ${month(c.fuelMonth)}/tháng · ${formatSo(c.use!, c.fuel === 'dien' ? 1 : 2)} ${c.fuel === 'dien' ? 'kWh' : 'L'}/100 km`}</span>
                {c.why.length > 0 && <span className="tk-car__meta tx-why">Hợp vì: {c.why.join(', ')}</span>}
              </span>
              <span className="tk-sum"><b>{big}</b><span>{unit}</span></span>
            </li>
          );
        })}</ol>}
        {list.length > top && <p className="tk-next"><button className="btn btn--secondary btn--sm" type="button" onClick={() => setTop(top + STEP)}>Xem thêm {Math.min(STEP, list.length - top)} xe</button></p>}
        {pair.length === 2 && <p className="tk-next"><a className="btn btn--secondary btn--sm" href={`${car ? '/so-sanh-o-to' : '/so-sanh-xe'}?a=${pair[0].slug}&b=${pair[1].slug}`}>So sánh {pair[0].name} và {pair[1].name} →</a></p>}
        <p className="tk-empty" data-r="empty" hidden={list.length > 0}>{missing.length ? 'Chưa có xe nào đủ số liệu để khẳng định là hợp. Xem các xe thiếu số liệu bên dưới, hoặc bỏ bớt nhu cầu.' : 'Chưa có xe nào đạt đủ các nhu cầu này. Thử đổi ngân sách hoặc bỏ bớt nhu cầu.'}</p>
        {missing.length > 0 && <details className="tk-note tx-lack" key={list.length ? 'co' : 'khong'} open={!list.length}>
          <summary>{missing.length} xe có thể hợp nhưng thiếu số liệu</summary>
          <ul>{missing.map((c) => <li key={c.slug}><a href={c.href}>{c.name}{c.version && ` ${c.version}`}</a>: lăn bánh {money(c.rollon)}, chưa có {c.lack.join(', ')}</li>)}</ul>
        </details>}
        <details className="tk-note">
          <summary>Cách xếp · Nguồn</summary>
          {children}
        </details>
      </section>
    </div>
  );
}
