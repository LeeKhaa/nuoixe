// Nguồn số liệu và ghi chú giá của trang ô tô, gom vào một khối gập ở cuối trang
import type { Src } from './types';

export const Sources = ({ items, note }: { items: { label: string; list: Src[] }[]; note?: string }) => (
  <details className="oto-src">
    <summary>Nguồn số liệu</summary>
    {note && <p>{note}</p>}
    <dl>{items.filter((i) => i.list.length).map((i) => (
      <div key={i.label}><dt>{i.label}</dt><dd>{i.list.map((s) => <span key={s.url}><a href={s.url} rel="noopener" target="_blank">{s.name}</a>, {s.date}</span>)}</dd></div>
    ))}</dl>
  </details>
);
