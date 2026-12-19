// Mọi trang /thi-bang-lai…: loader tìm trang trong bảng đường dẫn cũ (app/routes.js) và gọi controller của nó,
// component chọn giao diện theo loại trang (tổng quan, ôn tập hạng, chương, bộ câu, từng câu, mẹo, ôn tập, thi thử).
import type { Route } from './+types/gplx';
import type { ViewData } from '../types/page';
import { legacyRoutes } from '../lib/legacy';
import { Chung } from '../components/gplx/Chung';
import { Hub } from '../components/gplx/Hub';
import { Chapter } from '../components/gplx/Chapter';
import { Bank } from '../components/gplx/Bank';
import { Cau } from '../components/gplx/Cau';
import { Meo } from '../components/gplx/Meo';
import { OnTap } from '../components/gplx/OnTap';
import { Thi } from '../components/gplx/Thi';

const VIEWS: Record<string, (p: { d: ViewData }) => React.ReactNode> = {
  'gplx-chung': Chung, 'gplx-hub': Hub, 'gplx-chuong': Chapter, 'gplx-bo': Bank,
  'gplx-cau': Cau, 'gplx-meo': Meo, 'gplx-on-tap': OnTap, 'gplx-thi': Thi,
};

export const loader = async ({ request }: Route.LoaderArgs) => {
  const path = new URL(request.url).pathname.replace(/\.data$/, '').replace(/\/$/, '') || '/'; // lúc dựng, React Router gọi cả /x.data
  const r = (legacyRoutes as { path: string; handler: () => unknown }[]).find((x) => x.path === path);
  if (!r) throw new Response('Không có trang', { status: 404 });
  const { view, data } = (await r.handler()) as { view: string; data: ViewData };
  const { clientJson, ...d } = data;
  return { ...d, view: view.replace('pages/', ''), ...(clientJson ? { gx: JSON.parse(clientJson) } : {}) } as ViewData;
};

export default function Gplx({ loaderData: d }: Route.ComponentProps) {
  const View = VIEWS[d.view as string];
  return <View d={d as unknown as ViewData} />;
}
