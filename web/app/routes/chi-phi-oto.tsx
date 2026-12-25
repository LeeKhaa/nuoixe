// /chi-phi-nuoi-o-to: chi phí nuôi ô tô mỗi tháng. Mức ăn xăng, giá xăng, phí bắt buộc điền sẵn (có nguồn);
// gửi xe, bảo dưỡng, thân vỏ do người dùng nhập. Lựa chọn giữ trong địa chỉ.
import { useEffect, useState } from 'react';
import type { Route } from './+types/chi-phi-oto';
import type { PageData } from '../types/page';
import { otoTools } from '../lib/legacy';
import { XeKind } from '../components/ui/XeKind';
import { CarPick } from '../components/oto/CarPick';
import { NumField, check, type NumDef } from '../components/oto/NumField';
import { FeeNote, type Rule } from '../components/oto/FeeNote';
import type { Group } from '../components/oto/types';
import { FIELDS as F, carCost } from '../../../app/models/chiphi-oto.model.js';
import { formatVND, toInput } from '../../../app/models/so.js';

type Car = { name: string; dien: boolean; dau: boolean; cho: string; use: number | null };
type Data = PageData & { groups: Group[]; cars: Record<string, Car>; def: { xe: string; km: number; fuel: number; home: number }; fuelNote: string; feeRules: Rule[]; fees: never; power: never };
type Cost = { items: { key: string; label: string; cost: number | null; note?: string }[]; month: number; year: number; perKm: number };
const FIELDS = F as NumDef[];

export const loader = () => otoTools.chiPhi().data as unknown as Data;

export default function ChiPhiOto({ loaderData: d }: Route.ComponentProps) {
  // Đổi xe thì điền lại mức ăn xăng (điện) và giá nhiên liệu; xe máy dầu: web chưa có giá dầu nên để trống
  const ofCar = (c: Car) => ({ use: c.use === null ? '' : toInput(c.use), fuel: c.dau ? '' : toInput(d.def.fuel) });
  const [xe, setXe] = useState(d.def.xe);
  const [v, setV] = useState<Record<string, string>>(() => ({ ...Object.fromEntries(FIELDS.map((f) => [f.id, ''])), km: toInput(d.def.km), home: toInput(d.def.home), ...ofCar(d.cars[d.def.xe]) }));
  const [active, setActive] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (!p.size) return;
    const x = d.cars[p.get('xe')!] ? p.get('xe')! : d.def.xe;
    setXe(x);
    setV({ ...v, ...ofCar(d.cars[x]), ...Object.fromEntries(FIELDS.filter((f) => p.has(f.param)).map((f) => [f.id, p.get(f.param)!])) });
    setActive(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (active) history.replaceState(null, '', `?${new URLSearchParams({ xe, ...Object.fromEntries(FIELDS.filter((f) => v[f.id]).map((f) => [f.param, v[f.id]])) })}`);
  }, [xe, v, active]);

  const car = d.cars[xe];
  const shown = FIELDS.filter((f) => (car.dien ? f.id !== 'fuel' : f.id !== 'home')).map((f) => {
    if (car.dien && f.id === 'use') return { ...f, label: 'Mức tiêu thụ điện', unit: 'kWh/100 km' };
    return car.dau && !car.dien ? { ...f, label: f.label.replace('xăng', 'dầu') } : f;
  });
  const got = Object.fromEntries(shown.map((f) => [f.id, check(f, v[f.id])]));
  const ok = Object.values(got).every((g) => !g.error);
  const r = ok ? carCost(Object.fromEntries(shown.map((f) => [f.id, got[f.id].value])) as never, car as never, d.fees, d.power) as Cost : null;
  const hints: Record<string, string | undefined> = {
    use: car.use === null ? 'Nguồn chưa có số của mẫu này, xem sổ tay xe.' : car.dien ? 'Dung lượng pin chia tầm hoạt động hãng công bố.' : 'Đường hỗn hợp, hãng công bố.',
    fuel: car.dau ? 'Web chưa có giá dầu, nhập giá ở cây xăng.' : d.fuelNote,
  };
  const field = (f: NumDef) => <NumField key={f.id} f={f} value={v[f.id]} error={got[f.id].error} hint={hints[f.id]} onChange={(x) => { setActive(true); setV({ ...v, [f.id]: x }); }} />;
  const own = ['parking', 'toll', 'wash', 'service', 'hull'];

  return (
    <div className="container tool-page oto-page">
      <h1 className="pg-h1">Chi phí nuôi ô tô</h1>
      <XeKind current="o-to" page="chi-phi" />

      <div className="tk-grid">
        <form className="tk-form" noValidate onSubmit={(e) => e.preventDefault()}>
          <CarPick id="xe" label="Mẫu xe" groups={d.groups} value={xe} onChange={(x) => { setActive(true); setXe(x); setV({ ...v, ...ofCar(d.cars[x]) }); }} />
          {shown.filter((f) => !own.includes(f.id)).map(field)}
          <h2 className="t-h3 oto-own">Khoản bạn tự nhập</h2>
          {shown.filter((f) => own.includes(f.id)).map(field)}
        </form>

        <div className="tk-col" id="ket-qua">
          {!r ? <p className="tk-card tk-empty">Nhập đủ các ô báo đỏ để xem kết quả.</p> : <section className="tk-card" aria-labelledby="cp-name">
            <div className="tk-card__h"><h2 id="cp-name"><a href={`/o-to/${xe}`}>{car.name}</a></h2></div>
            <div className="tk-big"><small>Chi phí mỗi tháng</small><strong aria-live="polite">{formatVND(r.month)}</strong></div>
            <dl className="tk-rows">
              {r.items.map((i) => <div key={i.key}><dt>{i.label}{i.note && <span className="muted"> · {i.note}</span>}</dt><dd>{i.cost === null ? 'Chưa nhập' : formatVND(i.cost)}</dd></div>)}
              <div className="is-total"><dt>Mỗi năm</dt><dd>{formatVND(r.year)}</dd></div>
              <div><dt>Mỗi km</dt><dd>{formatVND(r.perKm)}</dd></div>
            </dl>
            <FeeNote rules={d.feeRules} />
          </section>}
          <p className="tk-links"><a href={`/gia-lan-banh-o-to?xe=${xe}`}>Giá lăn bánh {car.name}</a><a href={`/tra-gop-o-to?xe=${xe}`}>Tính trả góp</a></p>
        </div>
      </div>
    </div>
  );
}
