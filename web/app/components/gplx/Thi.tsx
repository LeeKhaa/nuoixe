// /…/thi-thu: bốc đề đúng cấu trúc, đếm giờ, chấm khi nộp bài (giống phần mềm thi thật).
// Quy tắc đề chọn theo ngày trên máy người dùng: trang dựng trước ngày đổi quy định vẫn thi đúng đề mới.
import { useEffect, useRef, useState } from 'react';
import type { ViewData } from '../../types/page';
import { addExam, mark, seen, addSeen, resetSeen } from '../../lib/gplx-store';
import { dem } from '../../hooks/useToolPage';
import { useOffline } from '../../hooks/useOffline';
import { GxSrc } from './shared';
import { ruleFor, forHang, makeExam, grade, verdict, describe, soLieuHang } from '../../../../app/models/gplx.model.js';

type Q = { id: number; group: string; q: string; opts: string[]; ans: number; liet?: boolean; img?: { w: number; h: number } };
type Data = { rules: unknown[]; questions: Q[]; groups: Record<string, string>; hangs: string[]; base: string; hrefs?: Record<string, string> };
type Rule = { count: number; minutes: number; pass: Record<string, number>; liet?: boolean };
type Grade = { correct: number; total: number; need: number; passed: boolean; liet: boolean; lietWrong: boolean; wrong: number[] };
type Phase = 'intro' | 'exam' | 'result';

