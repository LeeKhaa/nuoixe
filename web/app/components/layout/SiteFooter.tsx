// Chân trang. Máy tính (ft-pc): tầng link (mục chính in đậm, công cụ, tra cứu, thi bằng lái, cẩm nang)
// + dải logo, link pháp lý, email, theo dõi. Điện thoại (ft-mb): bản cũ. CSS ẩn bản không dùng theo cỡ màn.
import type { PageData } from '../../types/page';
import { Logo } from './Logo';

type L = { label: string; href: string };

export function SiteFooter({ site, menu, nav, hubs }: Pick<PageData, 'site' | 'menu' | 'nav' | 'hubs'>) {
  const of = (title: string) => menu.find((g) => g.title === title);
  const tinh = of('Tính toán'), oto = of('Ô tô'), tra = of('Tra cứu');
  const more = tra?.more || [];
  const isThi = (l: L) => l.href.startsWith('/thi-bang-lai');
  const col = (label: string, links: L[], cls = '') => links.length > 0 &&
    <nav aria-label={label} className={`ft-col ${cls}`}><ul>{links.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul></nav>;
  return (
    <footer className="site-footer ft">
      <div className="container ft-pc">
        <div className="ft-links">
          {col('Mục chính', [{ label: 'Trang chủ', href: '/' }, ...nav], 'ft-col--main')}
          {col('Tính toán', tinh?.links || [])}
          {col('Ô tô', oto?.links || [])}
          {col('Tra cứu', [...(tra?.links || []), ...more.filter((l) => !isThi(l))])}
          {col('Thi bằng lái', more.filter(isThi))}
          {col('Cẩm nang', hubs.filter((h) => ![...nav, ...(oto?.links || [])].some((n) => n.href === h.href)), 'ft-col--hub')}
        </div>
        <div className="ft-bar">
          <a className="brand" href="/" aria-label={`Trang chủ ${site.name}`}><Logo /></a>
          <nav aria-label={`Về ${site.name}`} className="ft-legal">
            <a href="/gioi-thieu">Giới thiệu</a>
            <a href="/gioi-thieu#so-lieu">Cách lấy số liệu</a>
            <a href="/dieu-khoan">Điều khoản sử dụng</a>
            <a href="/chinh-sach-bao-mat">Chính sách bảo mật</a>
            {site.contactEmail
              ? <a href={`mailto:${site.contactEmail}`}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 6h16v12H4zM4 7l8 6 8-6" /></svg>{site.contactEmail}</a>
              : <a href="/lien-he">Liên hệ</a>}
            <span className="ft-follow">Theo dõi trên
              {site.facebookUrl && <a href={site.facebookUrl} rel="noopener me" target="_blank" aria-label="Facebook" title="Facebook"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M14 8h2V5h-2.5C11 5 10 6.6 10 8.6V10H8v3h2v6h3v-6h2.4l.6-3h-3V8.8c0-.5.4-.8 1-.8z" /></svg></a>}
              <a href="/rss.xml" aria-label="RSS" title="RSS"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 5a14 14 0 0 1 14 14M5 11a8 8 0 0 1 8 8M6 18h.01" /></svg></a>
            </span>
          </nav>
        </div>
      </div>

      <div className="container ft-mb">
        <div className="site-footer__grid">
          <div>
            <a className="brand" href="/" aria-label={`Trang chủ ${site.name}`}><Logo /></a>
            <p className="site-footer__about">{site.tagline}. Số liệu lấy từ hãng xe, Petrolimex và văn bản pháp luật, có ghi nguồn. Miễn phí, không cần đăng ký.</p>
          </div>
          {hubs.length > 0 && <nav aria-label="Cẩm nang"><h2>Cẩm nang</h2><ul>{hubs.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul></nav>}
          {menu.map((g) => (
            <nav aria-label={g.title} key={g.title}><h2>{g.title}</h2><ul>
              {[...g.links, ...(g.more || [])].map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}
            </ul></nav>
          ))}
          <nav aria-label={`Về ${site.name}`}><h2>Về {site.name}</h2><ul>
            <li><a href="/gioi-thieu">Giới thiệu</a></li>
            <li><a href="/gioi-thieu#so-lieu">Cách lấy số liệu</a></li>
            <li><a href="/lien-he">Liên hệ</a></li>
            <li><a href="/blog">Blog</a></li>
            <li><a href="/rss.xml">RSS</a></li>
            {site.facebookUrl && <li><a href={site.facebookUrl} rel="noopener me" target="_blank">Facebook</a></li>}
            <li><a href="/chinh-sach-bao-mat">Chính sách bảo mật</a></li>
            <li><a href="/dieu-khoan">Điều khoản sử dụng</a></li>
          </ul></nav>
        </div>
        <div className="site-footer__legal">
          <span>© {site.year} {site.name}</span>
        </div>
      </div>
    </footer>
  );
}
