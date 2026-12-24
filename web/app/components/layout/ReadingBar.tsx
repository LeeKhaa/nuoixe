// Thanh "Đang đọc" (điện thoại, trang bài và trụ cột): hiện khi cuộn lên, bấm mở danh sách mục để nhảy tới.
import type { useReading } from '../../hooks/useReading';

type R = ReturnType<typeof useReading>;

export function ReadingBar({ items, r }: { items: { id: string; title: string }[]; r: R }) {
  if (!r.narrow || items.length < 2) return null;
  const title = items.find((t) => t.id === r.cur)?.title;
  const on = r.up && !!title;
  return (
    <nav className={`bl-now${on ? ' is-on' : ''}${r.menu ? ' is-open' : ''}`} aria-label="Đang đọc">
      <button type="button" aria-expanded={r.menu} tabIndex={on || r.menu ? 0 : -1} onClick={() => r.setMenu(!r.menu)}><span>Đang đọc</span><b>{title}</b></button>
      {r.menu && <div className="bl-now__list">{items.map((t) => <a href={`#${t.id}`} key={t.id} className={r.cur === t.id ? 'is-on' : undefined} onClick={() => r.setMenu(false)}>{t.title}</a>)}</div>}
    </nav>
  );
}