const Img = ({ q }: { q: Q }) => <img className="gx-img" src={`/img/thi-bang-lai/c${q.id}.webp`} width={q.img!.w} height={q.img!.h} alt={`Hình minh họa câu ${q.id}`} />;
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function Thi({ d }: { d: ViewData }) {
  const D = d.gx as Data, store = d.k.store as string;
  const byId = Object.fromEntries(D.questions.map((q) => [q.id, q]));
  const kind = D.base.replace(/^\/thi-bang-lai-?/, '') || 'xe-may';
  const ev = (e: string) => dem(`ev:thi.${kind}.${e}`, true);
  const hangs = d.k.hangs as { h: string; on?: boolean }[];

  const [today, setToday] = useState(''); // ngày giờ Việt Nam, có sau khi trang chạy
  const [hang, setHang] = useState(D.hangs[0]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [ids, setIds] = useState<number[]>([]);
  const [same, setSame] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [cur, setCur] = useState(0);
  const [t, setT] = useState({ start: 0, end: 0, now: 0 });
  const [res, setRes] = useState<{ g: Grade; auto: boolean; spent: number; answers: Record<number, number> } | null>(null);
  const [seenN, setSeenN] = useState(0);
  const h1 = useRef<HTMLHeadingElement>(null);
  const off = useOffline(D.questions);

  useEffect(() => {
    setToday(new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10));
    const asked = new URLSearchParams(location.search).get('hang');
    if (asked && D.hangs.includes(asked)) setHang(asked);
    setSeenN(D.questions.filter((q) => seen(store).has(q.id)).length);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { rule: base, pending } = today ? ruleFor(D.rules, today, D.questions, hang) as { rule: Rule; pending: unknown } : { rule: null, pending: null };
  const rule = base && forHang(base, hang) as Rule;
  const text = base ? describe(base, D.hangs, hang, D.groups, D.questions.length, pending as null) as Record<string, string> : d.r.text;

  // Đồng hồ
  useEffect(() => {
    if (phase !== 'exam') return;
    const id = setInterval(() => setT((x) => ({ ...x, now: Date.now() })), 1000);
    return () => clearInterval(id);
  }, [phase]);
  const left = Math.max(0, Math.round((t.end - t.now) / 1000));

  const start = (again = false) => {
    if (!rule) return;
    const list = again && ids.length ? ids : makeExam(D.questions, rule, Math.random, seen(store)) as number[];
    ev(`bat-dau.${hang.toLowerCase()}`);
    const now = Date.now();
    setIds(list); setSame(again && ids.length > 0); setAnswers({}); setCur(0);
    setT({ start: now, end: now + rule.minutes * 60e3, now });
    setPhase('exam');
    scrollTo(0, 0);
  };

  const submit = (auto = false) => {
    if (phase !== 'exam' || !rule) return;
    const n = ids.length - Object.keys(answers).length;
    if (!auto && n > 0 && !confirm(`Còn ${n} câu chưa trả lời (tính là sai). Nộp bài?`)) return;
    const g = grade(ids, answers, byId, rule, hang) as Grade;
    addExam(store, { at: Date.now(), hang, correct: g.correct, total: g.total, passed: g.passed });
    ev(`${g.passed ? 'dat' : 'truot'}.${hang.toLowerCase()}`);
    for (const id of ids) if (id in answers) mark(store, id, answers[id] === byId[id].ans);
    addSeen(store, ids);
    setSeenN(D.questions.filter((q) => seen(store).has(q.id)).length);
    setRes({ g, auto, spent: Math.min(Date.now(), t.end) - t.start, answers });
    setPhase('result');
    scrollTo(0, 0);
    setTimeout(() => h1.current?.focus());
  };
  if (phase === 'exam' && t.now && left === 0) setTimeout(() => submit(true));

  const choose = (v: number) => { const q = byId[ids[cur]]; if (v >= 1 && v <= q.opts.length) setAnswers({ ...answers, [q.id]: v }); };
  const go = (k: number) => setCur(Math.max(0, Math.min(ids.length - 1, k)));

  // Bàn phím trong bài thi; rời trang khi đang thi thì hỏi lại
  const keys = useRef({ choose, go, cur, phase });
  keys.current = { choose, go, cur, phase };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const k = keys.current;
      if (k.phase !== 'exam' || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest('input, textarea')) return;
      if (/^[1-4]$/.test(e.key)) { k.choose(Number(e.key)); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { k.go(k.cur + 1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { k.go(k.cur - 1); e.preventDefault(); }
    };
    const leave = (e: BeforeUnloadEvent) => { if (keys.current.phase === 'exam') e.preventDefault(); };
    document.addEventListener('keydown', on);
    addEventListener('beforeunload', leave);
    return () => { document.removeEventListener('keydown', on); removeEventListener('beforeunload', leave); };
  }, []);
  useEffect(() => { document.body.classList.toggle('gx-focus', phase === 'exam'); }, [phase]);
  // Đổi câu: ô số câu hiện tại luôn trong hàng số; đã cuộn xuống thì đưa đầu câu hỏi lên lại
  useEffect(() => {
    if (phase !== 'exam') return;
    const b = document.querySelector<HTMLElement>('.gx-grid .is-cur'), grid = b?.parentElement;
    if (b && grid && grid.scrollWidth > grid.clientWidth) grid.scrollTo({ left: b.offsetLeft - grid.clientWidth / 2 + b.offsetWidth / 2 });
    const head = document.querySelector('.site-header')?.getBoundingClientRect().height || 0;
    const top = document.getElementById('gx-exam')!.getBoundingClientRect().top + scrollY - head;
    if (scrollY > top + 1) scrollTo(0, top);
  }, [cur, phase]);

  // Điện thoại: vuốt ngang ở phần câu hỏi để chuyển câu (vuốt trái = câu sau)
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { const p = e.touches[0]; touch.current = { x: p.clientX, y: p.clientY }; };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s0 = touch.current; touch.current = null;
    if (!s0) return;
    const p = e.changedTouches[0], dx = p.clientX - s0.x, dy = p.clientY - s0.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) go(cur + (dx < 0 ? 1 : -1));
  };

  const q = phase === 'exam' ? byId[ids[cur]] : null;
  const done = Object.keys(answers).length;
  const g = res?.g;
  const next = d.r.next as { switches?: boolean; from: string; fromDate: string; count: number; minutes: number; passN: number };
  // Quy định mới đã áp dụng mà hạng đang chọn chưa có đề mới: ghi số liệu của đúng hạng đó
  const pend = (today ? pending : d.r.pending) as { from: string } | null;
  const moi = soLieuHang(pend, hang) as { count: number; minutes: number; pass: number } | null;

  return (
    <div className="container pg gplx gx5 gx-page" data-gx-store={store}>
      <h1 className="pg-h1" id="gx-h1" tabIndex={-1} ref={h1}>{phase === 'exam' ? `Thi thử hạng ${hang}` : phase === 'result' && g ? `Kết quả: ${g.passed ? 'Đạt' : 'Không đạt'}` : `Thi thử bằng lái ${d.k.name}`}</h1>

      <section className="gx-intro" id="gx-intro" hidden={phase !== 'intro'}>
        <div className="gx-rule gx-rule--one"><div>
          <small data-r="hang-since">{text.since}</small>
          <b data-r="hang-head">{text.head}</b>
          <ul><li data-r="hang-info">{text.info}</li>
            <li data-r="hang-struct">{text.struct}</li>
            <li>Giống thi thật: chưa biết đúng sai cho tới khi nộp bài. Hết giờ máy tự nộp.</li></ul>
        </div></div>
        {pend && <div className="alert alert--warning gx-pending"><p>Từ {pend.from.split('-').reverse().join('/')} đề thi{moi ? ` hạng ${hang} gồm ${moi.count} câu, ${moi.minutes} phút, đạt từ ${moi.pass}/${moi.count} câu` : ' đổi theo quy định mới'}. Đề thi thử sẽ chuyển sang cấu trúc mới khi bộ đề mới được ban hành.</p></div>}
        {next?.switches && <div className="alert alert--info gx-pending" data-from={next.from} hidden={!!today && today >= next.from}><p>Từ {next.fromDate} đề thi đổi theo {d.src.tt108.name}: {next.count} câu, {next.minutes} phút, đạt từ {next.passN}/{next.count} câu, không quy định câu điểm liệt. Thi thử tự chuyển sang đề mới từ ngày này.</p></div>}
        <div className="gx-go">
          <div className="chips" data-group="hang" aria-label="Hạng bằng" hidden={!d.k.multi}>{hangs.map((x) => <button className="chip" type="button" data-v={x.h} key={x.h} aria-pressed={x.h === hang} onClick={() => setHang(x.h)}>Hạng {x.h}</button>)}</div>
          <button className="btn btn--primary btn--lg" type="button" id="gx-start" onClick={() => start()}>Bắt đầu thi</button>
        </div>
        <p className="gx-small gx-seen" data-r="seen" hidden={!seenN}>Đã gặp <b data-r="seen-n">{seenN ? `${seenN}/${D.questions.length}` : ''}</b> câu trong các đề trước.<span data-r="seen-t">{!seenN ? '' : seenN >= D.questions.length ? ' Bạn đã gặp hết bộ câu, đề mới bốc ngẫu nhiên.' : ' Đề mới ưu tiên câu bạn chưa gặp.'}</span> <button className="gx-seen__reset" type="button" data-r="seen-reset" onClick={() => { if (confirm('Xóa danh sách câu đã gặp và bắt đầu lại từ đầu?')) { resetSeen(store); setSeenN(0); } }}>Làm lại từ đầu</button></p>
        <div className={`gx-off js-only${off.state === 'done' ? ' is-done' : ''}`} id="gx-off" hidden={off.state === 'none'}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={off.state === 'done' ? 'M5 12l5 5 9-10' : 'M12 3v12M7 10l5 5 5-5M5 19h14'} /></svg>
          <div><b data-r="off-title">{off.state === 'done' ? 'Đã lưu để thi khi không có mạng' : 'Thi khi không có mạng'}</b><p className="gx-small" data-r="off-text">{off.text || `Lưu trang này và ${d.off.images} hình câu hỏi (khoảng ${d.off.mb} MB) vào máy. Sau đó mở trang này khi mất mạng vẫn thi được.`}</p></div>
          {off.state !== 'done' && <button className="btn btn--secondary btn--sm" type="button" data-r="off-save" disabled={off.state === 'saving'} aria-busy={off.state === 'saving' || undefined} onClick={off.save}>{off.state === 'fail' ? 'Thử lại' : 'Lưu vào máy'}</button>}
        </div>
        <noscript><p className="alert alert--warning">Cần bật JavaScript để thi thử. Bạn vẫn có thể <a href={d.k.base}>học theo chương</a>.</p></noscript>
      </section>

      <section className="gx-exam" id="gx-exam" hidden={phase !== 'exam'} aria-label="Bài thi">
        <div className="gx-top"><b data-r="title">Thi thử hạng {phase === 'exam' ? hang : d.k.first}</b><span className="gx-muted" data-r="sub">{q && rule ? `${same ? 'Thi lại đề vừa làm' : 'Đề ngẫu nhiên'} · ${ids.length} câu · đạt từ ${rule.pass[hang]}` : ''}</span><span className={`gx-time${q && left <= 60 ? ' is-low' : ''}`} data-r="time" role="timer" aria-label="Thời gian còn lại">{q ? mmss(left) : ''}</span></div>
        <div className="gx-side">
          <div className="gx-grid" data-r="grid" aria-label="Chọn câu">{q && ids.map((id, k) => <button type="button" key={k} data-k={k} aria-label={`Câu ${k + 1}`} className={[id in answers && 'is-done', k === cur && 'is-cur'].filter(Boolean).join(' ') || undefined} aria-current={k === cur || undefined} onClick={() => go(k)}>{k + 1}</button>)}</div>
          <p className="gx-legend"><span data-r="count">{q ? `Đã trả lời ${done}/${ids.length}` : ''}</span><span>Phím 1–4: chọn ý · ← →: chuyển câu</span></p>
          <button className="btn btn--secondary btn--block" type="button" data-r="submit" onClick={() => submit()}>Nộp bài</button>
        </div>
        <div className="gx-main" data-r="main" aria-live="polite" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>{q && <>
          <p className="gx-q"><small>Câu {cur + 1}/{ids.length} · {D.groups[q.group]}</small>{q.q}</p>
          {q.img && <Img q={q} />}
          <ol className="gx-opts">{q.opts.map((o, i) => <li key={i}><button className="gx-opt" type="button" data-v={i + 1} aria-pressed={answers[q.id] === i + 1} onClick={() => choose(i + 1)}><kbd>{i + 1}</kbd><span>{o}</span></button></li>)}</ol>
        </>}</div>
        <div className="gx-nav"><button className="btn btn--secondary" type="button" data-r="prev" disabled={!!q && cur === 0} onClick={() => go(cur - 1)}>← Câu trước</button><span className="gx-hint">Chưa chấm cho tới khi nộp bài</span><button className="btn btn--primary" type="button" data-r="next" onClick={() => (cur === ids.length - 1 ? submit() : go(cur + 1))}>{q && cur === ids.length - 1 ? 'Nộp bài' : 'Câu sau →'}</button></div>
      </section>

      <section className="gx-hero" id="gx-result" hidden={phase !== 'result'}>
        <div>
          <div className={`alert${g ? (g.passed ? ' alert--success' : ' alert--danger') : ''}`} data-r="verdict"><p>{g && `${res!.auto ? 'Hết giờ, máy tự nộp bài. ' : ''}${verdict(g)} Hạng ${hang} đạt khi đúng từ ${g.need}/${g.total} câu${g.liet ? ' và không sai câu điểm liệt' : ''}.`}</p></div>
          <section className="tk-card" aria-labelledby="gx-wrong-h"><div className="tk-card__h"><h2 id="gx-wrong-h" data-r="wrong-h">{g ? (g.wrong.length ? `${g.wrong.length} câu sai` : 'Không sai câu nào') : ''}</h2></div>
            <div className="gx-review" data-r="review">{g && g.wrong.map((id) => {
              const x = byId[id], mine = res!.answers[id];
              return <article className="gx-card is-done" key={id}>
                <p className="gx-q"><small><a href={D.hrefs?.[id] || `${D.base}/cau-${id}`}>Câu {id}</a> · {D.groups[x.group]}{x.liet && rule?.liet && <> <span className="badge badge--danger">Điểm liệt</span></>}</small>{x.q}</p>
                {x.img && <Img q={x} />}
                <ol className="gx-opts">{x.opts.map((o, i) => {
                  const n = i + 1, right = n === x.ans, me = mine === n;
                  return <li key={n}><div className={`gx-opt${right ? ' is-right' : ''}${me && !right ? ' is-wrong' : ''}`}><kbd>{n}</kbd><span>{o}{right && <> <b className="gx-tag">✓ Đáp án đúng</b></>}{me && !right && <> <b className="gx-tag">✗ Bạn chọn</b></>}</span></div></li>;
                })}</ol>
                {!(id in res!.answers) && <p className="gx-small">Bạn chưa trả lời câu này (tính là sai).</p>}
              </article>;
            })}</div></section>
        </div>
        <aside className="gx-start"><h2>Điểm</h2><div className="gx-score" data-r="score">{g && `${g.correct}/${g.total}`}</div><p className="gx-small" data-r="spent">{res && `Thời gian làm: ${Math.floor(res.spent / 60000)} phút ${Math.round((res.spent % 60000) / 1000)} giây`}</p>
          <div className="gx-again"><button className="btn btn--secondary" type="button" data-r="retry" onClick={() => start(true)}>Thi lại</button><button className="btn btn--primary" type="button" data-r="again" onClick={() => start()}>Thi đề khác</button></div><a className="gx-back" href={d.k.base}>Học theo chương</a></aside>
      </section>
      <GxSrc d={d} />
    </div>
  );
}
