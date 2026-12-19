// /blog và /blog/trang/:n. Loader = controller, component = view (giống app/views/pages/blog-list.html).
import { useEffect, useState } from 'react';
import type { Route } from './+types/blog-list';
import type { PageData } from '../types/page';
import type { Cat, Pager, PostCard, Tool } from '../types/blog';
import { blog } from '../lib/legacy';
import { Svg } from '../components/ui/Svg';
import { PostRow, PostSub } from '../components/blog/PostRow';
import { PostThumb, PostMeta } from '../components/blog/PostThumb';
import { BlogPager } from '../components/blog/BlogPager';
import { useBlogSearch } from '../hooks/useBlogSearch';

type Topic = Cat & { posts: PostCard[] };
type Data = PageData & {
  heading: string; cats: Cat[]; tools: Tool[]; posts: PostCard[]; lead: PostCard | null; subs: PostCard[]; topics: Topic[];
  listTitle: string; total: number; range: string; pages: number; pager: Pager | null; icons: Record<string, string>;
};

export const loader = ({ params }: Route.LoaderArgs) => {
  const n = params.n ? Number(params.n) : 1;
  if (!Number.isInteger(n) || n < 1 || n > blog.pageCount()) throw new Response('Không có', { status: 404 });
  return blog.list(n).data as unknown as Data;
};

export default function BlogList({ loaderData: d }: Route.ComponentProps) {
  const s = useBlogSearch(d.posts, d.pages);
  const [ready, setReady] = useState(false); // HTML dựng sẵn hiện đủ bài; có JS thì bài nổi bật chỉ ở khối trên
  useEffect(() => setReady(true), []);
  const searching = !!s.term;
  return <>
    <div className="container bn-head">
      <div className="bn-head__row">
        <h1 className="bn-h1 visually-hidden">{d.heading}</h1>
        <nav className="bn-tabs" id="bl-cats" aria-label="Chủ đề">
          {d.cats.map((c) => <a href={c.href} key={c.href} {...(c.current ? { 'aria-current': 'page' as const } : {})}><span>{c.label}</span><span className="bl-n">{c.count}</span></a>)}
        </nav>
        <label className="bl-search"><Svg html={d.icons.search} /><span className="visually-hidden">Tìm bài viết</span>
          <input id="bl-q" type="search" placeholder="Tìm bài viết…" autoComplete="off" ref={s.input} value={s.q} onChange={(e) => s.setQ(e.target.value)} />
          <kbd aria-hidden="true">/</kbd></label>
      </div>
    </div>

    <div className="container">
      {d.lead && <section className="bn-top" id="bn-top" aria-label="Bài nổi bật" hidden={searching}>
        <article className="bn-lead">
          <a className="bn-thumb" href={d.lead.href} tabIndex={-1} aria-hidden="true"><PostThumb p={d.lead} /></a>
          <div>
            <h2 className="bn-lead__t"><a href={d.lead.href}>{d.lead.title}</a></h2>
            <p className="bn-sapo">{d.lead.description}</p>
            <PostMeta p={d.lead} />
          </div>
        </article>
        {d.subs.length > 0 && <div className="bn-subs">{d.subs.map((p) => <PostSub p={p} key={p.href} />)}</div>}
      </section>}

      {d.topics.length > 0 && <section className="bn-topics" id="bn-topics" aria-labelledby="bn-topics-h" hidden={searching}>
        <h2 className="bn-box__h" id="bn-topics-h">Xem theo chủ đề</h2>
        <div className="bn-topics__grid">
          {d.topics.map((t) => <div className="bn-topic" key={t.href}>
            <a className="bn-topic__h" href={t.href}><Svg html={t.icon} /><b>{t.label}</b><span>{t.count} bài</span></a>
            <ul>{t.posts.map((p) => <li key={p.href}><a href={p.href}>{p.title}</a></li>)}</ul>
            <a className="bn-topic__all" href={t.href}>Xem tất cả →</a>
          </div>)}
        </div>
      </section>}

      <div className="bn-body">
        <section className="bn-list" aria-labelledby="bn-list-h">
          <div className="bn-list__h">
            <h2 id="bn-list-h">{searching ? 'Kết quả tìm' : d.listTitle}</h2>
            <p className="t-small" id="bl-count" aria-live="polite">
              {searching
                ? <><strong>{s.hits!.length} bài</strong> <span className="muted">khớp “{s.q.trim()}”</span> · <a href={d.path} onClick={(e) => { e.preventDefault(); s.clear(); }}>Xóa</a></>
                : <><strong>{d.total} bài viết</strong>{d.range && <> <span className="muted">· {d.range}</span></>}</>}
            </p>
          </div>
          <div id="bl-rows" data-pages={d.pages}>
            {d.posts.map((p) => <PostRow p={p} key={p.href} hidden={searching || (ready && p.top)} />)}
            <div id="bl-found" hidden={!s.hits?.length}>{s.hits?.map((p) => <PostRow p={p} q={s.term} key={p.href} />)}</div>
            <p id="bl-empty" className="bl-empty" hidden={!searching || !!s.hits?.length}>Không có bài nào khớp. <a href="/blog" onClick={(e) => { e.preventDefault(); s.clear(); }}>Xóa bộ lọc</a></p>
          </div>
          {d.pager && <BlogPager pager={d.pager} hidden={searching} />}
        </section>

        <aside className="bn-side" aria-label="Công cụ và chủ đề">
          <div className="bn-box">
            <h2 className="bn-box__h">Công cụ tính</h2>
            <nav className="bl-card">{d.tools.map((t) => <a href={t.href} key={t.href}><Svg html={t.icon} /><span><b>{t.name}</b></span><Svg html={d.icons.arrow} /></a>)}</nav>
          </div>
          <div className="bn-box">
            <h2 className="bn-box__h">Cẩm nang theo chủ đề</h2>
            <ul className="bn-cats">{d.cats.filter((c) => c.key).map((c) => <li key={c.href}><a href={c.href} {...(c.current ? { 'aria-current': 'page' as const } : {})}>{c.label}</a><span>{c.count} bài</span></li>)}</ul>
          </div>
        </aside>
      </div>
    </div>
  </>;
}
