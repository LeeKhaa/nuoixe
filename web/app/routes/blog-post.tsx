// /blog/:slug. Loader = controller, component = view (giống app/views/pages/blog-post.html).
import { ReadingBar } from '../components/layout/ReadingBar';
import { useMemo } from 'react';
import type { Route } from './+types/blog-post';
import type { PageData } from '../types/page';
import type { PostCard, TocItem } from '../types/blog';
import { blog } from '../lib/legacy';
import { Svg } from '../components/ui/Svg';
import { PostSub } from '../components/blog/PostRow';
import { useReading } from '../hooks/useReading';
import { useCopy } from '../hooks/useCopy';

interface Post {
  title: string; draft?: boolean; updated: string; dayText: string; updatedText: string; html: string; toc: TocItem[];
  faq: { q: string; a: string }[]; tool?: { href: string; title: string; desc: string } | null;
}
type Latest = PostCard & { dateText: string };
type Data = PageData & {
  post: Post; sapo: string; experience: string; photoCredits?: string; icons: Record<string, string>;
  hub: { title: string; href: string; lead: string; posts: PostCard[] } | null;
  related: PostCard[]; latest: Latest[]; cars: { href: string; name: string; price: string }[];
};

export const loader = ({ params }: Route.LoaderArgs) => {
  let d: Data;
  try { d = blog.post(params.slug).data as unknown as Data; } catch { throw new Response('Không có', { status: 404 }); }
  // Chỉ gửi phần view dùng (bỏ Markdown gốc, danh sách ảnh…) cho trang nhẹ
  const { title, draft, updated, dayText, updatedText, html, toc, faq, tool } = d.post;
  const icons = { calc: d.icons.calc, arrow: d.icons.arrow, 'chon-xe': d.icons['chon-xe'] };
  return { ...d, icons, post: { title, draft, updated, dayText, updatedText, html, toc, faq, tool } };
};

export default function BlogPost({ loaderData: d }: Route.ComponentProps) {
  const { post } = d;
  const ids = useMemo(() => [...post.toc.map((t) => t.id), ...(post.faq.length ? ['hoi-dap'] : [])], [post]);
  const r = useReading(ids);
  const share = useCopy('Sao chép link');
  const toc = post.toc.length > 0 && (
    <details className="bl-coll" open={r.wide || undefined}>
      <summary className="bl-lbl">Trong bài</summary>
      <nav className="bl-toc" aria-label="Mục lục">
        {post.toc.map((t) => <a href={`#${t.id}`} key={t.id} className={r.cur === t.id ? 'is-on' : undefined}>{t.title}</a>)}
        {post.faq.length > 0 && <a href="#hoi-dap" className={r.cur === 'hoi-dap' ? 'is-on' : undefined}>Câu hỏi thường gặp</a>}
      </nav>
    </details>
  );
  const items = [...post.toc, ...(post.faq.length ? [{ id: 'hoi-dap', title: 'Câu hỏi thường gặp' }] : [])];
  return <>
    <div className="bl-progress" aria-hidden="true"><i id="bl-bar" ref={r.bar} /></div>
    <ReadingBar items={items} r={r} />
    <div className="container bn-post">
      <article className="bl-art" ref={r.art}>
        {post.draft && <div className="alert alert--warning" role="note"><p><b>Bản nháp chờ duyệt.</b> Trang này chỉ có ở link xem trước, chưa lên web thật.</p></div>}
        <header className="bn-art__head">
          <h1 className="bl-art__title">{post.title}</h1>
          <p className="bn-by"><b>Admin</b> · <time dateTime={post.updated}>{post.dayText}</time></p>
          <p className="bn-art__sapo">{d.sapo}</p>
        </header>
        {r.narrow && toc}
        <div className="post__body" dangerouslySetInnerHTML={{ __html: post.html }} />
        {d.experience && <aside className="bn-exp" aria-label="Trải nghiệm của người viết"><b>Trải nghiệm của mình</b><p>{d.experience}</p></aside>}
        {d.photoCredits && <p className="post__credits" dangerouslySetInnerHTML={{ __html: `Nguồn ảnh: ${d.photoCredits}` }} />}

        {post.tool && <a className="bn-cta" href={post.tool.href}><Svg html={d.icons.calc} /><span><small>Tự tính với số của bạn</small><b>{post.tool.title}</b><span>{post.tool.desc}</span></span><span className="btn btn--primary">Mở công cụ</span></a>}

        {post.faq.length > 0 && <section className="bl-faq" aria-labelledby="hoi-dap">
          <h2 className="t-h2" id="hoi-dap">Câu hỏi thường gặp</h2>
          <div className="accordion">{post.faq.map((f) => <details className="accordion__item" key={f.q}><summary>{f.q}</summary><div className="accordion__body"><p>{f.a}</p></div></details>)}</div>
        </section>}

        {d.hub && <aside className="bn-hub" aria-labelledby="bn-hub-h">
          <small>Bài này thuộc cẩm nang</small>
          <h2 id="bn-hub-h"><a href={d.hub.href}>{d.hub.title}</a></h2>
          <p>{d.hub.lead}</p>
          {d.hub.posts.length > 0 && <ul>{d.hub.posts.map((p) => <li key={p.href}><a href={p.href}>{p.title}</a></li>)}</ul>}
          <a href={d.hub.href}>Xem toàn bộ cẩm nang</a>
        </aside>}

        <div className="bn-share">
          <span>Cập nhật {post.updatedText} · Cẩm Nang Xe Việt</span>
          <span className="bn-share__btns">
            <a className="btn btn--secondary btn--sm" href={`https://www.facebook.com/sharer/sharer.php?u=${d.canonical}`} target="_blank" rel="noopener">Chia sẻ Facebook</a>
            <button className="btn btn--secondary btn--sm" type="button" onClick={() => share.copy(d.canonical)}>{share.text}</button>
          </span>
        </div>

        {d.related.length > 0 && <section className="bn-more" aria-labelledby="rp-h">
          <h2 id="rp-h">Xem thêm</h2>
          <div className="bn-more__list">{d.related.map((p) => <PostSub p={p} key={p.href} />)}</div>
        </section>}
      </article>

      <aside className="bl-rail">
        {!r.narrow && toc}
        {d.cars.length > 0 && <div><p className="bl-lbl">Xe nhắc tới</p><div className="bl-card">{d.cars.map((c) => <a href={c.href} key={c.href}><Svg html={d.icons['chon-xe']} /><span><b>{c.name}</b><small>{c.price}</small></span><Svg html={d.icons.arrow} /></a>)}</div></div>}
        {d.latest.length > 0 && <div className="bn-latest"><p className="bl-lbl">Bài mới</p>{d.latest.map((p) => <a href={p.href} key={p.href}><b>{p.title}</b><small>{p.categoryLabel} · {p.dateText}</small></a>)}</div>}
      </aside>
    </div>
  </>;
}
