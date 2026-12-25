// Trang chủ: tính nhanh tiền xăng, giá xăng hôm nay, bài mới, công cụ, thuế phí mua xe, mốc quy định, chủ đề.
import { Fragment, useEffect, useState } from 'react';
import type { Route } from './+types/home';
import type { ViewData } from '../types/page';
import type { PostCard } from '../types/blog';
import { page } from '../lib/legacy';
import { PostThumb } from '../components/blog/PostThumb';
import { fuelMonthly } from '../../../app/models/chiphi.model.js';
import { parseSo, formatSo, formatVND } from '../../../app/models/so.js';

type QCar = { slug: string; name: string; l100: number; selected: boolean };
type Quick = { km: number; days: number; price: number; brands: { brand: string; cars: QCar[] }[] };
type Region = { price: string; dir?: string; arrow?: string; word?: string; diff?: string };
type Fuel = { name: string; date: string; time: string; v1: Region; v2: Region | null };
type Mile = { date: string; dateText: string; title: string; desc: string; done: boolean };

export const loader = () => page.home().data as ViewData;

// Một nửa khung giá: tên loại, vùng 1 (giá lớn, ngày áp dụng cùng hàng), vùng 2 một dòng
const Delta = ({ r }: { r: Region }) => (r.dir ? <span className={`hm-delta hm-delta--${r.dir}`}><span aria-hidden="true">{r.arrow}</span><span className="visually-hidden">{r.word}</span> {r.diff}</span> : null);
const FuelItem = ({ x }: { x: Fuel }) => (
  <div className="hm-fuel__i">
    <h3 className="hm-fuel__n">{x.name}</h3>
    <dl className="hm-fuel__d">
      <dt>Vùng 1 <span className="hm-fuel__date">từ <span className="hm-fuel__time">{x.time} </span>{x.date}</span></dt>
      <dd className="hm-fuel__price"><strong>{x.v1.price}</strong><span>đ/lít</span><Delta r={x.v1} /></dd>
      {x.v2 && <div className="hm-fuel__v2"><dt>Vùng 2</dt><dd><b>{x.v2.price}</b> đ/lít <Delta r={x.v2} /></dd></div>}
    </dl>
  </div>
);

// Khung "Tiền xăng mỗi tháng": tính lại bằng model của trang Chi phí khi đổi xe hoặc quãng đường
function QuickFuel({ q }: { q: Quick }) {
  const cars = q.brands.flatMap((b) => b.cars);
  const [xe, setXe] = useState(cars.find((c) => c.selected)!.slug);
  const [km, setKm] = useState(String(q.km));
  const [touched, setTouched] = useState(false);
  const l100 = cars.find((c) => c.slug === xe)!.l100;
  const kmDay = parseSo(km).value as number | null;
  const ok = Number.isFinite(kmDay) && kmDay! > 0 && kmDay! <= 500;
  const r = fuelMonthly({ kmPerDay: ok ? kmDay! : 0, daysPerMonth: q.days, l100, fuelPrice: q.price });
  const link = touched ? `/chi-phi-nuoi-xe?xe=${encodeURIComponent(xe)}${ok ? `&km=${String(kmDay).replace('.', ',')}` : ''}` : '/chi-phi-nuoi-xe';
  return (
    <section className="hm-panel hm-quick" aria-labelledby="tinh-nhanh">
      <div className="hm-panel__h"><h2 id="tinh-nhanh">Tiền xăng mỗi tháng của bạn</h2><a href={link} data-qk-link="">Tính đủ cả gửi xe, bảo dưỡng</a></div>
      <div className="hm-quick__b" data-qk="">
        <form className="hm-quick__f" action="/chi-phi-nuoi-xe" onSubmit={(e) => e.preventDefault()}>
          <div className="field"><label className="field__label" htmlFor="qk-xe">Xe của bạn</label>
            <select className="select" id="qk-xe" name="xe" value={xe} onChange={(e) => { setTouched(true); setXe(e.target.value); }}>{q.brands.map((b) => <optgroup label={b.brand} key={b.brand}>{b.cars.map((c) => <option value={c.slug} key={c.slug}>{c.name}</option>)}</optgroup>)}</select></div>
          <div className={`field${!ok && km.trim() !== '' ? ' field--error' : ''}`}><label className="field__label" htmlFor="qk-km">Quãng đường mỗi ngày</label>
            <div className="field__control"><input className="field__input" id="qk-km" name="km" type="text" inputMode="decimal" value={km} autoComplete="off" onChange={(e) => { setTouched(true); setKm(e.target.value); }} /><span className="field__unit">km/ngày</span></div></div>
        </form>
        <dl className="hm-quick__r" aria-live="polite">
          <dt>Tiền xăng mỗi tháng</dt>
          <dd className="hm-quick__v"><strong data-qk-r="monthly">{formatSo(Math.round(r.cost))}</strong><span>đ</span></dd>
          <dd className="hm-quick__m">
            <div><small>Mỗi năm</small><b data-qk-r="yearly">{formatVND(r.cost * 12)}</b></div>
            <div><small>Đổ xăng</small><b data-qk-r="litres">{formatSo(r.litres, 1)} lít</b></div>
            <div><small>Mỗi km</small><b data-qk-r="perKm">{formatVND((l100 / 100) * q.price)}</b></div>
          </dd>
          <dd className="hm-quick__n">Chưa gồm gửi xe, thay nhớt, bảo hiểm. Đi {q.days} ngày mỗi tháng.</dd>
        </dl>
      </div>
    </section>
  );
}

