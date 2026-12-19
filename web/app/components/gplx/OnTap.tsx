// /…/on-tap, /…/luyen-sa-hinh: ôn từng câu (câu làm sai, chưa làm, sa hình, điểm liệt).
// Chọn ý là biết đúng sai ngay, lưu tiến độ trên máy. Phím 1–4 chọn ý, Enter sang câu tiếp.
import { useEffect, useRef, useState } from 'react';
import type { ViewData } from '../../types/page';
import { load, mark, registerSw, type Store } from '../../lib/gplx-store';
import { GxSrc } from './shared';

type Q = { id: number; group: string; q: string; opts: string[]; ans: number; liet?: boolean; img?: { w: number; h: number } };
type Data = { mode: string; base: string; hrefs?: Record<string, string>; questions: Q[]; groups: Record<string, string> };

const POOL: Record<string, (D: Data, s: Store) => Q[]> = {
  sai: (D, s) => D.questions.filter((q) => s.hoc[q.id] === 0),
  'chua-lam': (D, s) => D.questions.filter((q) => !(q.id in s.hoc)),
  'sa-hinh': (D) => D.questions.filter((q) => q.group === 'sa-hinh'),
  liet: (D) => D.questions.filter((q) => q.liet),
};
const EMPTY: Record<string, string> = {
  sai: 'Chưa có câu nào làm sai. Câu bạn làm sai khi học theo chương, thi thử hay ôn ở đây sẽ hiện ra để ôn lại.',
  'chua-lam': 'Bạn đã làm hết các câu. Chuyển sang "Câu làm sai" để ôn lại câu chưa chắc.',
};
const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function OnTap({ d }: { d: ViewData }) {
  const D = d.gx as Data, store = d.k.store as string;
  const [st, setSt] = useState<Store | null>(null);
  const [mode, setMode] = useState(D.mode);
  const [list, setList] = useState<Q[]>([]);
  const [pos, setPos] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState({ ok: 0, bad: 0 });
  const nextBtn = useRef<HTMLButtonElement>(null);
  const one = useRef<HTMLDivElement>(null);

  const start = (m: string, s = load(store)) => {
    // Câu sai, chưa làm: theo thứ tự bộ đề; sa hình, điểm liệt: xáo ngẫu nhiên
    const pool = POOL[m](D, s);
    setMode(m); setList(m === 'sai' || m === 'chua-lam' ? pool : shuffle(pool.slice())); setPos(0); setPicked(null);
  };
  useEffect(() => { registerSw(); const s = load(store); setSt(s); start(D.mode, s); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const q = st ? list[pos] : undefined;
  const answer = (v: number) => {
    if (!q || picked !== null) return;
    const right = v === q.ans;
    setPicked(v);
    setScore((s) => (right ? { ...s, ok: s.ok + 1 } : { ...s, bad: s.bad + 1 }));
    setSt(mark(store, q.id, right));
    setTimeout(() => nextBtn.current?.focus({ preventScroll: true }));
  };
  const next = () => {
    if (picked === null) return;
    if (pos < list.length - 1) { setPos(pos + 1); setPicked(null); } else start(mode);
    one.current?.scrollIntoView({ block: 'nearest' });
  };
  const keys = useRef({ answer, next });
  keys.current = { answer, next };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as Element;
      if (e.altKey || e.ctrlKey || e.metaKey || t.closest('input, textarea, select')) return;
      if (/^[1-4]$/.test(e.key)) keys.current.answer(Number(e.key));
      else if (e.key === 'Enter' && !t.closest('a, button')) { e.preventDefault(); keys.current.next(); }
    };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
  }, []);

  return (
    <div className="container pg gplx gx5" data-gx-store={store}>
      <h1 className="pg-h1">{d.h1}</h1>
      <nav className="chips gx-chaps" id="gx-modes" aria-label="Chế độ ôn">{(d.modes as { v: string; label: string; on?: boolean }[]).map((m) => <button className="chip" type="button" data-v={m.v} key={m.v} aria-pressed={st ? mode === m.v : !!m.on} onClick={() => start(m.v)}>{m.label} <span data-r="n">{st ? `(${POOL[m.v](D, st).length})` : ''}</span></button>)}</nav>
      <div className="gx-layout">
        <div>
          <div className="gx-list" id="gx-one" aria-live="polite" ref={one}>{q && <article className={`gx-card${picked !== null ? ' is-done' : ''}`} key={`${mode}-${pos}-${q.id}`}>
            <p className="gx-q"><small><a href={D.hrefs?.[q.id] || `${D.base}/cau-${q.id}`}>Câu {q.id}</a> · {D.groups[q.group] || ''}{q.liet && <> <span className="badge badge--danger">Điểm liệt</span></>}</small>{q.q}</p>
            <div className={`gx-body${q.img ? ' has-img' : ''}`}>
              {q.img && <img className="gx-img" src={`/img/thi-bang-lai/c${q.id}.webp`} width={q.img.w} height={q.img.h} alt={`Hình minh họa câu ${q.id}`} />}
              <div className="gx-col">
                <ol className="gx-opts">{q.opts.map((t, k) => {
                  const n = k + 1, done = picked !== null;
                  return <li key={n}><button className={`gx-opt${done && n === q.ans ? ' is-right' : ''}${done && n === picked && picked !== q.ans ? ' is-wrong' : ''}`} type="button" data-v={n} disabled={done} aria-pressed={done ? n === picked : undefined} onClick={() => answer(n)}><kbd>{n}</kbd><span>{t}</span></button></li>;
                })}</ol>
                {picked !== null && <p className={`gx-verdict ${picked === q.ans ? 'is-ok' : 'is-bad'}`}>{picked === q.ans ? 'Đúng.' : `Sai. Đáp án đúng: ${q.ans}. ${q.opts[q.ans - 1]}`}</p>}
              </div>
            </div>
          </article>}</div>
          <div className="gx-empty alert alert--info" id="gx-empty" hidden={!st || !!q}><p data-r="text">{st && !q ? EMPTY[mode] || 'Không có câu nào.' : ''}</p></div>
          <div className="gx-nav" id="gx-nav" hidden={!q}><span className="gx-hint" data-r="pos">{q ? `Câu ${pos + 1}/${list.length}` : ''}</span><button className="btn btn--primary" type="button" data-r="next" ref={nextBtn} disabled={picked === null} onClick={next}>{!q || pos < list.length - 1 ? 'Câu tiếp →' : 'Làm lại từ đầu'}</button></div>
          <noscript><p className="alert alert--warning">Cần bật JavaScript để ôn tập. Bạn vẫn có thể <a href={d.k.base}>học theo chương</a>.</p></noscript>
        </div>
        <aside className="gx-aside" aria-labelledby="gx-aside-h">
          <div className="gx-start">
            <h2 id="gx-aside-h">Lượt ôn này</h2>
            <p className="gx-score gx-score--sm" data-r="score">{score.ok} đúng · {score.bad} sai</p>
            <p className="gx-small">Phím 1–4 chọn ý, Enter sang câu tiếp. Kết quả lưu trên máy của bạn: câu sai làm đúng lại sẽ rời danh sách câu sai.</p>
            <a className="btn btn--primary btn--block" href={`${d.k.base}/thi-thu`}>Thi thử đề ngẫu nhiên</a>
            <ul className="pg-list"><li><a href={`${d.k.base}/meo-nho`}>Mẹo nhớ nhanh</a></li><li><a href={d.k.base}>Ôn tập hạng {d.k.first}</a></li></ul>
          </div>
        </aside>
      </div>
      <GxSrc d={d} />
    </div>
  );
}
