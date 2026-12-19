// /…/<n>-cau: tất cả câu của bộ đề. Tìm theo chữ (có hoặc không dấu) hoặc số câu, lọc, bật đáp án,
// trạng thái từng câu đọc từ máy người dùng. Từ khóa giữ trên địa chỉ (?q=).
import { Fragment, useEffect, useMemo, useState } from 'react';
import type { ViewData } from '../../types/page';
import { load, type Store } from '../../lib/gplx-store';
import { GxSrc } from './shared';

type Row = { id: string; href: string; q: string; ans: number; ansText: string; liet?: boolean; img?: unknown };
type Group = { slug: string; label: string; count: number; rows: Row[] };
const LOC = [['', 'Tất cả'], ['chua', 'Chưa làm'], ['sai', 'Làm sai'], ['liet', 'Điểm liệt'], ['hinh', 'Có hình']];
const fold = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// Tô chữ khớp: tìm trên bản bỏ dấu, tô đúng vị trí đó trong câu gốc (chỉ khi bỏ dấu không đổi độ dài)
function Marked({ text, k }: { text: string; k: string }) {
  const f = fold(text);
  if (!k || f.length !== text.length) return <>{text}</>;
  const out = [];
  let i = 0, j;
  while ((j = f.indexOf(k, i)) !== -1) { out.push(text.slice(i, j), <mark key={j}>{text.slice(j, j + k.length)}</mark>); i = j + k.length; }
  out.push(text.slice(i));
  return <>{out.map((x, n) => <Fragment key={n}>{x}</Fragment>)}</>;
}

export function Bank({ d }: { d: ViewData }) {
  const groups = d.groups as Group[];
  const total = d.total as number;
  const [st, setSt] = useState<Store | null>(null);
  const [q, setQ] = useState('');
  const [key, setKey] = useState(''); // từ khóa đã áp dụng (chậm 120 ms sau khi gõ)
  const [loc, setLoc] = useState('');
  const [ans, setAns] = useState(false);
  const [cur, setCur] = useState('');

  useEffect(() => {
    setSt(load(d.k.store));
    const s = new URLSearchParams(location.search).get('q');
    if (s) { setQ(s); setKey(s); }
  }, [d.k.store]);
  useEffect(() => { const t = setTimeout(() => setKey(q), 120); return () => clearTimeout(t); }, [q]);
  useEffect(() => {
    if (!st) return;
    const u = new URL(location.href);
    if (key.trim()) u.searchParams.set('q', key.trim()); else u.searchParams.delete('q');
    history.replaceState(null, '', u);
  }, [key, st]);
  // Mục lục: sáng chương đang xem
  useEffect(() => {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setCur(e.target.id); }, { rootMargin: '-30% 0px -60% 0px' });
    for (const g of groups) { const s = document.getElementById(g.slug); if (s) io.observe(s); }
    return () => io.disconnect();
  }, [groups]);

  const hay = useMemo(() => new Map(groups.flatMap((g) => g.rows).map((r) => [r.id, fold(`${r.q} Đáp án ${r.ans}. ${r.ansText}`)])), [groups]);
  const k = fold(key.trim());
  const num = (k.match(/^(?:cau\s*)?(\d{1,3})$/) || [])[1];
  const on = (r: Row) => {
    const v = st?.hoc[r.id];
    const okLoc = !loc || (loc === 'chua' && v === undefined) || (loc === 'sai' && v === 0) || (loc === 'liet' && r.liet) || (loc === 'hinh' && !!r.img);
    return okLoc && (!k || (num ? String(r.id) === num : hay.get(r.id)!.includes(k)));
  };
  const shown = groups.reduce((n, g) => n + g.rows.filter(on).length, 0);
  const done = st ? groups.reduce((n, g) => n + g.rows.filter((r) => r.id in st.hoc).length, 0) : 0;
  const count = k || loc ? `${shown.toLocaleString('vi-VN')} / ${total} câu` : `${total} câu${done ? ` · đã làm ${done.toLocaleString('vi-VN')}` : ''}`;

  return (
    <div className="container pg gplx gb" data-gx-store={d.k.store}>
      <h1 className="pg-h1">{total} câu hỏi thi bằng lái {d.k.bank}</h1>
      <div className="gb-grid">
        <aside className="gb-toc" aria-label="Chương">
          <h2>Chương</h2>
          <nav>{groups.map((g) => <a href={`#${g.slug}`} data-toc={g.slug} key={g.slug} aria-current={cur === g.slug || undefined}>{g.label}<span>{g.count}</span></a>)}</nav>
          <div className="gb-tocx">
            <h2>Hạng dùng bộ này</h2>
            <p className="gb-hangs">{(d.hangs as { href: string; h: string }[]).map((h) => <a href={h.href} key={h.href}>{h.h}</a>)}</p>
            <a className="btn btn--primary btn--block" href={`${d.k.base}/thi-thu`}>Thi thử</a>
            <a className="gb-back" href={d.firstHref}>Ôn tập hạng {d.first}</a>
          </div>
        </aside>
        <div className="gb-main">
          <div className="gb-bar" role="search">
            <div className="gb-row">
              <label className="visually-hidden" htmlFor="gb-q">Tìm câu hỏi</label>
              <input className="gs-q" id="gb-q" type="search" placeholder="Tìm theo chữ trong câu hỏi, đáp án hoặc số câu" autoComplete="off" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} />
              <label className="gb-sw"><input type="checkbox" id="gb-ans" checked={ans} onChange={(e) => setAns(e.target.checked)} /><span>Hiện đáp án đúng</span></label>
            </div>
            <div className="gb-row">
              <div className="chips" data-group="loc">{LOC.map(([v, l]) => <button className="chip" type="button" data-v={v} key={v} aria-pressed={loc === v} onClick={() => setLoc(v)}>{l}</button>)}</div>
              <p className="gb-count" id="gb-count" aria-live="polite">{count}</p>
            </div>
          </div>
          <div className={`gb-list${ans ? '' : ' is-noans'}`} id="gb-list">
            {groups.map((g) => <section className="gb-ch" id={g.slug} aria-labelledby={`h-${g.slug}`} key={g.slug} hidden={!g.rows.some(on)}>
              <h2 id={`h-${g.slug}`}>{g.label} <span>{g.count} câu</span></h2>
              <ol>{g.rows.map((r) => {
                const v = st?.hoc[r.id];
                return <li data-id={r.id} {...(r.liet ? { 'data-liet': '' } : {})} {...(r.img ? { 'data-img': '' } : {})} key={r.id} hidden={!on(r)}><a href={r.href}><b>Câu {r.id}</b><span className="gb-q"><span data-t=""><Marked text={r.q} k={num ? '' : k} /></span><em className="gb-ans">Đáp án {r.ans}. {r.ansText}</em>{r.liet && <small className="gb-liet">Điểm liệt</small>}{!!r.img && <small>Có hình</small>}</span>
                  <i data-st="" className={v === 1 ? 'is-ok' : v === 0 ? 'is-bad' : undefined}>{!st ? '' : v === 1 ? 'Đúng' : v === 0 ? 'Sai' : 'Chưa làm'}</i></a></li>;
              })}</ol>
            </section>)}
            <p className="gb-empty" id="gb-empty" hidden={shown > 0}>Không có câu nào khớp. Thử bỏ dấu hoặc gõ ít chữ hơn.</p>
          </div>
          <GxSrc d={d} />
        </div>
      </div>
    </div>
  );
}
