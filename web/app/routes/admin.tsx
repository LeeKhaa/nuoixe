// /admin: khung trang quản trị (Cloudflare Access chặn, noindex). Màn hình gắn vào <main> qua useAdmin.
import type { Route } from './+types/admin';
import { admin } from '../lib/legacy';
import { AdminNav } from '../components/admin/AdminNav';
import { useAdmin } from '../hooks/useAdmin';

type AdminData = { admin: true; site: { name: string; lang: string }; pageTitle: string };
export const loader = () => ({ admin: true, ...admin.page().data }) as AdminData;

export default function Admin({ loaderData: d }: Route.ComponentProps) {
  const { main, nav, email } = useAdmin();
  return <>
    <div className="ad-shell">
      <AdminNav siteName={d.site.name} current={nav} email={email} />
      <div className="ad-col">
        <div className="ad-banner" id="ad-banner" role="alert" hidden></div>
        <main className="ad-main" id="ad-main" tabIndex={-1} ref={main} suppressHydrationWarning>
          <p className="ad-loading">Đang tải…</p>
        </main>
      </div>
    </div>
    <div className="ad-toast" id="ad-toast" role="status" aria-live="polite"></div>
    <noscript><p className="ad-loading">Trang quản trị cần bật JavaScript.</p></noscript>
  </>;
}