// Điện thoại: thuế phí mua xe dạng thẻ, chọn khu vực rồi xem từng khoản (bảng 3 cột quá chật)
type Fees = { kv1: string; kv2: string; rate: string; insurance: string; updated: string; plates: { label: string; fee1: string; fee2: string }[] };
function FeesMobile({ fees }: { fees: Fees }) {
  const [kv, setKv] = useState<1 | 2>(1);
  return <div className="hm-fees">
    <div className="hm-fees__seg" role="group" aria-label="Khu vực">
      {([1, 2] as const).map((k) => <button key={k} type="button" aria-pressed={kv === k} onClick={() => setKv(k)}>{k === 1 ? fees.kv1 : fees.kv2}</button>)}
    </div>
    <dl className="hm-fees__list">
      <div><dt>Lệ phí trước bạ<small>cả nước từ 01/07/2025</small></dt><dd>{fees.rate}</dd></div>
      <div className="hm-fees__grp"><dt>Biển số<small>từ 01/01/2026, theo giá xe</small></dt><dd>
        <ul>{fees.plates.map((p) => <li key={p.label}><span>Xe {p.label}</span><b>{kv === 1 ? p.fee1 : p.fee2}</b></li>)}</ul></dd></div>
      <div><dt>Bảo hiểm TNDS bắt buộc<small>xe trên 50 cc, 1 năm, gồm VAT</small></dt><dd>{fees.insurance}</dd></div>
    </dl>
    <a className="hm-fees__cta" href="/gia-lan-banh">Tính tổng giá lăn bánh xe của bạn →</a>
  </div>;
}

