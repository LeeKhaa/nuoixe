// Phần dùng chung của các trang thi bằng lái: nguồn câu hỏi, thẻ câu hỏi, thẻ bài viết.
import type { ViewData } from '../../types/page';

export type Opt = { n: number; text: string; right?: boolean };
export type Card = { id: number | string; href: string; liet?: boolean; q: string; img?: { src: string; w: number; h: number }; opts: Opt[]; ans: number; ansText: string };
type Src = { url: string; name: string; by?: string; date?: string; note?: string };

export function GxSrc({ d }: { d: ViewData }) {
  const s = d.src as Record<'bank' | 'cv' | 'tt12' | 'tt108', Src> & { updated: string };
  return (
    <details className="tk-note gx-src">
      <summary>Nguồn câu hỏi và quy định thi</summary>
      <ul>
        <li><a href={s.bank.url} rel="noopener" target="_blank">{s.bank.name}</a> ({s.bank.by}, áp dụng từ {s.bank.date}). {s.bank.note}</li>
        <li><a href={s.cv.url} rel="noopener" target="_blank">{s.cv.name}</a> của {s.cv.by}: {s.cv.note}</li>
        <li><a href={s.tt12.url} rel="noopener" target="_blank">{s.tt12.name}</a>: {s.tt12.note}</li>
        <li><a href={s.tt108.url} rel="noopener" target="_blank">{s.tt108.name}</a>: {s.tt108.note}</li>
        <li>Biên soạn: {d.site.name}. Cập nhật {s.updated}.</li>
      </ul>
    </details>
  );
}

// Thẻ câu hỏi học theo chương: picked = ý đã chọn (undefined: chưa làm)
export function GxCard({ c, picked, onPick }: { c: Card; picked?: number; onPick: (v: number) => void }) {
  const done = picked !== undefined;
  return (
    <article className={`gx-card${done ? ' is-done' : ''}`} id={`c${c.id}`} data-id={c.id} data-ans={c.ans}>
      <p className="gx-q"><small><a href={c.href}>Câu {c.id}</a>{c.liet && <> <span className="badge badge--danger">Điểm liệt</span></>}</small>{c.q}</p>
      <div className={`gx-body${c.img ? ' has-img' : ''}`}>
        {c.img && <img className="gx-img" src={c.img.src} width={c.img.w} height={c.img.h} loading="lazy" decoding="async" alt={`Hình minh họa câu ${c.id}`} />}
        <div className="gx-col">
          <ol className="gx-opts">{c.opts.map((o) => {
            const right = done ? o.n === c.ans : !!o.right;
            return <li key={o.n}><button className={`gx-opt${right ? ' is-right' : ''}${done && o.n === picked && picked !== c.ans ? ' is-wrong' : ''}`} type="button" data-v={o.n} aria-pressed={done ? o.n === picked : undefined} onClick={() => onPick(o.n)}><kbd>{o.n}</kbd><span>{o.text}</span></button></li>;
          })}</ol>
          <details className="gx-ans" open={done || undefined}><summary>Xem đáp án</summary><p>Đáp án đúng: <b>{c.ans}. {c.ansText}</b></p></details>
        </div>
      </div>
    </article>
  );
}

export type Post = { href: string; categoryLabel: string; date: string; dateText: string; title: string; description: string };
export const RpCard = ({ p }: { p: Post }) => <a className="rp__item" href={p.href}><small>{p.categoryLabel} · <time dateTime={p.date}>{p.dateText}</time></small><b>{p.title}</b><span>{p.description}</span></a>;

// Mustache {{#x}}: mảng thì lặp, giá trị khác thì 1 lần nếu có
export const each = <T,>(x: T | T[] | null | undefined): T[] => (Array.isArray(x) ? x : x ? [x] : []);
