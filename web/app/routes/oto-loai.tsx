// /o-to/loai/:nhom: ô tô theo nhu cầu (tầm giá, 7 chỗ, SUV, ô tô điện…), sắp theo giá thấp nhất
import type { Route } from './+types/oto-loai';
import type { PageData } from '../types/page';
import { oto } from '../lib/legacy';
import { BrandLinks, type LinkCount } from '../components/oto/BrandLinks';
import { CarTable } from '../components/oto/CarTable';
import type { Card } from '../components/oto/types';

type Data = PageData & { name: string; href: string; cars: Card[]; groups: LinkCount[]; dataDate: string };

export const loader = ({ params }: Route.LoaderArgs) => {
  try { return oto.group(params.nhom).data as Data; } catch { throw new Response('Không có', { status: 404 }); }
};

export default function OtoLoai({ loaderData: d }: Route.ComponentProps) {
  return (
    <div className="container xe-page oto-page">
      <h1 className="pg-h1">{d.name}</h1>
      <CarTable cars={d.cars} caption={`Giá niêm yết ${d.name}, tra ngày ${d.dataDate}`} />
      <p className="tk-links"><a href="/o-to">Lọc trong mọi mẫu ô tô</a><a href="/so-sanh-o-to">So sánh 2 xe</a></p>
      <section aria-labelledby="nhom-khac">
        <h2 className="t-h3" id="nhom-khac">Nhóm khác</h2>
        <BrandLinks brands={d.groups} current={d.href} label="Xe theo nhu cầu" />
      </section>
    </div>
  );
}
