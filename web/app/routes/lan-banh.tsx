// /gia-lan-banh: chọn mẫu xe, phiên bản, nơi đăng ký → giá lăn bánh (cùng model với lúc build).
// Mở từ link có sẵn lựa chọn (?xe=vision&ban=0&kv=kv2); đổi lựa chọn thì ghi lại vào địa chỉ.
import { useEffect, useState } from 'react';
import type { Route } from './+types/lan-banh';
import type { ViewData } from '../types/page';
import { congcu } from '../lib/legacy';
import { FeeNote } from './lan-banh-xe';
import { XeKind } from '../components/ui/XeKind';
import { rollOn, plateTier } from '../../../app/models/lanbanh.model.js';
import { formatVND, formatSo } from '../../../app/models/so.js';

type Car = { name: string; versions: { name: string; price: number }[] };

export const loader = () => {
  const { clientJson, ...d } = congcu.giaLanBanh().data as ViewData;
  return { ...d, lb: JSON.parse(clientJson) } as ViewData;
};

export default function LanBanh({ loaderData: d }: Route.ComponentProps) {
  const D = d.lb as { fees: any; cars: Record<string, Car> }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const f = D.fees;
  const groups = d.cars as { brand: string; cars: { slug: string; label: string; selected: boolean }[] }[];
  const areas = d.areas as { value: string; label: string; on: boolean }[];
  const [st, setSt] = useState({ xe: groups.flatMap((g) => g.cars).find((c) => c.selected)!.slug, ban: 0, kv: areas.find((a) => a.on)?.value || 'kv1' });
  const [active, setActive] = useState(false); // đã có lựa chọn của người dùng → link mang theo xe

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (!location.search) return;
    const xe = D.cars[p.get('xe')!] ? p.get('xe')! : st.xe;
    const ban = D.cars[xe].versions[Number(p.get('ban'))] ? Number(p.get('ban')) : 0;
    setSt({ xe, ban, kv: f.bienSo.areas[p.get('kv')!] ? p.get('kv')! : st.kv });
    setActive(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (active) history.replaceState(null, '', `?${new URLSearchParams({ xe: st.xe, ban: String(st.ban), kv: st.kv })}`);
  }, [st, active]);
  const pick = (n: Partial<typeof st>) => { setActive(true); setSt({ ...st, ...n }); };

  const car = D.cars[st.xe], v = car.versions[st.ban];
  const r = rollOn(v.price, st.kv, f), tier = plateTier(v.price, st.kv, f).label;
  const rows: [string, number][] = [['Giá đề xuất của hãng', v.price], [`Lệ phí trước bạ (${formatSo(f.truocBa.rate * 100)}%)`, r.items[0].cost], [`Biển số${tier ? ` (${tier})` : ''}`, r.items[1].cost], ['Bảo hiểm bắt buộc 1 năm', r.items[2].cost]];

  return (
    <div className="container tool-page">
      <h1 className="pg-h1">Giá lăn bánh xe máy</h1>
      <XeKind current="xe-may" page="lan-banh" />

      <div className="tk-grid">
        <form id="lan-banh" className="tk-form" noValidate onSubmit={(e) => e.preventDefault()}>
          <div className="field">
            <label className="field__label" htmlFor="xe">Mẫu xe</label>
            <select className="select" id="xe" name="xe" value={st.xe} onChange={(e) => pick({ xe: e.target.value, ban: 0 })}>{groups.map((g) => <optgroup label={g.brand} key={g.brand}>{g.cars.map((c) => <option value={c.slug} key={c.slug}>{c.label}</option>)}</optgroup>)}</select>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="ban">Phiên bản</label>
            <select className="select" id="ban" name="ban" value={st.ban} onChange={(e) => pick({ ban: Number(e.target.value) })}>{car.versions.map((x, i) => <option value={i} key={i}>{x.name} · {formatVND(x.price)}</option>)}</select>
          </div>
          <fieldset className="tk-set">
            <legend className="field__label">Nơi đăng ký</legend>
            <div className="chips" data-group="kv">{areas.map((a) => <button className="chip" type="button" key={a.value} data-v={a.value} aria-pressed={st.kv === a.value} onClick={() => pick({ kv: a.value })}>{a.label}</button>)}</div>
          </fieldset>
        </form>

        <div className="tk-col" id="ket-qua">
          <section className="tk-card" aria-labelledby="lb-name">
            <div className="tk-card__h"><h2 id="lb-name"><a href={`/xe/${st.xe}`} data-r="link"><span data-r="name">{car.name}</span> <span data-r="version">{v.name}</span></a></h2><span className="badge badge--neutral" data-r="area">{f.bienSo.areas[st.kv].label}</span></div>
            <div className="tk-big"><small>Giá lăn bánh ước tính</small><strong data-r="total" aria-live="polite">{formatVND(r.total)}</strong></div>
            <dl className="tk-rows" data-r="rows">{rows.map(([l, n]) => <div key={l}><dt>{l}</dt><dd>{formatVND(n)}</dd></div>)}</dl>
            <FeeNote rules={d.feeRules} />
          </section>

          <section className="tk-card" aria-labelledby="lb-all">
            <div className="tk-card__h"><h2 id="lb-all">Mọi phiên bản</h2></div>
            <div className="table-wrap"><table className="table">
              <caption className="visually-hidden">Giá lăn bánh từng phiên bản theo nơi đăng ký</caption>
              <thead><tr><th scope="col">Phiên bản</th><th scope="col" className="is-num">HN, TP.HCM</th><th scope="col" className="is-num">Tỉnh khác</th></tr></thead>
              <tbody data-r="table">{car.versions.map((x, i) => <tr key={i}><th scope="row">{x.name}</th><td className="is-num">{formatVND(rollOn(x.price, 'kv1', f).total)}</td><td className="is-num">{formatVND(rollOn(x.price, 'kv2', f).total)}</td></tr>)}</tbody>
            </table></div>
          </section>
          <p className="tk-links"><a href={active ? `/tra-gop-xe-may?xe=${st.xe}.${st.ban}&gia=${v.price}` : '/tra-gop-xe-may'} data-r="loan">Tính trả góp xe này</a><a href={active ? `/chi-phi-nuoi-xe?xe=${st.xe}` : '/chi-phi-nuoi-xe'} data-r="cost">Chi phí nuôi mỗi tháng</a></p>
        </div>
      </div>
    </div>
  );
}
