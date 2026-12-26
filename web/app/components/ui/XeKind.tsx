// Nút chuyển "Xe máy | Ô tô" (Danh sách xe và các công cụ có cả 2 loại): 2 link thật, không cần JS
const PAGES = {
  'danh-sach': ['/xe', '/o-to'], 'lan-banh': ['/gia-lan-banh', '/gia-lan-banh-o-to'], 'so-sanh': ['/so-sanh-xe', '/so-sanh-o-to'],
  'tra-gop': ['/tra-gop-xe-may', '/tra-gop-o-to'], 'tim-xe': ['/tim-xe', '/tim-o-to'], 'chi-phi': ['/chi-phi-nuoi-xe', '/chi-phi-nuoi-o-to'],
} as const;

export function XeKind({ current, page = 'danh-sach' }: { current: 'xe-may' | 'o-to'; page?: keyof typeof PAGES }) {
  const [moto, car] = PAGES[page];
  const items = [['xe-may', moto, 'Xe máy'], ['o-to', car, 'Ô tô']] as const;
  return (
    <nav className="segmented xe-kind" aria-label="Loại xe">
      {items.map(([k, href, label]) => <a key={k} className="segmented__item" href={href} aria-current={k === current ? 'page' : undefined}>{label}</a>)}
    </nav>
  );
}
