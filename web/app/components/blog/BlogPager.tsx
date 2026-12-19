import type { Pager } from '../../types/blog';

const Prev = () => <>‹<span className="bn-pager__txt"> Trang trước</span></>;
const Next = () => <><span className="bn-pager__txt">Trang sau </span>›</>;

export function BlogPager({ pager, hidden }: { pager: Pager; hidden?: boolean }) {
  return (
    <nav className="bn-pager" id="bn-pager" aria-label="Chuyển trang" hidden={hidden}>
      {pager.prev ? <a className="bn-pager__step" href={pager.prev} rel="prev"><Prev /></a> : <span className="bn-pager__step" aria-disabled="true"><Prev /></span>}
      <ol className="bn-pager__nums">
        {pager.items.map((it, i) => it.gap
          ? <li className="bn-pager__gap" aria-hidden="true" key={`g${i}`}>…</li>
          : <li key={it.n}><a href={it.href} {...(it.current ? { 'aria-current': 'page' as const } : {})}><span className="visually-hidden">Trang </span>{it.n}</a></li>)}
      </ol>
      {pager.next ? <a className="bn-pager__step" href={pager.next} rel="next"><Next /></a> : <span className="bn-pager__step" aria-disabled="true"><Next /></span>}
    </nav>
  );
}
