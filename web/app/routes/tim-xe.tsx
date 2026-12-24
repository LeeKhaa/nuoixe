// /tim-xe: chọn ngân sách, km/ngày, loại xe, nơi đăng ký → xếp xe theo tổng chi phí (cùng model với lúc build).
// Lựa chọn giữ trong địa chỉ (?budget=&km=&type=&area=).
import { ChonXeSteps } from '../components/tool/ChonXeSteps';
import { useEffect, useState } from 'react';
import type { Route } from './+types/tim-xe';
import type { ViewData } from '../types/page';
import { congcu } from '../lib/legacy';
import { rank, YEARS } from '../../../app/models/timxe.model.js';
import { formatVND, formatSo, formatTr } from '../../../app/models/so.js';

type Chip = { value: string | number; label?: string };
type Car = { slug: string; name: string; method?: string; rollon: number; fuelMonth: number; l100: number; total: number };
const GROUPS = [['budget', 'Ngân sách mua xe'], ['km', 'Mỗi ngày đi'], ['type', 'Loại xe'], ['area', 'Nơi đăng ký']] as const;
type G = (typeof GROUPS)[number][0];

export const loader = () => {
  const { clientJson, ...d } = congcu.timXe().data as ViewData;
  return { ...d, tx: JSON.parse(clientJson) } as ViewData;
};

export default function TimXe({ loaderData: d }: Route.ComponentProps) {
  const D = d.tx;
  const chips: Record<G, Chip[]> = { budget: d.budgets, km: d.kms, type: d.types, area: d.areas };
  const [st, setSt] = useState<Record<G, string | number>>({ ...D.defaults });
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    const p = new URLSearchParams(location.search), n = { ...D.defaults };
    for (const [g] of GROUPS) {
      const v = p.get(g);
      if (v !== null && chips[g].some((c) => String(c.value) === v)) n[g] = g === 'km' ? Number(v) : v;
    }
    setSt(n);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (touched) history.replaceState(null, '', `?${new URLSearchParams(st as Record<string, string>)}`);
  }, [st, touched]);

  const list = rank(D.cars, st as never, { fuelPrice: D.fuelPrice, fees: D.fees }) as Car[];

  return (
    <div className="container tool-page">
      <ChonXeSteps at={0} />
      <h1 className="pg-h1">Tìm xe hợp với bạn</h1>

      <div className="tk-grid">
        <form id="tim-xe" className="tk-form" noValidate onSubmit={(e) => e.preventDefault()}>
          {GROUPS.map(([g, legend]) => <fieldset className="tk-set" key={g}><legend className="field__label">{legend}</legend>
            <div className="chips" data-group={g}>{chips[g].map((c) => <button className="chip" type="button" key={c.value} data-v={c.value} aria-pressed={st[g] === c.value} onClick={() => { setTouched(true); setSt({ ...st, [g]: c.value }); }}>{g === 'km' ? `${c.value} km` : c.label}</button>)}</div></fieldset>)}
        </form>

        <section className="tk-card" id="ket-qua" aria-labelledby="tx-title">
          <div className="tk-card__h"><h2 id="tx-title" aria-live="polite"><span data-r="count">{list.length}</span> xe hợp nhất</h2><span className="t-small muted">xếp theo tổng chi phí {d.years} năm</span></div>
          <ol className="tk-cars" data-r="list">{list.map((c, i) => <li className={`tk-car${i ? '' : ' is-top'}`} key={c.slug}><span className="tk-rank">{i + 1}</span><span className="tk-car__main"><a href={`/xe/${c.slug}`} data-bar={i ? undefined : 'Hợp nhất'}>{c.name}</a>{c.method === 'udc' && <span className="badge badge--neutral">đo cách mới</span>}<span className="tk-car__meta">Lăn bánh {formatTr(c.rollon)} tr · xăng {formatVND(Math.round(c.fuelMonth / 1000) * 1000)}/tháng · {formatSo(c.l100, 2)} L/100 km</span></span><span className="tk-sum"><b>{formatTr(c.total)} tr</b><span>{YEARS} năm</span></span></li>)}</ol>
          {list.length >= 2 && <p className="tk-next"><a className="btn btn--secondary btn--sm" href={`/so-sanh-xe?a=${list[0].slug}&b=${list[1].slug}`}>So sánh {list[0].name} và {list[1].name} →</a></p>}
          <p className="tk-empty" data-r="empty" hidden={list.length > 0}>Chưa có xe nào trong khoảng giá và loại xe này. Thử nới ngân sách hoặc chọn “Tất cả”.</p>
          <details className="tk-note">
            <summary>Cách xếp · Nguồn</summary>
            <p><b>Tổng {d.years} năm</b> = giá lăn bánh bản rẻ nhất + tiền xăng ({d.days} ngày/tháng, mức ăn xăng hãng công bố, xăng {d.fuelPrice}/lít, {d.fuelNote}). Chưa gồm nhớt, bảo dưỡng, gửi xe và chênh giá đại lý. Ngân sách tính theo giá đề xuất bản rẻ nhất. Xét {d.carCount} xe Honda, Yamaha đang bán có đủ số liệu.</p>
            <p>Xe ghi “đo cách mới” đo mức ăn xăng theo cách mới (UDC) của Honda, thường cao hơn cách đo cũ.</p>
            <ul>{(d.feeRules as { label: string; rule: string; url: string; src: string; date: string }[]).map((r) => <li key={r.label}>{r.label}: {r.rule} Nguồn: <a href={r.url} rel="noopener" target="_blank">{r.src}</a>, tra {r.date}.</li>)}</ul>
          </details>
        </section>
      </div>
    </div>
  );
}
