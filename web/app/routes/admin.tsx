// /admin: trang quản trị (Cloudflare Access chặn, noindex). Mọi màn hình là React (web/app/admin/screens),
// gọi API của Worker (/api/admin/*). Chỉ chạy trên trình duyệt: lúc dựng chỉ ra khung.
import { lazy, Suspense } from 'react';
import type { Route } from './+types/admin';
import { admin } from '../lib/legacy';
import { AdminNav } from '../components/admin/AdminNav';
import { useAdmin } from '../hooks/useAdmin';
import { Banners, Loading, Toasts } from '../admin/ui';

type AdminData = { admin: true; site: { name: string; lang: string }; pageTitle: string };
export const loader = () => ({ admin: true, ...admin.page().data }) as AdminData;

const S = {
  overview: lazy(() => import('../admin/screens/Overview')),
  posts: lazy(() => import('../admin/screens/Posts')),
  editor: lazy(() => import('../admin/screens/Editor')),
  runs: lazy(() => import('../admin/screens/Runs')),
  content: lazy(() => import('../admin/screens/Content')),
  review: lazy(() => import('../admin/screens/Review')),
  data: lazy(() => import('../admin/screens/Data')),
  chat: lazy(() => import('../admin/screens/Chat')),
  seo: lazy(() => import('../admin/screens/Seo')),
  plan: lazy(() => import('../admin/screens/Plan')),
  usage: lazy(() => import('../admin/screens/Usage')),
  audit: lazy(() => import('../admin/screens/Audit')),
  log: lazy(() => import('../admin/screens/Log')),
  guide: lazy(() => import('../admin/screens/Guide')),
} as const;

export default function Admin({ loaderData: d }: Route.ComponentProps) {
  const { route, email } = useAdmin();
  const Screen = route ? S[route.screen as keyof typeof S] : null;
  return <>
    <div className="ad-shell">
      <AdminNav siteName={d.site.name} current={route?.nav || ''} email={email} />
      <div className="ad-col">
        <Banners />
        <main className="ad-main" id="ad-main" tabIndex={-1}>
          {Screen && route ? <Suspense fallback={<Loading />}><Screen key={`${route.screen}|${route.arg ?? ''}|${route.q}`} q={route.q} arg={route.arg} /></Suspense> : <Loading />}
        </main>
      </div>
    </div>
    <Toasts />
    <noscript><p className="ad-loading">Trang quản trị cần bật JavaScript.</p></noscript>
  </>;
}
