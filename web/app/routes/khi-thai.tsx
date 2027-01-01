// /kiem-dinh-khi-thai: chọn nơi xe chạy, loại xe, năm sản xuất → ngày phải kiểm định (cùng model với lúc build).
// Lựa chọn giữ trong địa chỉ (?noi=, ?loai=, ?nam=).
import { useEffect, useState } from 'react';
import type { Route } from './+types/khi-thai';
import type { ViewData } from '../types/page';
import { congcu } from '../lib/legacy';
import { check, describe } from '../../../app/models/khithai.model.js';

type Opt = { value: string; label: string };
type Step = { date: string; dateText: string; text: string; note?: { tone: string; text: string } };
type Src = { url: string; name: string; date?: string };

export const loader = () => {
  const { clientJson, ...d } = congcu.khiThai().data as ViewData;
  return { ...d, ktRules: JSON.parse(clientJson) } as ViewData;
};

export default function KhiThai({ loaderData: d }: Route.ComponentProps) {
  const places = d.places as (Opt & { selected: boolean })[];
  const kinds = d.kinds as (Opt & { on: boolean })[];
  const years = d.years as { value: number; selected: boolean }[];
  const [f, setF] = useState({
    noi: places.find((p) => p.selected)!.value,
    loai: kinds.find((k) => k.on)!.value,
    nam: String(years.find((y) => y.selected)!.value),
  });
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(location.search), n = { ...f };
    if (places.some((o) => o.value === p.get('noi'))) n.noi = p.get('noi')!;
    if (kinds.some((o) => o.value === p.get('loai'))) n.loai = p.get('loai')!;
    if (years.some((o) => String(o.value) === p.get('nam'))) n.nam = p.get('nam')!;
    setF(n);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (touched) history.replaceState(null, '', `?${new URLSearchParams(f)}`);
  }, [f, touched]);
  const set = (k: keyof typeof f, v: string) => { setTouched(true); setF({ ...f, [k]: v }); };

  const r = check({ place: f.noi, kind: f.loai, year: Number(f.nam) }, d.ktRules);
  const res = describe(r, Number(f.nam)) as { title: string; lead: string; steps: Step[] };
  const lez = d.lezSources as Src[];

  return (
    <div className="container tool-page">
      <h1 className="pg-h1">Xe tôi có phải kiểm định khí thải không?</h1>

      <div className="tk-grid">
        <form id="khi-thai" className="tk-form" noValidate onSubmit={(e) => e.preventDefault()}>
          <div className="field">
            <label className="field__label" htmlFor="noi">Xe chạy chủ yếu ở</label>
            <select className="select" id="noi" name="noi" value={f.noi} onChange={(e) => set('noi', e.target.value)}>{places.map((p) => <option value={p.value} key={p.value}>{p.label}</option>)}</select>
          </div>
          <fieldset className="tk-set"><legend className="field__label">Loại xe</legend>
            <div className="chips" data-group="kind">{kinds.map((k) => <button className="chip" type="button" key={k.value} data-v={k.value} aria-pressed={f.loai === k.value} onClick={() => set('loai', k.value)}>{k.label}</button>)}</div></fieldset>
          <div className="field">
            <label className="field__label" htmlFor="nam">Năm sản xuất</label>
            <select className="select" id="nam" name="nam" value={f.nam} onChange={(e) => set('nam', e.target.value)}>{years.map((y) => <option value={y.value} key={y.value}>{y.value}</option>)}</select>
            <p className="field__hint">Xem trên giấy đăng ký xe hoặc tem trên khung xe.</p>
          </div>
        </form>

        <div className="tk-col" id="ket-qua">
          <section className="tk-card" aria-labelledby="kt-title">
            <div className="tk-verdict"><span className="tk-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6l1 2h3v16H5V5h3z" /><path d="M9 12l2 2 4-4" /></svg></span>
              <div><h2 id="kt-title" data-r="title" data-bar="" aria-live="polite">{res.title}</h2><p data-r="lead">{res.lead}</p></div></div>
            <ol className="tk-tl" data-r="steps">{res.steps.map((s, i) => <li key={i}><time dateTime={s.date}>{s.dateText}</time><span>{s.text}{s.note && <> <span className={`tk-tone tk-tone--${s.note.tone}`}>{s.note.text}</span></>}</span></li>)}</ol>
            <ul className="tk-facts">
              <li>Kiểm định lần đầu: tỉnh, thành bố trí nguồn lực để <b>miễn phí</b> (Điều 5).</li>
              <li data-r="lez" hidden={!r.lez}>Hà Nội còn có vùng phát thải thấp theo nghị quyết của HĐND Hà Nội: <a href={lez[0].url} rel="noopener" target="_blank">{lez[0].name} ↗</a> <a href={lez[1].url} rel="noopener" target="_blank">{lez[1].name} ↗</a></li>
              <li>Chu kỳ: xe đến 5 năm tuổi, lần đầu 60 tháng từ ngày xuất xưởng; đến 12 năm: 24 tháng một lần; trên 12 năm: 12 tháng một lần (Thông tư 30/2026/TT-BXD). Giá do cơ sở đăng kiểm tự định, không vượt mức tối đa của Bộ Xây dựng (Thông tư 90/2026/TT-BXD, từ 05/02/2027). <a href="/blog/kiem-dinh-khi-thai-xe-may-bao-nhieu-tien">Xem giá và chu kỳ kiểm định khí thải</a></li>
            </ul>
            <details className="tk-note">
              <summary>Theo {d.rules.decision} · Nguồn</summary>
              <p>{d.rules.decision} ký {d.rules.signed}, hiệu lực {d.rules.effective}. Mức khí thải theo <b>năm sản xuất</b> của xe, không theo đời xe.</p>
              <ul>{(d.rules.starts as string[]).map((s, i) => <li key={i}>{s}</li>)}<li>{d.rules.graceRule}</li><li>{d.rules.minRule}</li><li>{d.rules.freeFirst}</li><li>{d.rules.lezRule}</li></ul>
              <p>Nguồn: {(d.sources as Src[]).map((s) => <span key={s.url}><a href={s.url} rel="noopener" target="_blank">{s.name}</a> (tra {s.date}) · </span>)}Danh sách 6 thành phố trực thuộc trung ương: {(d.citySources as Src[]).map((s) => <span key={s.url}><a href={s.url} rel="noopener" target="_blank">{s.name}</a> · </span>)}</p>
            </details>
          </section>

          <section className="tk-card" aria-labelledby="kt-levels">
            <div className="tk-card__h"><h2 id="kt-levels">Mức khí thải theo năm sản xuất</h2></div>
            {(d.levelTable as { label: string; rows: { years: string; level: string }[] }[]).map((t) => <div className="table-wrap" key={t.label}><table className="table">
              <caption className="visually-hidden">{t.label}</caption>
              <thead><tr><th scope="col">{t.label}</th><th scope="col" className="is-num">Mức</th></tr></thead>
              <tbody>{t.rows.map((row, i) => <tr key={i}><th scope="row">{row.years}</th><td className="is-num">{row.level}</td></tr>)}</tbody>
            </table></div>)}
          </section>
        </div>
      </div>
    </div>
  );
}
