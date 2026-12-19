import type { PostCard } from '../../types/blog';
import { PostThumb, PostMeta } from './PostThumb';
import { Highlight } from './Highlight';

// Một dòng bài trong danh sách blog
export function PostRow({ p, q = '', hidden }: { p: PostCard; q?: string; hidden?: boolean }) {
  return (
    <article className="bn-item" data-muc={p.category} data-date={p.updated} hidden={hidden}>
      <a className="bn-thumb" href={p.href} tabIndex={-1} aria-hidden="true"><PostThumb p={p} /></a>
      <div>
        <h3><a href={p.href}><Highlight text={p.title} q={q} /></a></h3>
        <p className="bn-sapo"><Highlight text={p.description || ''} q={q} /></p>
        <PostMeta p={p} />
      </div>
    </article>
  );
}

// Thẻ bài nhỏ (khối nổi bật, "Xem thêm")
export function PostSub({ p }: { p: PostCard }) {
  return (
    <article className="bn-sub">
      <a className="bn-thumb" href={p.href} tabIndex={-1} aria-hidden="true"><PostThumb p={p} /></a>
      <div><h3><a href={p.href}>{p.title}</a></h3><PostMeta p={p} /></div>
    </article>
  );
}