// Biểu tượng nét (24×24) cho lưới công cụ
const ICON: Record<string, string> = {
  wallet: 'M4 7a2 2 0 0 1 2-2h12v3M4 7v11a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2zM16 14.5h1',
  installment: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9.5 17.5l5-5M10 13h.01M14 17h.01',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
  battery: 'M3 8h15v9H3zM21 11v3M11.5 9.5l-2.5 3h3l-2.5 3',
  fuel: 'M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M4 10h10M14 8l3 3v6a2 2 0 0 0 4 0V9l-3-3',
  tag: 'M3 12V4h8l9 9-8 8zM7.5 7.5h.01',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  scale: 'M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z',
  bikeFine: 'M6 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM18 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8.5 17.5h7M14.5 9h2l1.5 6M3.5 13H9l1.5-2.5h4M19 3v4M19 9.5v.01',
  car: 'M4 17v-4.5l2-5A2 2 0 0 1 7.9 6h8.2a2 2 0 0 1 1.9 1.5l2 5V17M4 12.5h16M4 17h16M6 17v2M18 17v2M7.5 14.8v.01M16.5 14.8v.01',
  carFine: 'M5 18v-4l2-4h10l2 4v4M3 18h18v3H3zM5 14h14M12 2v3.5M12 7.8v.01',
  helmet: 'M4 16a8 8 0 0 1 16 0v2H4zM12 8v4h8M4 18h16',
  wheel: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM3.5 10.5l6.5 1M20.5 10.5l-6.5 1M12 14v7',
  license: 'M3 5h18v14H3zM8 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5 17a3.2 3.2 0 0 1 6 0M14 10h4M14 14h3',
  transfer: 'M7 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM3 13a4 4 0 0 1 8 0M17 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM13 13a4 4 0 0 1 8 0M7 18h10M14 15.5l3 2.5-3 2.5',
  exhaust: 'M2 15h7v4H2zM9 17h2M14 14a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM19 9a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM15.5 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  chart: 'M4 20h16M7 16v-5M12 16V6M17 16V9',
};
const ToolIcon = ({ name }: { name: string }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICON[name]} /></svg>;

