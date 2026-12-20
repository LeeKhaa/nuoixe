// <head> trang quản trị: không cho Google đọc, chỉ CSS chung + admin.css. Màn hình cũ import 'marked' nên cần importmap.
import { asset } from '../../lib/asset';
const THEME = `(function(){var m='light';try{m=localStorage.getItem('nx-theme')||'light'}catch(e){}var d=m==='dark'||(m==='auto'&&window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',d?'dark':'light')})();`;
const IMPORTS = JSON.stringify({ imports: { marked: '/js/vendor/marked.js' } });

export function AdminHead({ title }: { title: string }) {
  return <>
    <meta charSet="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>{title}</title>
    <script dangerouslySetInnerHTML={{ __html: THEME }} />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href={asset('/css/fonts.css')} />
    <link rel="stylesheet" href={asset('/css/tokens.css')} />
    <link rel="stylesheet" href={asset('/css/components.css')} />
    <link rel="stylesheet" href={asset('/css/main.css')} />
    <link rel="stylesheet" href={asset('/css/admin.css')} />
    <script type="importmap" dangerouslySetInnerHTML={{ __html: IMPORTS }} />
  </>;
}
