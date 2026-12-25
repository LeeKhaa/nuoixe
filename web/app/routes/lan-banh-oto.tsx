// /gia-lan-banh-o-to: chọn mẫu ô tô, phiên bản, nơi đăng ký, số chỗ → giá lăn bánh (cùng model với lúc build).
// Mở từ link có sẵn lựa chọn (?xe=toyota-vios&ban=0&kv=tinh-khac&cho=tu6&tb=0.12); đổi lựa chọn thì ghi lại vào địa chỉ.
import { useEffect, useState } from 'react';
import type { Route } from './+types/lan-banh-oto';
import type { ViewData } from '../types/page';
import { oto } from '../lib/legacy';
import { XeKind } from '../components/ui/XeKind';
import { rollOnOto, ratePct } from '../../../app/models/lanbanh-oto.model.js';
import { formatVND } from '../../../app/models/so.js';

type Car = { name: string; banTai: boolean; cho: 'duoi6' | 'tu6'; versions: { name: string; price: number; dien: boolean }[] };
type Rule = { label: string; rule: string; sources: { name: string; url: string; date: string }[] };
type St = { xe: string; ban: number; kv: string; cho: 'duoi6' | 'tu6'; tb: number | null };

export const loader = () => {
  const { clientJson, ...d } = oto.lanBanh().data as ViewData;
  return { ...d, lb: JSON.parse(clientJson) } as ViewData;
};

export function OtoFeeNote({ rules, note }: { rules: Rule[]; note: string }) {
  return (
    <details className="tk-note">
      <summary>Chưa gồm chênh giá đại lý · Nguồn và cách tính</summary>
      <p>{note}</p>
      <ul>{rules.map((r) => <li key={r.label}>{r.label}: {r.rule} Nguồn: {r.sources.map((s, i) => <span key={s.url}>{i > 0 && '; '}<a href={s.url} rel="noopener" target="_blank">{s.name}</a> (tra {s.date})</span>)}.</li>)}</ul>
    </details>
  );
}

