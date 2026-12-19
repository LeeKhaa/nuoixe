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
type Region = { label: string; price: string; dir?: string; arrow?: string; word?: string; diff?: string; prevPrice?: string; same?: boolean };
type Mile = { date: string; dateText: string; title: string; desc: string; done: boolean };

export const loader = () => page.home().data as ViewData;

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

export default function Home({ loaderData: d }: Route.ComponentProps) {
  // Trang dựng sẵn: mốc đã tới ngày (giờ Việt Nam lúc xem) thì ghi "đã áp dụng"
  const [today, setToday] = useState('');
  useEffect(() => setToday(new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)), []);
  const lead = d.lead as PostCard | undefined;
  const f = d.fuel, fees = d.fees;
  const topics = d.topics as { label: string; href: string; posts: { href: string; title: string }[] }[];

  return (
    <>
      <section className="hm-top" aria-labelledby="hm-h">
        <div className="container hm-top__in">
          <h1 id="hm-h" className="visually-hidden">Nuôi xe máy mỗi tháng hết bao nhiêu? Tính tiền xăng theo mẫu xe</h1>
          {d.quick && <QuickFuel q={d.quick} />}
          {f && <section className="hm-fuel" aria-labelledby="gia-xang">
            <div className="hm-panel__h"><h2 id="gia-xang">Giá xăng hôm nay</h2><a href="/gia-xang">Lịch sử giá</a></div>
            <dl className="hm-fuel__g">
              {(f.regions as Region[]).map((r) => <div key={r.label}><dt>{r.label}</dt><dd className="hm-fuel__price"><strong>{r.price}</strong><span>đ/lít</span></dd>
                <dd className="hm-fuel__row">{r.dir && <span className={`hm-delta hm-delta--${r.dir}`}><span aria-hidden="true">{r.arrow}</span><span className="visually-hidden">{r.word}</span> {r.diff} đ</span>}<span className="hm-fuel__sub">{r.dir && `Kỳ trước ${r.prevPrice}`}{r.same && 'Không đổi so với kỳ trước'}</span></dd></div>)}
            </dl>
            <p className="hm-fuel__foot"><span>{f.product}</span><span>Áp dụng từ <b className="hm-fuel__date">{f.date}</b> {f.time} · {f.weekday}</span></p>
          </section>}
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
            {(d.toolGroups as { title: string; items: { href: string; name: string; note: string }[] }[]).map((g) => <Fragment key={g.title}><h3>{g.title}</h3><ul>{g.items.map((it) => <li key={it.href}><a href={it.href}>{it.name}</a><span>{it.note}</span></li>)}</ul></Fragment>)}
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
