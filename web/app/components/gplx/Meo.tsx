// /…/meo-nho: mẹo nhớ, mỗi mẹo kèm số các câu áp dụng (trang tĩnh).
import type { ViewData } from '../../types/page';
import { GxSrc } from './shared';

export function Meo({ d }: { d: ViewData }) {
  return (
    <div className="container pg gplx gx5" data-gx-store={d.k.store}>
      <h1 className="pg-h1">Mẹo nhớ thi bằng lái {d.k.short}</h1>
      <div className="gx-layout">
        <div className="gx-meo">{(d.tips as { id: string; title: string; text: string; refs: { href: string; id: number }[] }[]).map((t) => <article className="gx-meo__item" id={t.id} key={t.id}>
          <h2>{t.title}</h2>
          <p>{t.text}</p>
          <p className="gx-meo__refs"><span>Áp dụng cho câu</span>{t.refs.map((r) => <a href={r.href} key={r.href}>{r.id}</a>)}</p>
        </article>)}
        </div>
        <aside className="gx-aside" aria-labelledby="gx-aside-h">
          <div className="gx-start">
            <h2 id="gx-aside-h">Học xong mẹo, làm thử</h2>
            <p className="gx-small">Mỗi mẹo gom các câu cùng một quy định; bấm số câu để xem câu gốc và đáp án. Mẹo chỉ giúp nhớ nhanh, vẫn nên học hết các câu theo chương.</p>
            <a className="btn btn--primary btn--block" href={`${d.k.base}/thi-thu`}>Thi thử đề ngẫu nhiên</a>
            <ul className="pg-list"><li><a href={`${d.k.base}/on-tap`}>Ôn câu làm sai</a></li><li><a href={d.k.base}>Học theo chương</a></li></ul>
          </div>
        </aside>
      </div>
      <GxSrc d={d} />
    </div>
  );
}
