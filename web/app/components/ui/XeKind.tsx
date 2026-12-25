// Nút chuyển "Xe máy | Ô tô" (Danh sách xe, Giá lăn bánh, So sánh): 2 link thật, không cần JS
const PAGES = { 'danh-sach': ['/xe', '/o-to'], 'lan-banh': ['/gia-lan-banh', '/gia-lan-banh-o-to'], 'so-sanh': ['/so-sanh-xe', '/so-sanh-o-to'] } as const;

export function XeKind({ current, page = 'danh-sach' }: { current: 'xe-may' | 'o-to'; page?: keyof typeof PAGES }) {
  const [moto, car] = PAGES[page];
  const items = [['xe-may', moto, 'Xe máy'], ['o-to', car, 'Ô tô']] as const;
  return (
    <nav className="segmented xe-kind" aria-label="Loại xe">
      {items.map(([k, href, label]) => <a key={k} className="segmented__item" href={href} aria-current={k === current ? 'page' : undefined}>{label}</a>)}
    </nav>
  );
}
