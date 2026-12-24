// /xe-dien-hay-xe-xang: tiền sạc ở nhà (giá điện bậc thang EVN) so với tiền xăng mỗi tháng. Cùng model với lúc build.
import { useRef, useState } from 'react';
import type { Route } from './+types/xe-dien';
import type { ViewData } from '../types/page';
import { thongtin } from '../lib/legacy';
import { checkNum } from '../lib/form';
import { chargeCost, monthKwh, DAYS } from '../../../app/models/dien.model.js';
import { formatVND, formatSo } from '../../../app/models/so.js';

type Opt = { slug: string; label: string; selected: boolean };
type Src = { url: string; name: string; date?: string };
type ECar = { name: string; whkm: number; price: number | null; src?: Src; range?: string; charge?: string };
type ERow = { slug: string; name: string; price: string; speed: string; range: string; whkm: string; url: string; date: string; specs: [string, string][] };
type GCar = { name: string; l100: number; price: number };
const r1k = (n: number) => Math.round(n / 1000) * 1000;

export const loader = () => {
  const { clientJson, ...d } = thongtin.xeDien().data as ViewData;
  return { ...d, xd: JSON.parse(clientJson) } as ViewData;
};

export default function XeDien({ loaderData: d }: Route.ComponentProps) {
  const D = d.xd;
  const eGroups = d.eCars as { brand: string; cars: Opt[] }[];
  const eCars = eGroups.flatMap((g) => g.cars);
  const eList = d.eList as ERow[];
  const gCars = d.gCars as { brand: string; cars: Opt[] }[];
  const kms = d.kms as { value: number; on: boolean }[];
  const [f, setF] = useState({
    dien: eCars.find((c) => c.selected)!.slug,
    xang: gCars.flatMap((g) => g.cars).find((c) => c.selected)!.slug,
    whkm: '', kwh: '',
  });
  const [km, setKm] = useState(kms.find((k) => k.on)?.value ?? 30);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const own = f.dien === 'tu-nhap';
  const w = checkNum(f.whkm, 5, 200, 'Nhập từ 5 đến 200 Wh/km.');
  const kw = checkNum(f.kwh, 0, 5000, 'Nhập từ 0 đến 5.000 kWh.');
  // Ô lỗi thì giữ kết quả lần tính đúng trước đó (như bản cũ)
  const ok = !(own && !w.value) && kw.value !== undefined;
  const now = { e: (own ? { name: 'Xe điện của bạn', whkm: w.value, price: null } : D.eCars[f.dien]) as ECar, g: D.gCars[f.xang] as GCar, km, home: (kw.value ?? D.dien.defaultKwh) as number };
  const last = useRef(now);
  if (ok) last.current = now;
  const { e, g, home } = last.current, kmR = last.current.km;

  const charge = monthKwh(kmR, e.whkm);
  const c = chargeCost(home, charge, D.dien);
  const litres = kmR * DAYS * g.l100 / 100, gas = litres * D.fuelPrice, save = gas - c.withVat;
  const rows: [string, string][] = [
    [`Tiền điện ${e.name} (${formatSo(charge, 1)} kWh)`, formatVND(r1k(c.withVat))],
    [`Tiền xăng ${g.name} (${formatSo(litres, 1)} lít)`, formatVND(r1k(gas))],
    [`Sau 3 năm, ${save >= 0 ? 'xe điện' : 'xe xăng'} rẻ hơn`, formatVND(Math.round(Math.abs(save) * 36 / 1e5) * 1e5)],
  ];
  if (e.price) rows.push([`Giá xe ${e.name}`, formatVND(e.price)]);
  rows.push([`Giá xe ${g.name}`, formatVND(g.price)]);
  const tier = c.fromTier === c.toTier
    ? `Điện sạc rơi vào bậc ${c.toTier} (${formatSo(D.dien.tiers[c.toTier - 1].price)} đ/kWh chưa VAT).`
    : `Điện sạc rơi vào bậc ${c.fromTier} và bậc ${c.toTier}: nhà vượt sang bậc giá cao hơn khi sạc xe.`;
  const errCls = (bad: string) => `field${bad ? ' field--error' : ''}`;

  return (
    <div className="container tool-page">
      <h1 className="pg-h1">Xe điện hay xe xăng: tiền điện, tiền xăng mỗi tháng</h1>

      <div className="tk-grid">
        <form id="xe-dien" className="tk-form" noValidate onSubmit={(ev) => ev.preventDefault()}>
          <div className="field">
            <label className="field__label" htmlFor="dien">Xe điện</label>
            <select className="select" id="dien" name="dien" value={f.dien} onChange={set('dien')}>{eGroups.map((gr) => <optgroup label={gr.brand} key={gr.brand}>{gr.cars.map((o) => <option value={o.slug} key={o.slug}>{o.label}</option>)}</optgroup>)}<option value="tu-nhap">Xe khác: tự nhập Wh/km</option></select>
          </div>
          <div className={errCls(own ? w.err : '')} data-r="whkm-field" hidden={!own}>
            <label className="field__label" htmlFor="whkm">Mức tiêu thụ điện của xe</label>
            <div className="field__control"><input className="field__input" id="whkm" name="whkm" inputMode="decimal" autoComplete="off" aria-describedby="whkm-err whkm-hint" value={f.whkm} onChange={set('whkm')} /><span className="field__unit">Wh/km</span></div>
            <p className="field__hint" id="whkm-hint">Xem thông số "Mức tiêu thụ năng lượng" trên trang hãng.</p>
            <p className="field__error" id="whkm-err" role="alert">{own ? w.err : ''}</p>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="xang">So với xe xăng</label>
            <select className="select" id="xang" name="xang" value={f.xang} onChange={set('xang')}>{gCars.map((gr) => <optgroup label={gr.brand} key={gr.brand}>{gr.cars.map((o) => <option value={o.slug} key={o.slug}>{o.label}</option>)}</optgroup>)}</select>
          </div>
          <fieldset className="tk-set"><legend className="field__label">Mỗi ngày đi</legend>
            <div className="chips" data-group="km">{kms.map((k) => <button className="chip" type="button" key={k.value} data-v={k.value} aria-pressed={km === k.value} onClick={() => setKm(k.value)}>{k.value} km</button>)}</div></fieldset>
          <div className={errCls(kw.err)}>
            <label className="field__label" htmlFor="kwh">Điện nhà bạn mỗi tháng (chưa sạc xe)</label>
            <div className="field__control"><input className="field__input" id="kwh" name="kwh" inputMode="decimal" autoComplete="off" placeholder={String(d.kwh)} aria-describedby="kwh-hint kwh-err" value={f.kwh} onChange={set('kwh')} /><span className="field__unit">kWh</span></div>
            <p className="field__hint" id="kwh-hint">Xem dòng "Điện năng tiêu thụ" trên hóa đơn tiền điện. Để trống: web tính với {d.kwh} kWh ({d.defaultNote}).</p>
            <p className="field__error" id="kwh-err" role="alert">{kw.err}</p>
          </div>
        </form>

        <div className="tk-col" id="ket-qua">
          <section className="tk-card" aria-labelledby="xd-title">
            <div className="tk-card__h"><h2 id="xd-title">Mỗi tháng (<span data-r="km">{kmR}</span> km/ngày)</h2><span className="badge badge--neutral">{d.days} ngày</span></div>
            <div className="tk-big"><small data-r="cheaper">{save >= 0 ? 'Xe điện rẻ hơn mỗi tháng' : 'Xe xăng rẻ hơn mỗi tháng'}</small><strong data-r="save" aria-live="polite">{formatVND(r1k(Math.abs(save)))}</strong></div>
            <dl className="tk-rows" data-r="rows">{rows.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
            <p className="tk-tier" data-r="tier">{tier} Nhà dùng càng nhiều điện thì sạc xe càng đắt.</p>
            <details className="tk-note">
              <summary>Cách tính · Nguồn</summary>
              <p><b>Tiền sạc ở nhà</b> = tiền điện cả nhà khi cộng điện sạc xe − tiền điện khi chưa có xe, theo giá bậc thang của EVN (từ {d.effective}), cộng VAT {d.vatPct}%. Điện sạc = km/ngày × {d.days} ngày × mức tiêu thụ hãng công bố. Chưa gồm hao hụt khi sạc, thay pin; sạc ở trạm công cộng có bảng giá riêng.</p>
              <table className="table tk-mini"><thead><tr><th>Bậc</th><th>Điện mỗi tháng</th><th className="is-num">đ/kWh (chưa VAT)</th></tr></thead><tbody>{(d.tiers as { n: number; range: string; price: string }[]).map((t) => <tr key={t.n}><td>{t.n}</td><td>{t.range}</td><td className="is-num">{t.price}</td></tr>)}</tbody></table>
              <p>{d.vatRule} Nguồn VAT: <a href={d.vatSource.url} rel="noopener" target="_blank">{d.vatSource.name}</a>.</p>
              <p>Giá điện: {(d.dienSources as Src[]).map((s) => <span key={s.url}><a href={s.url} rel="noopener" target="_blank">{s.name}</a> (tra {s.date}) · </span>)}{e.src ? <>Xe điện: <a href={e.src.url} rel="noopener" target="_blank">{e.src.name}</a> (tra {e.src.date}){e.range ? `: ${e.range}` : ''}{e.charge ? `, sạc ${e.charge}` : ''}. </> : null}Tiền xăng: mức hãng công bố, xăng {d.fuelPrice}/lít.</p>
            </details>
          </section>
          <p className="tk-links"><a href="#bang-gia-xe-dien">Bảng giá {eList.length} mẫu xe máy điện</a><a href="/kiem-dinh-khi-thai">Xe xăng của bạn kiểm định khí thải khi nào</a><a href="/gia-xang">Giá xăng các kỳ</a></p>
        </div>
      </div>

      <section className="xd-list" aria-labelledby="bang-gia-xe-dien">
        <h2 id="bang-gia-xe-dien">Giá xe máy điện chính hãng</h2>
        <p className="xd-list__lead">Giá bán lẻ đề xuất, tốc độ và quãng đường mỗi lần sạc theo trang hãng (quãng đường đo ở điều kiện thử của hãng, đi thật thường ngắn hơn). Mức tiêu thụ điện chỉ ghi khi hãng công bố; mẫu không ghi thì chọn "Xe khác: tự nhập Wh/km" ở trên nếu bạn biết số.</p>
        <div className="hm-scroll">
          <table className="table xd-table">
            <thead><tr><th>Mẫu xe</th><th className="is-num">Giá đề xuất</th><th className="is-num">Tốc độ tối đa</th><th>Quãng đường mỗi lần sạc</th><th className="is-num">Tiêu thụ điện</th></tr></thead>
            <tbody>{eList.map((m) => (
              <tr key={m.slug}>
                <td><details className="xd-spec"><summary>{m.name}</summary>
                  <dl>{m.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                  <a href={m.url} rel="noopener" target="_blank">Trang hãng (tra {m.date})</a></details></td>
                <td className="is-num" data-l="Giá">{m.price}</td>
                <td className="is-num" data-l="Tốc độ">{m.speed || '–'}</td>
                <td data-l="Mỗi lần sạc">{m.range || '–'}</td>
                <td className="is-num" data-l="Tiêu thụ">{m.whkm ? (eCars.some((c) => c.slug === m.slug) ? <button type="button" className="xd-pick" onClick={() => { setF({ ...f, dien: m.slug }); document.getElementById('xe-dien')?.scrollIntoView({ behavior: 'smooth' }); }}>{m.whkm}</button> : m.whkm) : <span className="xd-none">Chưa công bố</span>}</td>
              </tr>))}</tbody>
          </table>
        </div>
        <p className="xd-list__src">Bấm tên xe để xem cấu hình. Nguồn: trang chính thức YADEA Việt Nam, Yamaha Motor Việt Nam. Giá Yadea tự cập nhật mỗi tuần.</p>
      </section>
    </div>
  );
}
