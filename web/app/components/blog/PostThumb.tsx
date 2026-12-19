// Ảnh nhỏ của bài (giống app/views/partials/post-thumb.html): có ảnh thì <picture> webp, chưa có thì ô màu theo chủ đề
import type { PostCard } from '../../types/blog';

const sizes = (p: PostCard) => p.big ? '(max-width: 1023px) calc(100vw - 32px), 640px'
  : p.eager ? '(max-width: 899px) calc(100vw - 32px), 340px'
  : p.small ? '112px' : '(max-width: 699px) 112px, (max-width: 1099px) 33vw, 260px';

export function PostThumb({ p }: { p: PostCard }) {
  if (!p.thumb) {
    return <span className={`bn-ph bn-ph--${p.category}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 16a8 8 0 0 1 16 0" /><path d="M12 16l4-5" /></svg>
      <b>{p.categoryLabel}</b>
    </span>;
  }
  return <picture>
    {p.thumbSet && <source type="image/webp" srcSet={p.thumbSet} sizes={sizes(p)} />}
    <img src={p.thumb} alt="" {...(p.eager ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })} decoding="async" width="1200" height="800" />
  </picture>;
}

// Dòng ngày + chuyên mục dưới tiêu đề bài
export function PostMeta({ p }: { p: PostCard }) {
  return <p className="bn-meta"><a href={p.catHref}>{p.categoryLabel}</a><time dateTime={p.updated || p.date}>{p.dateText || p.date}</time></p>;
}
