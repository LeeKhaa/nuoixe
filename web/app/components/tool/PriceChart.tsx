// Biểu đồ giá xăng, dầu các kỳ (tọa độ, nhãn đã tính sẵn ở model bieudo.js)
type Point = { label: string; value: number; cx: number; cy: number; last: boolean; showValue: boolean };
type Line = { id: 'xang' | 'dau'; name: string; path: string; points: Point[] };
export type Chart = { w: number; h: number; base: number; lines: Line[]; labels: { text: string; x: number }[] };

const so = (n: number) => n.toLocaleString('vi-VN');

export function PriceChart({ c, kind }: { c: Chart; kind: 'd' | 'm' }) {
  return (
    <svg className={`gx-chart gx-chart--${kind}`} viewBox={`0 0 ${c.w} ${c.h}`} role="img" aria-label={`Biểu đồ giá các kỳ gần nhất: ${c.lines.map((l) => l.name).join(', ')}`}>
      <line x1="0" x2={c.w} y1={c.base} y2={c.base} className="gx-axis" />
      {c.labels.map((l) => <text key={l.text} x={l.x} y={c.base} dy="18" className="gx-lbl">{l.text}</text>)}
      {c.lines.map((l) => <g key={l.id} className={`gx-s gx-s--${l.id}`}>
        <path d={l.path} className="gx-line" />
        {l.points.map((p) => <g key={p.label}>
          <circle cx={p.cx} cy={p.cy} r={p.last ? 6 : 4.5} className={`gx-dot${p.last ? ' is-last' : ''}`}><title>{`${l.name}, ${p.label}: ${so(p.value)} đ/lít`}</title></circle>
          {p.showValue && <text x={p.cx} y={p.cy} dy="-12" className={`gx-val${p.last ? ' is-last' : ''}`}>{so(p.value)}</text>}
        </g>)}
      </g>)}
    </svg>
  );
}

export function PriceLegend({ c }: { c: Chart }) {
  return <ul className="gx-key">{c.lines.map((l) => <li key={l.id} className={`gx-s--${l.id}`}>{l.name}</li>)}</ul>;
}
