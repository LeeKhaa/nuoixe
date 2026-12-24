// Trang trụ cột chủ đề (/chon-xe-may, /mua-xe-tra-gop, /nuoi-xe-may, /luat-xe-may). Giống app/views/pages/cum.html.
import type { Route } from './+types/cum';
import type { PageData } from '../types/page';
import type { PostCard, TocItem } from '../types/blog';
import { useMemo } from 'react';
import { cum, cumModel } from '../lib/legacy';
import { useReading } from '../hooks/useReading';
import { ReadingBar } from '../components/layout/ReadingBar';

type Link = { href: string; title: string; desc: string };
type Data = PageData & {
  hub: { h1: string }; intro?: string; html: string; toc: TocItem[];
  hoi: { q: string; a: string; link: string; to?: string }[];
  posts: (PostCard & { dateText: string })[]; related: Link[]; tools: Link[];
  others: { href: string; label: string; lead: string }[];
};

export const loader = ({ request }: Route.LoaderArgs) => {
  const path = new URL(request.url).pathname.replace(/\.data$/, '').replace(/\/$/, '');
  const h = cumModel.pages().find((x: { path: string }) => x.path === path);
  if (!h) throw new Response('Không có', { status: 404 });
  const d = cum.hub(h.slug).data as unknown as Data;
  return { ...d, hub: { h1: d.hub.h1 } };
};

export default function Cum({ loaderData: d }: Route.ComponentProps) {
  const items = useMemo(() => [
    ...(d.hoi.length ? [{ id: 'cm-hoi', title: 'Trả lời nhanh' }] : []), ...d.toc,
    ...(d.posts.length ? [{ id: 'cm-posts', title: 'Bài viết' }] : []),
  ], [d]);
  const ids = useMemo(() => items.map((t) => t.id), [items]);
  const r = useReading(ids);
  return (
    <div className="container pg cm">
      <ReadingBar items={items} r={r} />
      <h1 className="pg-h1">{d.hub.h1}</h1>
      <div className="pg-grid">
        <div className="cm-main" ref={r.art as React.RefObject<HTMLDivElement>}>
          {d.intro && <div className="post__body cm-guide cm-intro" dangerouslySetInnerHTML={{ __html: d.intro }} />}
          {d.hoi.length > 0 && <section className="cm-sec" aria-labelledby="cm-hoi">
            <h2 id="cm-hoi">Trả lời nhanh</h2>
            <dl className="cm-qa">{d.hoi.map((h) => <div key={h.q}><dt>{h.q}</dt><dd>{h.a} <a href={h.link}>Đọc thêm{h.to && <span className="visually-hidden">: {h.to}</span>}</a></dd></div>)}</dl>
          </section>}

          <article className="post__body cm-guide" dangerouslySetInnerHTML={{ __html: d.html }} />

          <div className="cm-cols">
            {d.posts.length > 0 && <section aria-labelledby="cm-posts">
              <h2 id="cm-posts">Bài viết ({d.posts.length})</h2>
              <ul className="pg-list">{d.posts.map((p) => <li key={p.href}><a href={p.href}>{p.title}</a><small>{p.dateText}</small></li>)}</ul>
              <p className="pg-src"><a href="/blog">Mọi bài trên blog</a></p>
            </section>}
            {d.related.length > 0 && <section aria-labelledby="cm-rel">
              <h2 id="cm-rel">Trang liên quan</h2>
              <ul className="pg-list">{d.related.map((l) => <li key={l.href}><a href={l.href}>{l.title}</a><small>{l.desc}</small></li>)}</ul>
            </section>}
          </div>
        </div>
        <aside className="pg-aside cm-aside">
          {d.toc.length > 0 && <nav className="cm-toc" aria-labelledby="cm-toc-h"><h2 id="cm-toc-h">Trong trang</h2>
            {d.hoi.length > 0 && <a href="#cm-hoi">Trả lời nhanh</a>}
            {d.toc.map((t) => <a href={`#${t.id}`} key={t.id}>{t.title}</a>)}
            {d.posts.length > 0 && <a href="#cm-posts">Bài viết</a>}
          </nav>}
          <section aria-labelledby="cm-tools">
            <h2 id="cm-tools">Công cụ tính</h2>
            <ul className="pg-list">{d.tools.map((l) => <li key={l.href}><a href={l.href}>{l.title}</a><small>{l.desc}</small></li>)}</ul>
          </section>
        </aside>
      </div>

      <section className="cm-other" aria-labelledby="cm-other">
        <h2 id="cm-other" className="visually-hidden">Cẩm nang khác</h2>
        {d.others.map((o) => <div key={o.href}><h3><a href={o.href}>{o.label}</a></h3><p>{o.lead}</p></div>)}
      </section>
    </div>
  );
}
