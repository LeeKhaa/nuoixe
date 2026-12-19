// Cuối trang công cụ: "Bài viết liên quan" hoặc dòng "Thuộc chủ đề …" (giống app/views/layouts/main.html)
import type { PostCard } from '../../types/blog';

type Hub = { href: string; title: string } | null | undefined;

export function ToolPosts({ posts, hub }: { posts?: (PostCard & { dateText: string })[]; hub: Hub }) {
  if (posts?.length) {
    return <section className="container rp rp--tool rp--pg" aria-labelledby="rp-tool-h">
      <div className="rp__h"><h2 id="rp-tool-h">Bài viết liên quan</h2>{hub ? <a href={hub.href}>{hub.title}</a> : <a href="/blog">Xem tất cả bài viết</a>}</div>
      <div className="rp__list">{posts.map((p) => <a className="rp__item" href={p.href} key={p.href}><small>{p.categoryLabel} · <time dateTime={p.date}>{p.dateText}</time></small><b>{p.title}</b><span>{p.description}</span></a>)}</div>
    </section>;
  }
  return hub ? <p className="container rp rp--tool rp--hub rp--pg">Thuộc chủ đề <a href={hub.href}>{hub.title}</a></p> : null;
}
