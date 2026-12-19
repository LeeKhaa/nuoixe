import type { PageData } from '../../types/page';
import { Logo } from './Logo';

export function SiteFooter({ site, menu, hubs, dataUpdated }: Pick<PageData, 'site' | 'menu' | 'hubs' | 'dataUpdated'>) {
  return (
    <footer className="site-footer">
      <div className="container">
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
          <span>© {site.year} {site.name}.</span>
          {dataUpdated && <span>Dữ liệu xe cập nhật {dataUpdated}</span>}
        </div>
      </div>
    </footer>
  );
}
