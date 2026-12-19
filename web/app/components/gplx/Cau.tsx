// /…/cau-<số>: 1 câu hỏi kèm đáp án, giải thích, mẹo nhớ, câu liên quan (trang tĩnh).
import type { ViewData } from '../../types/page';
import { GxSrc, type Card } from './shared';

type Ref = { href: string; id: number | string };

export function Cau({ d }: { d: ViewData }) {
  const c = d.c as Card & { group: string };
  const gt = d.gt as { ans: number; text: string; law?: string } | undefined;
  const tips = d.tips as { title: string; text: string }[];
  const related = d.related as (Ref & { q: string })[];
  const prev = d.prev as Ref | undefined, next = d.next as Ref | undefined;
  const ch = d.chapter as { short: string; count: number; pos: number; href: string; cur: number | string } | undefined;
  return (
    <div className="container pg gplx gx5 gx-one">
      <h1 className="pg-h1">Câu {c.id} bộ câu hỏi thi bằng lái {d.k.name}</h1>
      <div className="gx-layout"><div className="gx-list">
        <article className="gx-card is-done" id={`c${c.id}`}>
          <p className="gx-q"><small>{c.group}{c.liet && <> <span className="badge badge--danger">Điểm liệt</span></>}</small>{c.q}</p>
          <div className={`gx-body${c.img ? ' has-img' : ''}`}>
            {c.img && <img className="gx-img" src={c.img.src} width={c.img.w} height={c.img.h} alt={`Hình minh họa câu ${c.id}`} />}
            <div className="gx-col">
              <ol className="gx-opts">{c.opts.map((o) => <li key={o.n}><div className={`gx-opt${o.right ? ' is-right' : ''}`}><kbd>{o.n}</kbd><span>{o.text}{o.right && <> <b className="gx-tag">✓ Đáp án đúng</b></>}</span></div></li>)}</ol>
              <p className="gx-answer">Đáp án đúng: <b>{c.ans}. {c.ansText}</b></p>
            </div>
          </div>
        </article>
        {d.shared && <p className="gx-shared">Câu này cũng có trong bộ đề thi bằng {d.shared.name}: <a href={d.shared.href}>xem câu {c.id} ở bộ đề đó</a>.</p>}
        {gt && <section className="gx-explain" aria-labelledby="giai-thich">
          <h2 id="giai-thich">Vì sao đáp án {gt.ans} đúng?</h2>
          <p>{gt.text}</p>
          {gt.law && <p className="gx-small">Căn cứ: {gt.law}.</p>}
        </section>}
        {tips.length > 0 && <section className="gx-explain">
          <h2>Mẹo nhớ liên quan</h2>
          {tips.map((t) => <p key={t.title}><b>{t.title}:</b> {t.text}</p>)}
          <p className="gx-small"><a href={`${d.k.base}/meo-nho`}>Xem tất cả mẹo nhớ</a></p>
        </section>}
        {related.length > 0 && <section className="gx-explain">
          <h2>Câu hỏi liên quan</h2>
          <ul className="gx-rel">{related.map((r) => <li key={r.href}><a href={r.href}><b>Câu {r.id}:</b> {r.q}</a></li>)}</ul>
        </section>}
        <nav className="gx-pn" aria-label="Câu khác">{prev ? <a className="btn btn--secondary" href={prev.href}>← Câu {prev.id}</a> : <span></span>}<a className="btn btn--primary" href={`${d.k.base}/thi-thu`}>Thi thử</a>{next ? <a className="btn btn--secondary" href={next.href}>Câu {next.id} →</a> : <span></span>}</nav>
      </div>
      <aside className="gx-aside">{ch && <div className="gx-start">
        <h2>Chương {ch.short}</h2>
        <p className="gx-small">{ch.count} câu trong đề thi hạng {d.k.short}. Câu này là câu {ch.pos}/{ch.count} của chương.</p>
        <a className="btn btn--primary btn--block" href={`${d.k.base}/thi-thu`}>Thi thử đề ngẫu nhiên</a>
        <a className="gx-back" href={`${ch.href}#c${ch.cur}`}>Học cả chương {ch.short}</a>
      </div>}</aside></div>
      <GxSrc d={d} />
    </div>
  );
}
