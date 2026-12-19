// Biểu đồ giá xăng các kỳ (số đã tính sẵn ở controller: toạ độ, nhãn)
type Point = { label: string; text: string; cx: number; cy: number; last: boolean; showValue: boolean; showLabel: boolean };
export type Chart = { w: number; h: number; base: number; path: string; points: Point[] };

export function PriceChart({ c, kind }: { c: Chart; kind: 'd' | 'm' }) {
  return (
    <svg className={`gx-chart gx-chart--${kind}`} viewBox={`0 0 ${c.w} ${c.h}`} role="img" aria-label="Biểu đồ giá xăng các kỳ gần nhất">
      <line x1="0" x2={c.w} y1={c.base} y2={c.base} className="gx-axis" />
      <path d={c.path} className="gx-line" />
      {c.points.map((p) => <g key={p.label}>
        <circle cx={p.cx} cy={p.cy} r={p.last ? 6 : 4.5} className={`gx-dot${p.last ? ' is-last' : ''}`} />
        {p.showValue && <text x={p.cx} y={p.cy} dy="-12" className={`gx-val${p.last ? ' is-last' : ''}`}>{p.text}</text>}
        {p.showLabel && <text x={p.cx} y={c.base} dy="18" className="gx-lbl">{p.label}</text>}
      </g>)}
    </svg>
  );
}
