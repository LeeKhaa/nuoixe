// /bang-so-lieu: bảng ô {{khóa}} cho người viết bài (noindex). Giống app/views/pages/bang-so-lieu.html + public/js/bang-so-lieu.js.
import { useEffect, useMemo, useState } from 'react';
import type { Route } from './+types/bang-so-lieu';
import type { PageData } from '../types/page';
import { blog } from '../lib/legacy';

type Row = { key: string; note: string; value: string | number; ngay?: string | number };
type Data = PageData & {
  count: number; example: string; groups: { name: string; count: number; rows: Row[] }[];
  cars: { slug: string; name: string }[]; firstRows: Row[]; carJson: string;
};
type Cars = { keys: string[]; notes: string[]; values: Record<string, (string | number)[]> };

// Ô <khóa>.ngay (ngày tra) nằm chung dòng với số của nó, không thành dòng riêng
const gopNgay = (rows: Row[]): Row[] => {
  const by = new Map(rows.map((r) => [r.key, r]));
  return rows.filter((r) => !(r.key.endsWith('.ngay') && by.has(r.key.slice(0, -5))))
    .map((r) => { const d = by.get(`${r.key}.ngay`); return d ? { ...r, ngay: d.value } : r; });
};

export const loader = () => {
  const d = blog.soLieu().data as unknown as Data;
  return { ...d, groups: d.groups.map((g) => ({ name: g.name, count: g.rows.length, rows: gopNgay(g.rows) })) };
};

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();

function CopyBtn({ k, label = 'Chép' }: { k: string; label?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(`{{${k}}}`); } catch { /* trình duyệt chặn: vẫn hiện để chép tay */ }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return <button type="button" className="btn btn--secondary btn--sm" data-copy={k} onClick={copy}>{done ? 'Đã chép' : label}</button>;
}

function Table({ rows, words }: { rows: Row[]; words: string[] }) {
  return (
    <div className="table-wrap"><table className="table sl-t t-cards">
      <thead><tr><th scope="col">Ô</th><th scope="col">Ý nghĩa</th><th scope="col" className="is-num">Số hiện tại</th><th scope="col"><span className="visually-hidden">Chép</span></th></tr></thead>
      <tbody>{rows.map((r) => {
        const q = `${r.key} ${r.note}${r.ngay ? ` ${r.key}.ngay ngày tra` : ''}`;
        return (
          <tr key={r.key} hidden={!words.every((w) => fold(q).includes(w))}>
            <td><code>{`{{${r.key}}}`}</code></td><td data-l="">{r.note}</td><td className="is-num" data-l="Số hiện tại">{r.value}{r.ngay && <small className="sl-ngay">tra {r.ngay}</small>}</td>
            <td className="is-num" data-l=""><span className="sl-chep"><CopyBtn k={r.key} />{r.ngay && <CopyBtn k={`${r.key}.ngay`} label="Chép ngày" />}</span></td>
          </tr>
        );
      })}</tbody>
    </table></div>
  );
}

export default function BangSoLieu({ loaderData: d }: Route.ComponentProps) {
  const [car, setCar] = useState(d.cars[0]?.slug || '');
  const [q, setQ] = useState('');
  const words = fold(q).split(/\s+/).filter(Boolean);
  // Điện thoại: các nhóm gập sẵn (trang dài hơn 100 màn), đang tìm thì mở hết
  useEffect(() => {
    if (!matchMedia('(max-width: 899px)').matches) return;
    document.querySelectorAll<HTMLDetailsElement>('details.sl-grp').forEach((el) => { el.open = words.length > 0; });
  }, [words.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  // Số mọi xe gửi gọn 1 khối JSON; chỉ dựng bảng xe đang chọn
  const data = useMemo(() => JSON.parse(d.carJson) as Cars, [d.carJson]);
  const carRows: Row[] = car === d.cars[0]?.slug ? d.firstRows : data.keys.map((k, i) => {
    const key = `${car}.${k}`;
    return { key, note: data.notes[i], value: String(data.values[car]?.[i] ?? '') };
  });
  return (
    <div className="container sl-page">
      <h1 className="sl-page__h">Bảng ô số liệu cho bài viết</h1>
      <p className="sl-page__lead">Gõ ô vào bài, ví dụ <code>{d.example}</code>, web tự điền số mới nhất mỗi lần đăng. Bấm "Chép" để lấy ô. Có {d.count} ô.</p>
      <p className="sl-page__ai"><a className="btn btn--secondary" href="/huong-dan-ai.md" download>Tải file hướng dẫn cho AI</a> <span>Gửi file này cho AI kèm chủ đề, AI sẽ viết bài đúng khuôn và dùng ô số.</span></p>
      <label className="field sl-page__q"><span className="field__label">Tìm ô</span>
        <span className="field__control"><input className="field__input" id="sl-q" type="search" placeholder="Ví dụ: xăng, trả góp, vision" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} /></span></label>

      <section className="sl-sec" aria-labelledby="sl-xe">
        <h2 id="sl-xe">Theo mẫu xe</h2>
        <div className="field sl-page__car"><label className="field__label" htmlFor="sl-car">Chọn xe</label>
          <select className="select" id="sl-car" value={car} onChange={(e) => setCar(e.target.value)}>
            {d.cars.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select></div>
        <Table rows={carRows} words={words} />
      </section>

      {d.groups.map((g) => (
        <details className="sl-sec sl-grp" key={g.name} open>
          <summary><h2>{g.name} <span className="sl-n">{g.count} ô</span></h2></summary>
          <Table rows={g.rows} words={words} />
        </details>
      ))}
    </div>
  );
}
