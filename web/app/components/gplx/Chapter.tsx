// /…/<chương>: học theo chương. Bấm 1 ý → tô đúng/sai ngay, mở đáp án, lưu tiến độ trên máy.
import { useEffect, useState } from 'react';
import type { ViewData } from '../../types/page';
import { load, mark, registerSw, type Store } from '../../lib/gplx-store';
import { GxCard, GxSrc, RpCard, type Card, type Post } from './shared';

export function Chapter({ d }: { d: ViewData }) {
  const cards = d.cards as Card[];
  const c = d.c as { label: string; short: string; count: number };
  const [st, setSt] = useState<Store | null>(null);
  const [picked, setPicked] = useState<Record<string, number>>({}); // ý chọn trong lượt này
  useEffect(() => { registerSw(); setSt(load(d.k.store)); }, [d.k.store]);
  const pick = (card: Card, v: number) => { setPicked({ ...picked, [card.id]: v }); setSt(mark(d.k.store, card.id, v === card.ans)); };

  const n = st ? cards.filter((x) => x.id in st.hoc).length : 0;
  const right = st ? cards.filter((x) => st.hoc[x.id] === 1).length : 0;
  const posts = d.chapPosts as Post[];
  return (
    <div className="container pg gplx gx5" data-gx-store={d.k.store}>
      <h1 className="pg-h1">{c.label}</h1>
      <nav className="chips gx-chaps" aria-label="Chương">{(d.chapters as { href: string; short: string; count: number; on?: boolean }[]).map((x) => <a className="chip" href={x.href} key={x.href} {...(x.on ? { 'aria-current': 'page' as const } : {})}>{x.short} ({x.count})</a>)}</nav>
      <div className="gx-layout">
        <div className="gx-list" id="gx-list">{cards.map((x) => <GxCard c={x} key={x.id} picked={picked[x.id]} onPick={(v) => pick(x, v)} />)}</div>
        <aside className="gx-aside" aria-labelledby="gx-aside-h">
          <div className="gx-start">
            <h2 id="gx-aside-h">{c.short}: {c.count} câu</h2>
            <p className="gx-small">{c.count} câu dùng cho thi bằng lái hạng {d.k.short}.</p>
            <p className="gx-small" data-r="side-done">{n ? `Đã làm ${n}/${cards.length} · đúng ${right} · sai ${n - right}` : 'Bấm chọn một ý để biết đúng sai ngay. Bấm số để tới câu đó.'}</p>
            <nav className="gx-grid gx-jump" aria-label="Tới câu">{cards.map((x) => {
              const v = st?.hoc[x.id];
              return <a href={`#c${x.id}`} data-id={x.id} title={`Câu ${x.id}`} key={x.id} className={v === 1 ? 'is-ok' : v === 0 ? 'is-bad' : undefined}>{x.id}</a>;
            })}</nav>
            <p className="gx-legend gx-legend--row"><span><i className="gx-dot is-ok"></i>Đúng</span><span><i className="gx-dot is-bad"></i>Sai</span><span><i className="gx-dot"></i>Chưa làm</span></p>
            <a className="btn btn--primary btn--block" href={`${d.k.base}/thi-thu`}>Thi thử đề ngẫu nhiên</a>
            <a className="gx-back" href={d.k.base}>Ôn tập hạng {d.k.first}</a>
          </div>
        </aside>
      </div>
      {posts.length > 0 && <section className="gx-sec rp" aria-labelledby="gx-posts-h">
        <div className="rp__h"><h2 id="gx-posts-h">Bài viết về {c.short}</h2></div>
        <div className="rp__list">{posts.map((p) => <RpCard p={p} key={p.href} />)}</div>
      </section>}
      <GxSrc d={d} />
    </div>
  );
}
