// /tra-gop-o-to: vay ngân hàng mua ô tô. Chọn xe, tỉ lệ trả trước, thời hạn, lãi ưu đãi và lãi sau ưu đãi →
// tiền trả mỗi tháng, tổng lãi, tiền cần có lúc nhận xe (trả trước + thuế phí). Lựa chọn giữ trong địa chỉ.
import { useEffect, useState } from 'react';
import type { Route } from './+types/tra-gop-oto';
import type { PageData } from '../types/page';
import { otoTools } from '../lib/legacy';
import { XeKind } from '../components/ui/XeKind';
import { CarPick } from '../components/oto/CarPick';
import { NumField, check, type NumDef } from '../components/oto/NumField';
import type { Area, Group } from '../components/oto/types';
import { FIELDS as F, carLoan, byYear } from '../../../app/models/tragop-oto.model.js';
import { rollOnOto } from '../../../app/models/lanbanh-oto.model.js';
import { formatVND, toInput } from '../../../app/models/so.js';

type Car = { name: string; banTai: boolean; cho: 'duoi6' | 'tu6'; skip: boolean; versions: { name: string; price: number; dien: boolean }[] };
type Kind = 'goc-deu' | 'tra-deu';
type Data = PageData & { groups: Group[]; areas: Area[]; fees: never; cars: Record<string, Car>; def: { xe: string; area: string; kind: Kind } & Record<string, number | string> };
type Year = { year: number; principal: number; interest: number; payment: number; balance: number; from: number; to: number };
const FIELDS = F as NumDef[];
const KINDS: [Kind, string][] = [['goc-deu', 'Gốc đều, tiền trả giảm dần'], ['tra-deu', 'Mỗi tháng trả bằng nhau']];

export const loader = () => otoTools.traGop().data as unknown as Data;

