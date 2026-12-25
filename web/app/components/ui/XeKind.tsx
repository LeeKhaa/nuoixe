// Nút chuyển "Xe máy | Ô tô" ở đầu Danh sách xe: 2 link thật (/xe, /o-to), không cần JS
export function XeKind({ current }: { current: 'xe-may' | 'o-to' }) {
  const items = [['xe-may', '/xe', 'Xe máy'], ['o-to', '/o-to', 'Ô tô']] as const;
  return (
    <nav className="segmented xe-kind" aria-label="Loại xe">
      {items.map(([k, href, label]) => <a key={k} className="segmented__item" href={href} aria-current={k === current ? 'page' : undefined}>{label}</a>)}
    </nav>
  );
}
