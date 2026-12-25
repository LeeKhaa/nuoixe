// Bảng ô tô: ảnh, tên, kiểu dáng, nhiên liệu, số chỗ, giá. show: số dòng hiện sẵn (dòng sau ẩn khi có JS).
import { CarCell } from './CarCell';
import type { Card } from './types';

export const CarTable = ({ cars, caption, show = Infinity }: { cars: Card[]; caption: string; show?: number }) => (
  <div className="table-wrap"><table className="table oto-table oto-money">
    <caption className="visually-hidden">{caption}</caption>
    <thead><tr><th scope="col">Mẫu xe</th><th scope="col" className="hide-sm">Kiểu dáng</th><th scope="col" className="hide-sm">Nhiên liệu</th><th scope="col" className="hide-sm">Số chỗ</th><th scope="col" className="is-num">Giá niêm yết</th><th scope="col" className="is-num hide-sm">Lăn bánh Hà Nội từ</th></tr></thead>
    <tbody>
      {cars.map((c, i) => <tr key={c.slug} className={i >= show ? 'is-more' : undefined}>
        <th scope="row"><CarCell car={c} sub={<><span className="oto-cell__n">{c.versions > 1 && `${c.versions} phiên bản`}</span><span className="oto-cell__body">{c.body}</span></>} /></th>
        <td className="hide-sm">{c.body}</td>
        <td className="hide-sm">{c.fuel}</td>
        <td className="hide-sm">{c.seats?.replace(' chỗ', '') || '–'}</td>
        <td className="is-num is-strong">{c.price}</td>
        <td className="is-num hide-sm">{c.lb || '–'}</td>
      </tr>)}
    </tbody>
  </table></div>
);
