// Ô chọn mẫu ô tô, nhóm theo hãng (công cụ lăn bánh, trả góp, chi phí, so sánh)
import type { Group } from './types';

export const CarPick = ({ id, label, groups, value, onChange }: { id: string; label: string; groups: Group[]; value: string; onChange: (v: string) => void }) => (
  <div className="field">
    <label className="field__label" htmlFor={id}>{label}</label>
    <select className="select" id={id} name={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {groups.map((g) => <optgroup label={g.brand} key={g.brand}>{g.cars.map((c) => <option value={c.slug} key={c.slug}>{c.label}</option>)}</optgroup>)}
    </select>
  </div>
);
