// Thẻ <head> từng trang: tiêu đề, mô tả, canonical, Open Graph, JSON-LD. Giống app/views/layouts/main.html.
import type { PageData } from '../../types/page';
import { asset } from '../../lib/asset';

const FONTS = ['be-vietnam-pro-latin-400', 'be-vietnam-pro-vietnamese-400', 'be-vietnam-pro-latin-500', 'be-vietnam-pro-vietnamese-500',
  'be-vietnam-pro-latin-600', 'be-vietnam-pro-vietnamese-600', 'be-vietnam-pro-latin-700', 'be-vietnam-pro-vietnamese-700',
  'literata-latin-700', 'literata-vietnamese-700'];

// Mở bằng tên miền cũ thì chuyển về tên miền chính; đặt sáng/tối trước khi vẽ (tránh nháy màu)
const redirectScript = (s: PageData['site']) =>
  `if(${JSON.stringify(s.oldHosts)}.includes(location.hostname))location.replace(${JSON.stringify(s.url)}+location.pathname+location.search+location.hash)`;
const THEME = `(function(){var m='light';try{m=localStorage.getItem('nx-theme')||'light'}catch(e){}var d=m==='dark'||(m==='auto'&&window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',d?'dark':'light');document.documentElement.classList.add('js')})();`;

export function DocumentHead({ d }: { d: PageData }) {
  const { site } = d;
  return <>
    <meta charSet="utf-8" />
    <script dangerouslySetInnerHTML={{ __html: redirectScript(site) }} />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>{d.pageTitle}</title>
    <meta name="description" content={d.description} />
    {d.noindex && <meta name="robots" content="noindex" />}
    {d.toolOnly && <meta name="robots" content="noindex, follow" />}
    {!d.noindex && !d.toolOnly && <link rel="canonical" href={d.canonical} />}
    {site.googleVerification && <meta name="google-site-verification" content={site.googleVerification} />}
    {site.bingVerification && <meta name="msvalidate.01" content={site.bingVerification} />}
    <meta property="og:type" content={d.ogType || 'website'} />
    <link rel="alternate" type="application/rss+xml" title={`${site.name} – Blog`} href="/rss.xml" />
    <meta property="og:site_name" content={site.name} />
    <meta property="og:title" content={d.pageTitle} />
    <meta property="og:description" content={d.description} />
    <meta property="og:url" content={d.canonical} />
    <meta property="og:image" content={d.ogImage} />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    {d.ogImageAlt && <meta property="og:image:alt" content={d.ogImageAlt} />}
    <meta property="og:locale" content="vi_VN" />
    <meta name="twitter:card" content="summary_large_image" />
    {d.jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: d.jsonLd }} />}
    <meta name="theme-color" content="#ffffff" />
    <script dangerouslySetInnerHTML={{ __html: THEME }} />
    <link rel="icon" href="/favicon.ico" sizes="48x48" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="/img/app/icon-96.png" sizes="96x96" type="image/png" />
    {/* Phần thi bằng lái cài được như ứng dụng, thi khi mất mạng */}
    {(d as { k?: { base?: string } }).k?.base && <>
      <link rel="manifest" href="/thi-bang-lai.webmanifest" />
      <link rel="apple-touch-icon" href="/img/app/apple-touch-icon.png" />
    </>}
    {FONTS.map((f) => <link rel="preload" href={`/fonts/${f}-normal.woff2`} as="font" type="font/woff2" crossOrigin="" key={f} />)}
    <link rel="stylesheet" href={asset('/css/fonts.css')} />
    <link rel="stylesheet" href={asset('/css/tokens.css')} />
    <link rel="stylesheet" href={asset('/css/components.css')} />
    <link rel="stylesheet" href={asset('/css/main.css')} />
    {d.css && <link rel="stylesheet" href={asset(d.css)} />}
    <link rel="stylesheet" href={asset('/css/mobile.css')} media="(max-width: 899px)" />
  </>;
}
