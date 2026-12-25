// Dãy link kèm số mẫu: bảng giá theo hãng, xe theo nhu cầu
export type LinkCount = { name: string; href: string; count: number };

export const BrandLinks = ({ brands, current, label = 'Bảng giá theo hãng' }: { brands: LinkCount[]; current?: string; label?: string }) => (
  <nav className="oto-brands" aria-label={label}>
    {brands.map((b) => <a key={b.href} href={b.href} aria-current={b.name === current || b.href === current ? 'page' : undefined}>{b.name} <span className="muted">{b.count}</span></a>)}
  </nav>
);
