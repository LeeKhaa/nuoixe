// /thi-bang-lai: bảng các hạng bằng (số câu, thời gian, điểm đạt), lưu ý khi thi.
import type { ViewData } from '../../types/page';
import { each } from './shared';

type Row = { h: string; desc: string; count: number; minutes: number; pass: number; href: string; study: string };

export function Chung({ d }: { d: ViewData }) {
  const liet = d.liet as { all?: boolean; none?: boolean; co?: string; khong?: string };
  return (
    <div className="container pg gplx tb">
      <h1 className="pg-h1">Thi thử bằng lái xe</h1>
      <div className="pg-grid">
        <div>
          <div className="table-wrap">
            <table className="dt tb-t">
              <thead><tr><th scope="col">Hạng</th><th scope="col">Loại xe</th><th scope="col" className="is-num">Số câu</th><th scope="col" className="is-num">Thời gian</th><th scope="col" className="is-num">Đạt từ</th><th scope="col"><span className="visually-hidden">Thi thử, ôn tập</span></th></tr></thead>
              {(d.groups as { id: string; name: string; cards: Row[] }[]).map((g) => <tbody id={g.id} key={g.id}>
                <tr className="dt-grp"><th scope="colgroup" colSpan={6}><h2 id={`tb-${g.id}`}>{g.name}</h2></th></tr>
                {g.cards.map((c) => <tr key={c.h}>
                  <th scope="row" className="tb-h">{c.h}</th>
                  <td>{c.desc}</td>
                  <td className="is-num">{c.count}</td>
                  <td className="is-num">{c.minutes} phút</td>
                  <td className="is-num">{c.pass}/{c.count}</td>
                  <td className="tb-act"><a className="btn btn--line" href={c.href} aria-label={`Thi thử hạng ${c.h}`}>Thi thử</a><a href={c.study} aria-label={`Ôn tập hạng ${c.h}`}>Ôn tập</a></td>
                </tr>)}
              </tbody>)}
            </table>
          </div>
          <p className="pg-src">Loại xe từng hạng theo Điều 57 Luật Trật tự, an toàn giao thông đường bộ số 36/2024/QH15. Số chỗ không kể chỗ người lái, khối lượng là khối lượng toàn bộ theo thiết kế.</p>
        </div>
        <aside className="pg-aside tb-notes" aria-label="Lưu ý khi thi">
          <h2>Câu điểm liệt</h2>
          {liet.all ? <p>Mỗi đề có 1 câu điểm liệt. Trả lời sai câu này là trượt dù đủ điểm.</p>
            : <>{!liet.none && <p>Hạng {liet.co}: mỗi đề có 1 câu điểm liệt, trả lời sai là trượt dù đủ điểm.</p>}<p>Hạng {liet.khong}: đề theo quy định mới không quy định câu điểm liệt.</p></>}
          {d.next && <><h2>Từ {d.next}</h2>
            <p>Đề thi đổi theo {d.law}.{each<string>(d.soon).map((s) => ` ${s}`).join('')} Các hạng khác web sẽ cập nhật khi có số liệu đã đối chiếu.</p></>}
          <h2>Thi khi không có mạng</h2>
          <p>Mở trang thi thử, bấm "Lưu vào máy" để thi được cả khi mất mạng.</p>
          <h2>Xem thêm</h2>
          <ul className="pg-list"><li><a href="/le-phi-thi-bang-lai">Lệ phí thi bằng lái</a></li><li><a href="/thi-bang-lai-xe-may">Thi bằng lái xe máy</a></li><li><a href="/thi-bang-lai-o-to">Thi bằng lái ô tô</a></li></ul>
        </aside>
      </div>
    </div>
  );
}
