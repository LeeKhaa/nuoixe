// Khung HTML chung. Dữ liệu trang (tiêu đề, menu…) lấy từ loader của trang đang mở.
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useMatches } from 'react-router';
import type { ReactNode } from 'react';
import type { PageData } from './types/page';
import { DocumentHead } from './components/layout/DocumentHead';
import { SiteHeader } from './components/layout/SiteHeader';
import { SiteFooter } from './components/layout/SiteFooter';
import { ChatWidget } from './components/layout/ChatWidget';
import { ToTop } from './components/layout/ToTop';
import { ToolPosts } from './components/layout/ToolPosts';
import { useToolPage } from './hooks/useToolPage';
import { ResultBar } from './components/tool/ResultBar';
import { AdminHead } from './components/admin/AdminHead';

const usePage = () => useMatches().map((m) => m.loaderData as PageData | undefined).filter((x) => x?.site).at(-1);

export function Layout({ children }: { children: ReactNode }) {
  const d = usePage();
  // Trang quản trị: khung riêng, không đầu trang, chân trang, trợ lý
  if (d && (d as { admin?: boolean }).admin) return (
    <html lang={d.site.lang || 'vi'} data-theme="light" suppressHydrationWarning>
      <head><AdminHead title={d.pageTitle} /><Meta /><Links /></head>
      <body className="ad">{children}<Scripts /></body>
    </html>
  );
  return (
    <html lang={d?.site.lang || 'vi'} data-theme="light" suppressHydrationWarning>
      <head>
        {d && <DocumentHead d={d} />}
        <Meta />
        <Links />
      </head>
      <body>
        <a className="skip-link" href="#noi-dung">Bỏ qua, tới nội dung</a>
        {d && <SiteHeader site={d.site} nav={d.nav} menu={d.menu} menuCurrent={d.menuCurrent} />}
        <main id="noi-dung">{children}{d && <ToolPosts posts={d.toolPosts as never} hub={d.toolHub} />}</main>
        {d && <SiteFooter site={d.site} menu={d.menu} nav={d.nav} hubs={d.hubs} />}
        {d && <ResultBar />}
        {d?.site.chatEnabled && !d.noindex && <ChatWidget turnstile={d.site.turnstileSiteKey} />}
        {d && <ToTop />}
        {d?.site.analyticsToken && <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon={JSON.stringify({ token: d.site.analyticsToken })} />}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  useToolPage();
  return <Outlet />;
}