export default function Home({ loaderData: d }: Route.ComponentProps) {
  // Trang dựng sẵn: mốc đã tới ngày (giờ Việt Nam lúc xem) thì ghi "đã áp dụng"
  const [today, setToday] = useState('');
  useEffect(() => setToday(new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)), []);
  const lead = d.lead as PostCard | undefined;
  const fuels = d.fuel as Fuel[], fees = d.fees;
  const topics = d.topics as { label: string; href: string; posts: { href: string; title: string }[] }[];

  return (
    <>
      <section className="hm-top" aria-labelledby="hm-h">
        <div className="container hm-top__in">
          <h1 id="hm-h" className="visually-hidden">Nuôi xe máy mỗi tháng hết bao nhiêu? Tính tiền xăng theo mẫu xe</h1>
          {d.quick && <QuickFuel q={d.quick} />}
          <section className="hm-fuel" aria-labelledby="gia-xang">
            <div className="hm-panel__h"><h2 id="gia-xang">Giá xăng, dầu hôm nay</h2><a href="/gia-xang">Lịch sử giá</a></div>
            <div className="hm-fuel__g">{fuels.map((x) => <FuelItem x={x} key={x.name} />)}</div>
          </section>
        </div>
      </section>

      <div className="container hm-body">
        <div className="hm-main">
          {lead && <section className="hm-news" aria-labelledby="bai-moi">
            <h2 className="hm-h2" id="bai-moi">Bài mới <a href="/blog">Tất cả bài viết</a></h2>
            <div className="hm-news__g">
              <article className="hm-lead">
                <a className="hm-lead__img" href={lead.href} tabIndex={-1} aria-hidden="true"><PostThumb p={lead} /></a>
                <div className="hm-lead__cap">
                  <a className="hm-kick" href={lead.catHref}>{lead.categoryLabel}</a>
                  <h3 className="hm-lead__t"><a href={lead.href}>{lead.title}</a></h3>
                  <p className="hm-by"><b>Admin</b> · <time dateTime={lead.date}>{lead.dateText}</time></p>
                </div>
              </article>
              <ul className="hm-side">{(d.side as PostCard[]).map((p) => <li key={p.href}>
                <a className="hm-side__img" href={p.href} tabIndex={-1} aria-hidden="true"><PostThumb p={p} /></a>
                <div><a href={p.href}>{p.title}</a><time dateTime={p.date}>{p.dateText}</time></div>
              </li>)}</ul>
            </div>
            <div className="hm-pair">{(d.pair as PostCard[]).map((p) => <article key={p.href}>
              <a className="hm-pair__img" href={p.href} tabIndex={-1} aria-hidden="true"><PostThumb p={p} /></a>
              <h3><a href={p.href}>{p.title}</a></h3>
            </article>)}</div>
          </section>}

          <section className="hm-tools" aria-labelledby="cong-cu">
            <h2 className="hm-h2" id="cong-cu">Công cụ</h2>
            <div className="hm-tlist">{(d.toolGroups as { title: string; items: { href: string; name: string; note: string }[] }[]).map((g) => <Fragment key={g.title}><h3>{g.title}</h3><ul>{g.items.map((it) => <li key={it.href}><a href={it.href}>{it.name}</a><span>{it.note}</span></li>)}</ul></Fragment>)}</div>
            <ul className="hm-tgrid">{(d.tools as { short: string; name: string; icon: string; href: string }[]).map((t) => <li key={t.href}>
              <a href={t.href} title={t.name} aria-label={t.name}><span className="hm-tgrid__i" aria-hidden="true"><ToolIcon name={t.icon} /></span><span>{t.short}</span></a></li>)}</ul>
          </section>
        </div>

        <div className="hm-duo">
          {fees && <section aria-labelledby="thue-phi">
            <h2 className="hm-h2" id="thue-phi">Mua xe mới phải trả thêm gì? <small>cập nhật {fees.updated}</small></h2>
            <div className="hm-scroll" tabIndex={0} role="region" aria-label="Bảng thuế phí khi mua xe"><table className="hm-grid">
              <thead><tr><th scope="col">Khoản</th><th scope="col" className="is-num">{fees.kv1}</th><th scope="col" className="is-num">{fees.kv2}</th></tr></thead>
              <tbody>
                <tr><th scope="row">Lệ phí trước bạ<small>áp dụng cả nước từ 01/07/2025</small></th><td className="is-num">{fees.rate}</td><td className="is-num">{fees.rate}</td></tr>
                {(fees.plates as { label: string; fee1: string; fee2: string }[]).map((p) => <tr key={p.label}><th scope="row">Biển số, xe {p.label}<small>từ 01/01/2026</small></th><td className="is-num">{p.fee1}</td><td className="is-num">{p.fee2}</td></tr>)}
                <tr><th scope="row">Bảo hiểm TNDS bắt buộc<small>xe trên 50 cc, 1 năm, gồm VAT</small></th><td className="is-num">{fees.insurance}</td><td className="is-num">{fees.insurance}</td></tr>
              </tbody>
            </table></div>
            <FeesMobile fees={fees} />
          </section>}

          <section aria-labelledby="moc">
            <h2 className="hm-h2" id="moc">Mốc quy định cần biết</h2>
            <ol className="hm-tl">
              {(d.milestones as Mile[]).map((m) => {
                const done = m.done || (!!today && m.date <= today);
                return <li data-date={m.date} key={m.date + m.title}>
                  <time dateTime={m.date}>{m.dateText}</time>
                  <div><b>{m.title}</b><p>{m.desc}</p></div>
                  <span className={`hm-st${done ? ' is-done' : ''}`} data-status="">{done ? 'đã áp dụng' : 'sắp tới'}</span>
                </li>;
              })}
            </ol>
          </section>
        </div>

        {topics.length > 0 && <section className="hm-topics-sec" aria-labelledby="cam-nang">
          <h2 className="hm-h2" id="cam-nang">Cẩm nang theo chủ đề</h2>
          <div className="hm-topics">{topics.map((t) => <div key={t.href}>
            <h3><a href={t.href}>{t.label}</a></h3>
            <ul>{t.posts.map((p) => <li key={p.href}><a href={p.href}>{p.title}</a></li>)}</ul>
          </div>)}</div>
        </section>}
      </div>
    </>
  );
}
