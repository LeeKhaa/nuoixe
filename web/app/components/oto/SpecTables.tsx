// Bảng thông số kỹ thuật: mỗi nhóm một khối gập (2 nhóm đầu mở sẵn), mỗi cột một phiên bản đang bán
import type { CSSProperties } from 'react';
import type { Specs } from './types';

export function SpecTables({ specs: s, name }: { specs: Specs | null; name: string }) {
  if (!s) return <p className="muted">Chưa có thông số kỹ thuật của {name}.</p>;
  const many = s.versions.length > 1;
  return <>
    {!s.sold && many && <p className="t-small muted">Tên phiên bản theo trang nguồn thông số, có thể khác bảng giá.</p>}
    {s.missing.length > 0 && <p className="t-small muted">Chưa có thông số bản {s.missing.join(', ')}.</p>}
    <div>{s.groups.map((g) => (
      <details className="spec-group" key={g.name} open={g.open}>
        <summary>{g.name}</summary>
        <div className="table-wrap"><table className={`table spec-table${many ? ' spec-table--multi' : ''}`} style={{ '--n': s.versions.length } as CSSProperties}>
          <caption className="visually-hidden">{g.name} của {name}</caption>
          {many && <thead><tr><th scope="col">Thông số</th>{s.versions.map((v, i) => <th scope="col" key={i}>{v}</th>)}</tr></thead>}
          <tbody>{g.rows.map((r) => (
            <tr key={r.label}><th scope="row">{r.label}</th>{r.cells.map((c, i) => <td key={i} className={`spec-cell spec-cell--${c.kind}`}>{c.text}</td>)}</tr>
          ))}</tbody>
        </table></div>
      </details>
    ))}</div>
  </>;
}
