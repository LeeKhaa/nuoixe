// /tim-o-to: tìm ô tô theo nhu cầu. Bộ lọc ở components/tool/Finder.tsx, chung với /tim-xe.
import type { Route } from './+types/tim-oto';
import type { ViewData } from '../types/page';
import { Finder } from '../components/tool/Finder';
import { FeeRules } from '../components/oto/FeeNote';
import { XeKind } from '../components/ui/XeKind';
import { otoTools } from '../lib/legacy';

export const loader = () => otoTools.timXe().data as unknown as ViewData;

export default function TimOto({ loaderData: d }: Route.ComponentProps) {
  return (
    <div className="container tool-page oto-page">
      <h1 className="pg-h1">Tìm ô tô hợp với bạn</h1>
      <XeKind current="o-to" page="tim-xe" />
      <Finder data={{ groups: d.groups, def: d.def, stops: d.stops, cars: d.cars, ctx: d.ctx }}>
        <p><b>Tổng {d.years} năm</b> = giá lăn bánh + tiền xăng, dầu hoặc tiền sạc ({d.days} ngày/tháng, mức hãng công bố, xăng {d.fuelPrice}/lít{d.dieselPrice && `, dầu ${d.dieselPrice}/lít`}, {d.fuelNote}; sạc ở nhà, nhà dùng sẵn {d.homeKwh} kWh/tháng). Chưa gồm bảo dưỡng, gửi xe, cầu đường, phí đường bộ và bảo hiểm từ năm thứ hai.</p>
        <p>Mỗi mẫu lấy phiên bản trong ngân sách, đạt đủ nhu cầu và tốt nhất theo điều bạn ưu tiên. Xét {d.carCount} mẫu ô tô con, bán tải; không gồm xe tải van và xe 16 chỗ. Bán tải chưa cộng phí đường bộ. Hybrid sạc điện chưa tính tiền đi lại vì mức hãng ghi chưa kể điện đã sạc.</p>
        <p>Thông số từng bản: <a href={d.specSource.url} rel="noopener" target="_blank">{d.specSource.name}</a>. Giá và nguồn giá ghi ở trang từng xe.</p>
        <FeeRules rules={d.feeRules} />
      </Finder>
    </div>
  );
}