export default function TraGopOto({ loaderData: d }: Route.ComponentProps) {
  const start = (xe: string, ban = 0): Record<string, string> => ({ ...Object.fromEntries(FIELDS.map((f) => [f.id, toInput(d.def[f.id] as number)])), price: toInput(d.cars[xe].versions[ban].price) });
  const [st, setSt] = useState({ xe: d.def.xe, ban: 0, kv: d.def.area, kind: d.def.kind });
  const [v, setV] = useState(() => start(d.def.xe));
  const [active, setActive] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (!p.size) return;
    const xe = d.cars[p.get('xe')!] ? p.get('xe')! : d.def.xe;
    const ban = d.cars[xe].versions[Number(p.get('ban'))] ? Number(p.get('ban')) : 0;
    setSt({ xe, ban, kv: d.areas.some((a) => a.value === p.get('kv')) ? p.get('kv')! : d.def.area, kind: p.get('kieu') === 'tra-deu' ? 'tra-deu' : 'goc-deu' });
    setV({ ...start(xe, ban), ...Object.fromEntries(FIELDS.filter((f) => p.has(f.param)).map((f) => [f.id, p.get(f.param)!])) });
    setActive(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (active) history.replaceState(null, '', `?${new URLSearchParams({ xe: st.xe, ban: String(st.ban), kv: st.kv, kieu: st.kind, ...Object.fromEntries(FIELDS.map((f) => [f.param, v[f.id]])) })}`);
  }, [st, v, active]);
  const pick = (n: Partial<typeof st>) => {
    setActive(true);
    const next = { ...st, ...n };
    setSt(next);
    if (n.xe !== undefined || n.ban !== undefined) setV({ ...v, price: toInput(d.cars[next.xe].versions[next.ban].price) });
  };

  const car = d.cars[st.xe], ver = car.versions[st.ban];
  const got = Object.fromEntries(FIELDS.map((f) => [f.id, check(f, v[f.id])]));
  const num = (id: string) => got[id].value as number;
  const ok = Object.values(got).every((g) => !g.error);
  const months = ok ? num('years') * 12 : 0;
  const r = ok ? carLoan({ price: num('price'), down: num('down') / 100, months, rate1: num('rate1') / 100, months1: Math.min(num('months1'), months), rate2: num('rate2') / 100, kind: st.kind }) : null;
  const extra = !ok || car.skip ? null : rollOnOto(num('price'), { area: st.kv, banTai: car.banTai, dien: ver.dien, cho: car.cho }, d.fees).extra as number;
  const field = (id: string, hint?: string) => <NumField f={FIELDS.find((f) => f.id === id)!} value={v[id]} error={got[id].error} hint={hint} onChange={(x) => { setActive(true); setV({ ...v, [id]: x }); }} />;

  return (
    <div className="container tool-page oto-page">
      <h1 className="pg-h1">Trả góp ô tô</h1>
      <XeKind current="o-to" page="tra-gop" />

      <div className="tk-grid">
        <form className="tk-form" noValidate onSubmit={(e) => e.preventDefault()}>
          <CarPick id="xe" label="Mẫu xe" groups={d.groups} value={st.xe} onChange={(xe) => pick({ xe, ban: 0 })} />
          <div className="field">
            <label className="field__label" htmlFor="ban">Phiên bản</label>
            <select className="select" id="ban" value={st.ban} onChange={(e) => pick({ ban: Number(e.target.value) })}>{car.versions.map((x, i) => <option value={i} key={i}>{x.name} · {formatVND(x.price)}</option>)}</select>
          </div>
          {field('price')}
          <div className="oto-two">{field('down')}{field('years')}</div>
          <div className="oto-two">{field('rate1')}{field('months1')}</div>
          {field('rate2', 'Các mức lãi là số ví dụ, nhập theo báo giá của ngân hàng.')}
          <fieldset className="tk-set">
            <legend className="field__label">Cách trả</legend>
            <div className="chips">{KINDS.map(([k, t]) => <button className="chip" type="button" key={k} aria-pressed={st.kind === k} onClick={() => pick({ kind: k })}>{t}</button>)}</div>
          </fieldset>
          <fieldset className="tk-set">
            <legend className="field__label">Nơi đăng ký</legend>
            <div className="chips">{d.areas.map((a) => <button className="chip" type="button" key={a.value} aria-pressed={st.kv === a.value} onClick={() => pick({ kv: a.value })}>{a.label}</button>)}</div>
          </fieldset>
        </form>

        <div className="tk-col" id="ket-qua">
          {!r ? <p className="tk-card tk-empty">Kiểm lại ô báo đỏ để xem kết quả.</p> : <>
            <section className="tk-card" aria-labelledby="tg-name">
              <div className="tk-card__h"><h2 id="tg-name"><a href={`/o-to/${st.xe}`}>{car.name} {ver.name}</a></h2></div>
              <div className="tk-big"><small>{st.kind === 'tra-deu' ? 'Trả mỗi tháng (thời gian ưu đãi)' : 'Tháng đầu trả'}</small><strong aria-live="polite">{formatVND(r.first)}</strong></div>
              <dl className="tk-rows">
                {r.afterPromo !== null && <div><dt>Tháng đầu sau ưu đãi</dt><dd>{formatVND(r.afterPromo)}</dd></div>}
                <div><dt>Tháng trả nhiều nhất</dt><dd>{formatVND(r.max)}</dd></div>
                <div><dt>Tiền vay</dt><dd>{formatVND(r.loan)}</dd></div>
                <div><dt>Tổng lãi</dt><dd>{formatVND(r.interest)}</dd></div>
              </dl>
            </section>
            <section className="tk-card" aria-labelledby="tg-can">
              <div className="tk-card__h"><h2 id="tg-can">Tiền cần có lúc nhận xe</h2></div>
              <dl className="tk-rows">
                <div><dt>Trả trước</dt><dd>{formatVND(r.downPay)}</dd></div>
                <div><dt>Trước bạ, biển số, bảo hiểm, phí</dt><dd>{extra === null ? 'Chưa tính' : formatVND(extra)}</dd></div>
                <div className="is-total"><dt>Cộng</dt><dd>{formatVND(r.downPay + (extra || 0))}</dd></div>
              </dl>
            </section>
            <section className="tk-card" aria-labelledby="tg-nam">
              <div className="tk-card__h"><h2 id="tg-nam">Trả theo năm</h2></div>
              <div className="table-wrap"><table className="table oto-money">
                <caption className="visually-hidden">Gốc, lãi, dư nợ từng năm</caption>
                <thead><tr><th scope="col">Năm</th><th scope="col" className="is-num">Trả cả năm</th><th scope="col" className="is-num hide-sm">Gốc</th><th scope="col" className="is-num">Lãi</th><th scope="col" className="is-num">Còn nợ</th></tr></thead>
                <tbody>{(byYear(r.rows) as Year[]).map((y) => <tr key={y.year}><th scope="row">{y.year}</th><td className="is-num">{formatVND(y.payment)}</td><td className="is-num hide-sm">{formatVND(y.principal)}</td><td className="is-num">{formatVND(y.interest)}</td><td className="is-num">{formatVND(y.balance)}</td></tr>)}</tbody>
              </table></div>
            </section>
          </>}
          <p className="tk-links"><a href={`/gia-lan-banh-o-to?xe=${st.xe}`}>Giá lăn bánh {car.name}</a><a href={`/chi-phi-nuoi-o-to?xe=${st.xe}`}>Chi phí nuôi xe</a></p>
        </div>
      </div>
    </div>
  );
}
