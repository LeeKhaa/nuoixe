// /phi-sang-ten-xe: phí sang tên xe máy cũ (trước bạ lần 2 + đăng ký), cùng model và biểu phí với lúc build.
import { useRef, useState } from 'react';
import type { Route } from './+types/sang-ten';
import type { ViewData } from '../types/page';
import { thongtin } from '../lib/legacy';
import { transfer } from '../../../app/models/sangten.model.js';
import { parseSo, formatVND, formatSo } from '../../../app/models/so.js';

type Src = { url: string; name: string; date?: string };

export const loader = () => {
  const { clientJson, ...d } = thongtin.sangTen().data as ViewData;
  return { ...d, st: JSON.parse(clientJson) } as ViewData;
};

export default function SangTen({ loaderData: d }: Route.ComponentProps) {
  const R = d.st.rules;
  const groups = d.cars as { brand: string; cars: { slug: string; label: string; selected: boolean }[] }[];
  const levels = d.levels as { i: number; label: string; on: boolean }[];
  const plates = d.plates as { v: string; label: string; on: boolean }[];
  const [xe, setXe] = useState(groups.flatMap((g) => g.cars).find((c) => c.selected)!.slug);
  const [gia, setGia] = useState('');
  const [level, setLevel] = useState(levels.find((l) => l.on)?.i ?? 2);
  const [plate, setPlate] = useState(plates.find((p) => p.on)?.v || 'keep');
  // Ô giá lỗi thì giữ nguyên kết quả cũ (như bản cũ)
  const last = useRef<{ name: string; price: number }>(null);

  const own = xe === 'tu-nhap';
  let err = '', car: { name: string; price: number };
  if (own) {
    const { value, error } = parseSo(gia);
    err = error || (value === null ? 'Nhập giá xe mới, ví dụ 30.000.000.' : value < 1e6 || value > 2e9 ? 'Nhập từ 1 triệu đến 2 tỷ đồng.' : '');
    car = err ? last.current! : { name: 'Xe của bạn', price: value! };
  } else car = d.st.cars[xe];
  last.current = car;
  const shownOwn = car.name === 'Xe của bạn';

  const r = transfer(car.price, level, plate, R);
  const rows: [string, string][] = [
    [shownOwn ? 'Giá xe mới' : 'Giá xe mới (giá đề xuất bản rẻ nhất)', formatVND(car.price)],
    [`Giá tính trước bạ (× ${formatSo(r.rate * 100)}% còn lại)`, formatVND(r.base)],
    [`Lệ phí trước bạ lần 2 (${formatSo(R.truocBa2.rate * 100)}%)`, formatVND(r.truocBa)],
    [r.regItem, formatVND(r.reg)],
  ];

  return (
    <div className="container tool-page">
      <h1 className="pg-h1">Phí sang tên xe máy cũ</h1>

      <div className="tk-grid">
        <form id="sang-ten" className="tk-form" noValidate onSubmit={(e) => e.preventDefault()}>
          <div className="field">
            <label className="field__label" htmlFor="xe">Mẫu xe</label>
            <select className="select" id="xe" name="xe" value={xe} onChange={(e) => setXe(e.target.value)}>{groups.map((g) => <optgroup label={g.brand} key={g.brand}>{g.cars.map((c) => <option value={c.slug} key={c.slug}>{c.label}</option>)}</optgroup>)}<option value="tu-nhap">Xe khác: tự nhập giá xe mới</option></select>
          </div>
          <div className={`field${own && err ? ' field--error' : ''}`} data-r="gia-field" hidden={!own}>
            <label className="field__label" htmlFor="gia">Giá xe mới</label>
            <div className="field__control"><input className="field__input" id="gia" name="gia" inputMode="decimal" autoComplete="off" aria-describedby="gia-err" value={gia} onChange={(e) => setGia(e.target.value)} /><span className="field__unit">đ</span></div>
            <p className="field__error" id="gia-err" role="alert">{own ? err : ''}</p>
          </div>
          <fieldset className="tk-set"><legend className="field__label">Xe đã dùng</legend>
            <div className="chips" data-group="level">{levels.map((l) => <button className="chip" type="button" key={l.i} data-v={l.i} aria-pressed={level === l.i} onClick={() => setLevel(l.i)}>{l.label}</button>)}</div></fieldset>
          <fieldset className="tk-set"><legend className="field__label">Biển số</legend>
            <div className="chips" data-group="plate">{plates.map((p) => <button className="chip" type="button" key={p.v} data-v={p.v} aria-pressed={plate === p.v} onClick={() => setPlate(p.v)}>{p.label}</button>)}</div></fieldset>
        </form>

        <div className="tk-col" id="ket-qua">
          <section className="tk-card" aria-labelledby="st-title">
            <div className="tk-card__h"><h2 id="st-title" data-r="title">{car.name} · dùng {R.remain.levels[level].label.toLowerCase()}</h2></div>
            <div className="tk-big"><small>Người mua nộp khi sang tên</small><strong data-r="total" aria-live="polite">{formatVND(r.total)}</strong></div>
            <dl className="tk-rows" data-r="rows">{rows.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
            <details className="tk-note">
              <summary>Nguồn và cách tính</summary>
              <ul><li>{d.rules.truocBa}</li><li>{d.rules.remain} Web dùng giá đề xuất của hãng để ước tính; số thật theo bảng giá của Bộ Tài chính có thể khác.</li><li>{d.rules.dangKy} Giữ biển cũ: {d.rules.keep}; đổi biển mới: {d.rules.change}.</li></ul>
              <table className="table tk-mini"><thead><tr><th>Thời gian đã dùng</th><th className="is-num">Tỷ lệ còn lại</th></tr></thead><tbody>{(d.rules.levels as { label: string; pct: string }[]).map((l) => <tr key={l.label}><td>{l.label}</td><td className="is-num">{l.pct}</td></tr>)}</tbody></table>
              <p>Chưa gồm phí công chứng hợp đồng mua bán. Nguồn: {(d.sources as Src[]).map((s) => <span key={s.url}><a href={s.url} rel="noopener" target="_blank">{s.name}</a> (tra {s.date}) · </span>)}</p>
            </details>
          </section>
          <p className="tk-links"><a href="/kiem-dinh-khi-thai">Xe cũ có phải kiểm định khí thải không</a><a href="/gia-lan-banh">Giá lăn bánh xe mới</a></p>
        </div>
      </div>
    </div>
  );
}