export default function LanBanhOto({ loaderData: d }: Route.ComponentProps) {
  const D = d.lb as { fees: any; cars: Record<string, Car> }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const f = D.fees;
  const groups = d.groups as { brand: string; cars: { slug: string; label: string }[] }[];
  const areas = d.areas as { value: string; label: string }[];
  const rates = d.rates as { value: number; label: string }[];
  const [st, setSt] = useState<St>({ xe: d.def.xe, ban: 0, kv: d.def.area, cho: D.cars[d.def.xe].cho, tb: null });
  const [active, setActive] = useState(false); // đã có lựa chọn của người dùng → địa chỉ mang theo lựa chọn

  useEffect(() => {
    if (!location.search) return;
    const p = new URLSearchParams(location.search);
    const xe = D.cars[p.get('xe')!] ? p.get('xe')! : st.xe;
    const ban = D.cars[xe].versions[Number(p.get('ban'))] ? Number(p.get('ban')) : 0;
    const tb = rates.some((r) => String(r.value) === p.get('tb')) ? Number(p.get('tb')) : null;
    setSt({ xe, ban, kv: f.areas[p.get('kv')!] ? p.get('kv')! : st.kv, cho: p.get('cho') === 'tu6' || p.get('cho') === 'duoi6' ? p.get('cho') as St['cho'] : D.cars[xe].cho, tb });
    setActive(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!active) return;
    const q: Record<string, string> = { xe: st.xe, ban: String(st.ban), kv: st.kv, cho: st.cho };
    if (st.tb != null) q.tb = String(st.tb);
    history.replaceState(null, '', `?${new URLSearchParams(q)}`);
  }, [st, active]);
  const pick = (n: Partial<St>) => { setActive(true); setSt({ ...st, ...n }); };

  const car = D.cars[st.xe], v = car.versions[st.ban];
  const rate = st.tb ?? f.areas[st.kv].truocBa;
  const opts = (x: Car['versions'][number], kv: string) => ({ area: kv, rate: kv === st.kv ? rate : undefined, banTai: car.banTai, dien: x.dien, cho: st.cho });
  const r = rollOnOto(v.price, opts(v, st.kv), f);
  const label: Record<string, string> = {
    truocBa: `Lệ phí trước bạ (${ratePct(r.items[0].rate)})`, bienSo: 'Biển số', duongBo: 'Phí đường bộ 12 tháng',
    baoHiem: 'Bảo hiểm bắt buộc 1 năm (gồm VAT)', dangKiem: 'Đăng kiểm xe mới (chưa VAT dịch vụ)',
  };
  const tag = v.dien ? 'Xe điện chạy pin: trước bạ 0%' : car.banTai ? 'Bán tải: trước bạ 60% mức xe con' : '';

  return (
    <div className="container tool-page">
      <h1 className="pg-h1">Giá lăn bánh ô tô</h1>
      <XeKind current="o-to" page="lan-banh" />

      <div className="tk-grid">
        <form id="lan-banh" className="tk-form" noValidate onSubmit={(e) => e.preventDefault()}>
          <div className="field">
            <label className="field__label" htmlFor="xe">Mẫu xe</label>
            <select className="select" id="xe" name="xe" value={st.xe} onChange={(e) => pick({ xe: e.target.value, ban: 0, cho: D.cars[e.target.value].cho })}>{groups.map((g) => <optgroup label={g.brand} key={g.brand}>{g.cars.map((c) => <option value={c.slug} key={c.slug}>{c.label}</option>)}</optgroup>)}</select>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="ban">Phiên bản</label>
            <select className="select" id="ban" name="ban" value={st.ban} onChange={(e) => pick({ ban: Number(e.target.value) })}>{car.versions.map((x, i) => <option value={i} key={i}>{x.name} · {formatVND(x.price)}</option>)}</select>
          </div>
          <fieldset className="tk-set">
            <legend className="field__label">Nơi đăng ký</legend>
            <div className="chips">{areas.map((a) => <button className="chip" type="button" key={a.value} aria-pressed={st.kv === a.value} onClick={() => pick({ kv: a.value, tb: null })}>{a.label}</button>)}</div>
          </fieldset>
          {!v.dien && <div className="field">
            <label className="field__label" htmlFor="tb">Mức trước bạ xe con của tỉnh</label>
            <select className="select" id="tb" name="tb" value={rate} onChange={(e) => pick({ tb: Number(e.target.value) })}>{rates.map((x) => <option value={x.value} key={x.value}>{x.label}{x.value === f.areas[st.kv].truocBa ? ` (${f.areas[st.kv].label})` : ''}</option>)}</select>
            <p className="field__hint">Mức chung 10%, mỗi tỉnh được tăng đến 15%. Tỉnh bạn thu khác thì chọn lại.{car.banTai && ' Bán tải nộp 60% mức này.'}</p>
          </div>}
          {!car.banTai && <fieldset className="tk-set">
            <legend className="field__label">Số chỗ ngồi</legend>
            <div className="chips">{([['duoi6', 'Dưới 6 chỗ'], ['tu6', '6–9 chỗ']] as const).map(([k, t]) => <button className="chip" type="button" key={k} aria-pressed={st.cho === k} onClick={() => pick({ cho: k })}>{t}</button>)}</div>
          </fieldset>}
        </form>

        <div className="tk-col" id="ket-qua">
          <section className="tk-card" aria-labelledby="lb-name">
            <div className="tk-card__h"><h2 id="lb-name"><a href={`/o-to/${st.xe}`}>{car.name} {v.name}</a></h2><span className="badge badge--neutral">{f.areas[st.kv].label}</span></div>
            <div className="tk-big"><small>Giá lăn bánh ước tính</small><strong aria-live="polite">{formatVND(r.total)}</strong></div>
            <dl className="tk-rows">
              <div><dt>Giá niêm yết</dt><dd>{formatVND(v.price)}</dd></div>
              {r.items.map((i) => <div key={i.key}><dt>{label[i.key]}</dt><dd>{i.cost == null ? 'Chưa tính' : formatVND(i.cost)}</dd></div>)}
            </dl>
            {tag && <p className="t-small muted">{tag}.</p>}
            {r.missing.length > 0 && <p className="t-small muted">Bán tải đăng ký là xe tải: phí đường bộ, đăng kiểm tính theo khối lượng xe, web chưa có nguồn nên chưa cộng vào tổng.</p>}
            <OtoFeeNote rules={d.feeRules} note={d.note} />
          </section>

          <section className="tk-card" aria-labelledby="lb-all">
            <div className="tk-card__h"><h2 id="lb-all">Mọi phiên bản</h2></div>
            <div className="table-wrap"><table className="table">
              <caption className="visually-hidden">Giá lăn bánh từng phiên bản theo nơi đăng ký</caption>
              <thead><tr><th scope="col">Phiên bản</th>{areas.map((a) => <th scope="col" className="is-num" key={a.value}>{a.label}</th>)}</tr></thead>
              <tbody>{car.versions.map((x, i) => <tr key={i}><th scope="row">{x.name}</th>{areas.map((a) => <td className="is-num" key={a.value}>{formatVND(rollOnOto(x.price, opts(x, a.value), f).total)}</td>)}</tr>)}</tbody>
            </table></div>
          </section>
          <p className="t-small muted">Chưa tính lăn bánh cho: {d.skipped}. Thuế phí tra ngày {d.dataDate}.</p>
          <p className="tk-links"><a href={`/o-to/${st.xe}`}>Giá {car.name} từng phiên bản</a><a href="/o-to">Bảng giá ô tô</a></p>
        </div>
      </div>
    </div>
  );
}
