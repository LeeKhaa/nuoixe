import type { PageData } from '../../types/page';
import { Logo } from './Logo';
import { SiteDate } from './SiteDate';
import { useMobileMenu } from '../../hooks/useMobileMenu';
import { useDropdown } from '../../hooks/useDropdown';

const Chevron = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;
const current = (on?: boolean) => (on ? { 'aria-current': 'page' as const } : {});

export function SiteHeader({ site, nav, menu, menuCurrent }: Pick<PageData, 'site' | 'nav' | 'menu' | 'menuCurrent'>) {
  const m = useMobileMenu();
  const dd = useDropdown();
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a className="brand" href="/" aria-label={`Trang chủ ${site.name}`}><Logo /></a>
        <SiteDate />
        {nav.length > 0 && <>
          <nav className={`site-nav${m.open ? ' is-open' : ''}`} id="site-nav" aria-label="Chính" ref={m.nav} onClick={m.onNavClick}>
            <div className="site-nav__dd" ref={dd.box}>
              <button className={`site-nav__link site-nav__dd-btn${menuCurrent ? ' is-current' : ''}`} type="button" aria-expanded={dd.open} aria-controls="nav-tools" ref={dd.btn} onClick={dd.toggle}>Công cụ<Chevron /></button>
              <div className="site-nav__panel" id="nav-tools">
                {menu.map((g) => (
                  <div className="site-nav__col" key={g.title}>
                    <p className="site-nav__h">{g.title}</p>
                    {g.links.map((l) => <a className="site-nav__item" href={l.href} key={l.href} {...current(l.current)}>{l.label}</a>)}
                  </div>
                ))}
              </div>
            </div>
            {nav.map((l) => <a className="site-nav__link" href={l.href} key={l.href} {...current(l.current)}>{l.label}</a>)}
          </nav>
          <button className="site-header__menu" type="button" aria-expanded={m.open} aria-controls="site-nav" aria-label={m.open ? 'Đóng menu' : 'Mở menu'} ref={m.btn} onClick={m.toggle}>
            <svg className="i-open" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            <svg className="i-close" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </>}
      </div>
    </header>
  );
}
