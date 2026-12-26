// /tim-xe: tìm xe máy (xăng, điện) theo nhu cầu. Bộ lọc ở components/tool/Finder.tsx, chung với /tim-o-to.
import type { Route } from './+types/tim-xe';
import type { ViewData } from '../types/page';
import { ChonXeSteps } from '../components/tool/ChonXeSteps';
import { Finder } from '../components/tool/Finder';
import { XeKind } from '../components/ui/XeKind';
import { congcu } from '../lib/legacy';

export const loader = () => congcu.timXe().data as ViewData;

export default function TimXe({ loaderData: d }: Route.ComponentProps) {
  return (
    <div className="container tool-page">
      <ChonXeSteps at={0} />
      <h1 className="pg-h1">Tìm xe hợp với bạn</h1>
      <XeKind current="xe-may" page="tim-xe" />
      <Finder data={{ groups: d.groups, def: d.def, stops: d.stops, cars: d.cars, ctx: d.ctx }}>
        <p><b>Tổng {d.years} năm</b> = giá lăn bánh + tiền xăng hoặc tiền sạc ({d.days} ngày/tháng, mức hãng công bố, xăng {d.fuelPrice}/lít, {d.fuelNote}; sạc ở nhà, nhà dùng sẵn {d.homeKwh} kWh/tháng). Chưa gồm nhớt, bảo dưỡng, gửi xe, thay pin và chênh giá đại lý.</p>
        <p>Mỗi mẫu lấy phiên bản trong ngân sách, đạt đủ nhu cầu và tốt nhất theo điều bạn ưu tiên. Xét {d.petrolCount} xe xăng Honda, Yamaha và {d.electricCount} xe điện Yamaha, Yadea đang bán. Xe điện không có số nên xếp vào nhóm tay ga.</p>
        <p><b>Bằng lái</b>: A1 cấp từ 01/01/2025 lái xe đến 125 cc hoặc điện đến 11 kW; A1 cấp trước đó lái xe dưới 175 cc hoặc điện dưới 14 kW (Luật 36/2024/QH15, <a href="https://hatinh.gov.vn/vi/bai-viet/giay-phep-lai-xe-cap-truoc-112025-thi-duoc-cap-doi-lai-nhu-the-nao" rel="noopener" target="_blank">Cổng thông tin Hà Tĩnh</a>).</p>
        <p>Xe ghi “đo cách mới” đo mức ăn xăng theo cách mới (UDC) của Honda, thường cao hơn cách đo cũ.</p>
        <ul>{(d.feeRules as { label: string; rule: string; url: string; src: string; date: string }[]).map((r) => <li key={r.label}>{r.label}: {r.rule} Nguồn: <a href={r.url} rel="noopener" target="_blank">{r.src}</a>, tra {r.date}.</li>)}</ul>
      </Finder>
    </div>
  );
}
