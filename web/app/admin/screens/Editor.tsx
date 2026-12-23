// Trình soạn bài: tiêu đề, nội dung soạn trực quan như Word (lưu xuống vẫn là Markdown, có tab Mã), chèn ô số,
// thông tin bài, xem trước đúng giao diện blog, lưu nháp / đăng / ẩn / hẹn giờ, ảnh, lịch sử và khôi phục bản cũ.
// Bài admin tự viết (tu_viet) đăng thẳng; bài AI viết nháp vẫn kiểm tra theo luật lúc build.
// Khung soạn (contenteditable) không do React vẽ: chỉ dựng lại từ Markdown khi cần (mở bài, từ tab Mã, khôi phục).
import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  fillSafe, unknownKeys, validate, autoDescription, guessCategory, cleanPasted, render, placeImages, postImages, checkPost, slugify, dropImageRef, POST_LIMITS, humanChecks,
} from '../../../../app/models/blog.rules.js';
import { api, ago, meta, setGuard, toast, when, type Meta, type ScreenProps } from '../lib';
import { Busy, Dialog, DlgHead, ErrList, ErrorBox, Loading } from '../ui';
import { toHtml, toMd, cleanPaste, chip } from '../soan.js';
import { RULES as IMG, UploadDialog } from './Upload';
import { DeleteDialog } from './DeletePost';
import { SeoCard } from './Seo';
import { HenBadge, henDefault, henMin, henQuick, untilText } from './hen';

type Faq = { q: string; a: string };
type Post = { title: string; category: string; description: string; summary: string; trai_nghiem: string; tool: string; cars: string[]; faq: Faq[]; draft: boolean; tu_viet: boolean; date: string; updated: string; reviewed: string; anh: any[]; body: string };
export const EMPTY: Post = { title: '', category: '', description: '', summary: '', trai_nghiem: '', tool: '', cars: [], faq: [], draft: true, tu_viet: false, date: '', updated: '', reviewed: '', anh: [], body: '' };
const vnNow = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16);
const OK = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>;

// Kiểm tra như lúc build: errors chặn đăng, notes là gợi ý
export function check(post: Post, slug: string, m: Meta, { publish, manifest = m.images[slug] || null }: { publish: boolean; manifest?: any }) {
  const errors: string[] = [], notes: string[] = [];
  const all = [post.title, post.description, post.summary, post.trai_nghiem || '', post.body, ...post.faq.flatMap((x) => [x.q, x.a])].join('\n');
  for (const k of unknownKeys(all, m.numbers)) errors.push(`Ô số {{${k}}} không có. Bấm “Chèn số liệu” để chọn ô có sẵn.`);
  const f = (s: string) => fillSafe(s, m.numbers);
  const front: any = {
    title: f(post.title), category: post.category, description: f(post.description), summary: f(post.summary),
    tool: post.tool || undefined, cars: post.cars, faq: post.faq.map((x) => ({ q: f(x.q), a: f(x.a) })), date: post.date || vnNow(), anh: post.anh,
    tu_viet: post.tu_viet || undefined,
  };
  const body = f(cleanPasted(post.body));
  if (!front.description) { front.description = autoDescription(body); front.descriptionAuto = true; }
  if (!front.category) front.category = guessCategory(`${front.title} ${body}`);
  const vErrors: string[] = validate(front, '', { cums: m.cums }).map((x: string) => x.replace(/^: /, ''));
  errors.push(...vErrors);
  const images = postImages(slug || 'moi', front.anh, manifest);
  const { html } = render(placeImages(body, images));
  const p = { ...front, html, body, images, imagesMissing: front.anh?.length > 0 && !manifest };
  if (publish && !vErrors.length) errors.push(...checkPost(p, { paths: new Set(m.paths), carSlugs: new Set(m.cars.map((c: any) => c.slug)) }));
  // Bài tự viết: chỉ chặn lỗi làm hỏng bản dựng (thiếu tiêu đề, ô số sai), không gợi ý, không chấm "giống người viết"
  if (post.tu_viet) return { errors, notes, human: [] as any[], html, front };
  if (!post.faq.length) notes.push('Chưa có hỏi đáp (FAQ): Google và trợ lý AI hay lấy phần này.');
  if (!post.summary.trim()) notes.push('Chưa có sapo (đoạn dẫn ở đầu bài).');
  if (front.description.length < 120) notes.push(`Mô tả trên Google mới ${front.description.length} ký tự, nên 120–160.`);
  if (!front.anh?.length) notes.push('Bài chưa có ảnh minh hoạ.');
  if (/\]\((?!https:\/\/|\/|anh-)/.test(post.body)) notes.push('Có link không bắt đầu bằng / hoặc https://');
  return { errors, notes, human: humanChecks(post, front) as { ok: boolean; text: string }[], html, front };
}
type Result = ReturnType<typeof check>;

// Xem trước đúng khung bài blog
export function Preview({ r, p, m, local }: { r: Result; p: Post; m: Meta; local: Record<string, string> }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Ảnh vừa tải lên chưa có trên web (đợi dựng lại): xem bằng bản trong máy
    ref.current?.querySelectorAll('img').forEach((img) => {
      const f = (img.getAttribute('src') || '').split('/').pop()!;
      if (local[f]) { img.src = local[f]; img.closest('picture')?.querySelectorAll('source').forEach((x) => x.remove()); }
    });
    ref.current?.querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', '-1'));
  });
  const t = m.tools[r.front.tool];
  return <article className="bl-art ad-art">
    <header className="bn-art__head">
      <h1 className="bl-art__title">{r.front.title || 'Chưa có tiêu đề'}</h1>
      <p className="bn-by"><b>Admin</b> · <time>{when(p.updated || p.date || vnNow())}</time></p>
      <p className="bn-art__sapo">{r.front.summary || r.front.description}</p>
    </header>
    <div className="post__body" ref={ref} dangerouslySetInnerHTML={{ __html: r.html }} />
    {String(p.trai_nghiem || '').trim() ? <aside className="bn-exp"><b>Trải nghiệm của mình</b><p>{fillSafe(p.trai_nghiem.trim(), m.numbers)}</p></aside> : null}
    {t ? <div className="bn-cta"><span><small>Tự tính với số của bạn</small><b>{t}</b></span><span className="btn btn--primary">Mở công cụ</span></div> : null}
    {r.front.faq.length ? <section className="bl-faq"><h2 className="t-h2">Câu hỏi thường gặp</h2><div className="accordion">{r.front.faq.map((f: Faq, i: number) =>
      <details key={i} className="accordion__item" open><summary>{f.q}</summary><div className="accordion__body"><p>{f.a}</p></div></details>)}</div></section> : null}
  </article>;
}

// Ô chữ tự cao theo nội dung
function Grow(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { const el = ref.current!; el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; }, [props.value]);
  return <textarea ref={ref} className="ad-input ad-ta" {...props} />;
}

function Counter({ n, lim: [a, b], empty }: { n: number; lim: number[]; empty?: string }) {
  if (!n && empty) return <span className="ad-count">{empty}</span>;
  return <span className={`ad-count${n > 0 && (n < a || n > b) ? ' is-bad' : ''}`}>{n}/{b}</span>;
}

function NumDialog({ m, onPick, onClose }: { m: Meta; onPick: (k: string) => void; onClose: () => void }) {
  const [q, setQ] = useState(''); const [car, setCar] = useState('');
  const carName = (s: string) => m.cars.find((c: any) => c.slug === s)?.name || s;
  const fold = (s: string) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
  const rows: any[] = car ? m.carKeys.map(({ k, note }: any) => ({ key: `${car}.${k}`, note, group: carName(car) })) : m.groups.flatMap((g: any) => g.rows.map((r: any) => ({ ...r, group: g.name })));
  const list = rows.filter((r) => r.key in m.numbers && (!q || fold(`${r.key} ${r.note} ${r.group}`).includes(fold(q))));
  return <Dialog onClose={onClose} label="Chèn ô số liệu">
    <DlgHead>Chèn ô số liệu</DlgHead>
    <p className="ad-muted">Ô số tự cập nhật khi giá xăng, giá xe, phí thay đổi. Bấm một dòng để chèn vào chỗ con trỏ.</p>
    <div className="ad-dlg__bar">
      <label className="field__control ad-search"><input className="field__input" type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm: giá xăng, trả góp, Vision…" aria-label="Tìm ô số" /></label>
      <select className="select ad-select" aria-label="Xe" value={car} onChange={(e) => setCar(e.target.value)}><option value="">Số chung</option>{m.cars.map((c: any) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
    </div>
    <div className="ad-dlg__list">{list.length ? list.map((r, i) => <div key={r.key}>
      {i === 0 || list[i - 1].group !== r.group ? <p className="ad-dlg__g">{r.group}</p> : null}
      <button type="button" className="ad-num" onClick={() => onPick(r.key)}><code>{`{{${r.key}}}`}</code><span>{r.note}</span><b>{m.numbers[r.key]}</b></button>
    </div>) : <p className="ad-muted">Không có ô số khớp.</p>}</div>
  </Dialog>;
}

function HistoryDialog({ slug, m, onRestore, onClose }: { slug: string; m: Meta; onRestore: (p: Post, sha: string) => void; onClose: () => void }) {
  const [list, setList] = useState<{ v?: any[]; e?: any }>({});
  const [cur, setCur] = useState<{ sha: string; p?: Post; images?: any; e?: any } | null>(null);
  useEffect(() => { api(`history?slug=${encodeURIComponent(slug)}`).then((r) => setList({ v: r.versions }), (e) => setList({ e })); }, [slug]);
  const open = (sha: string) => {
    setCur({ sha });
    api(`post?slug=${encodeURIComponent(slug)}&ref=${sha}`).then((v) => setCur({ sha, p: { ...EMPTY, ...v.post }, images: v.images }), (e) => setCur({ sha, e }));
  };
  return <Dialog wide onClose={onClose} label="Lịch sử bài">
    <DlgHead>Lịch sử bài</DlgHead>
    <div className="ad-hist">
      <ol className="ad-hist__list">{list.e ? <li><ErrorBox e={list.e} /></li> : !list.v ? <li className="ad-muted">Đang tải…</li>
        : list.v.map((v, i) => <li key={v.sha}><button type="button" aria-current={cur?.sha === v.sha} onClick={() => open(v.sha)}><b>{v.message}</b><small>{v.author} · {when(v.at)}{i === 0 ? ' · bản hiện tại' : ''}</small></button></li>)}</ol>
      <div className="ad-hist__view">{!cur ? <p className="ad-muted">Chọn một phiên bản để xem.</p> : cur.e ? <ErrorBox e={cur.e} /> : !cur.p ? <p className="ad-muted">Đang tải…</p> : <>
        <div className="ad-hist__bar"><span>Bản <code>{cur.sha.slice(0, 7)}</code> · {ago(cur.p.updated || cur.p.date)}</span><button className="btn btn--primary btn--sm" type="button" onClick={() => onRestore(cur.p!, cur.sha)}>Khôi phục bản này</button></div>
        <div className="ad-preview"><Preview r={check(cur.p, slug, m, { publish: false, manifest: cur.images })} p={cur.p} m={m} local={{}} /></div>
      </>}</div>
    </div>
  </Dialog>;
}

function ScheduleDialog({ title, hen, willSave, onGo, onClose }: { title: string; hen: any; willSave: boolean; onGo: (at: string) => Promise<void>; onClose: () => void }) {
  const [at, setAt] = useState(hen?.at || henDefault());
  const [err, setErr] = useState<string[] | null>(null);
  return <Dialog onClose={onClose} label="Hẹn giờ đăng bài">
    <DlgHead>Hẹn giờ đăng bài</DlgHead>
    <p className="ad-dlg__lead"><b>{title || 'Bài mới'}</b></p>
    <label className="ad-lbl ad-lbl--plain" htmlFor="hen-at">Ngày giờ đăng (giờ Việt Nam)</label>
    <input className="ad-input" id="hen-at" type="datetime-local" step={300} min={henMin()} value={at} onChange={(e) => setAt(e.target.value)} autoFocus />
    <div className="ad-chips" role="group" aria-label="Chọn nhanh">{henQuick().map((q) => <button key={q.at} className="chip" type="button" onClick={() => setAt(q.at)}>{q.label}</button>)}</div>
    <ul className="ad-list">
      <li>{willSave ? <>Bài sẽ được <b>lưu nháp</b> trước, rồi hẹn giờ.</> : 'Đến giờ, bản nháp đã lưu sẽ được đăng.'}</li>
      <li>Đăng chậm nhất 5 phút sau giờ hẹn; web cập nhật thêm 1–2 phút.</li>
      <li>Đổi ý: bấm <b>Huỷ hẹn giờ</b>, hoặc <b>Đăng bài</b> để đăng ngay.</li>
    </ul>
    {err ? <p className="ad-bad">{err.map((x, i) => <span key={i}>{i ? <br /> : null}{x}</span>)}</p> : null}
    <div className="ad-dlg__foot">
      <button className="btn btn--secondary btn--sm" type="button" data-close>Huỷ</button>
      <Busy className="btn btn--primary btn--sm" run={async () => {
        if (!at) { setErr(['Chọn ngày giờ đăng.']); return; }
        try { await onGo(at.slice(0, 16)); } catch (e: any) { setErr([e.message, ...(e.data?.errors || [])]); }
      }}>Hẹn giờ</Busy>
    </div>
  </Dialog>;
}

type State = { slug: string | null; sha: string | null; post: Post; hen: any; images: any; local: Record<string, string>; restoredFrom: string | null; newSlug?: string };
const snap = (p: Post, newSlug?: string) => JSON.stringify([p.title, p.category, p.description, p.summary, p.trai_nghiem, p.tool, p.cars, p.faq, p.body, newSlug]);

export default function Editor({ arg }: ScreenProps) {
  const [boot, setBoot] = useState<{ m?: Meta; st?: State; e?: any }>({});
  useEffect(() => {
    (async () => {
      const [m, data] = await Promise.all([meta(), arg ? api(`post?slug=${encodeURIComponent(arg)}`) : { post: { ...EMPTY, tu_viet: true }, sha: null }]);
      // Lịch hẹn đăng của bài nháp (KV); lỗi đọc lịch thì coi như chưa hẹn
      const hen = arg && data.post.draft ? await api('schedule').then((r) => r.items?.[arg] || null, () => null) : null;
      setBoot({ m, st: { slug: arg || null, sha: data.sha, post: { ...EMPTY, ...data.post }, hen, images: arg ? (data.images ?? null) : null, local: {}, restoredFrom: null } });
    })().catch((e) => setBoot({ e }));
  }, [arg]);
  if (boot.e) return <ErrorBox e={boot.e} />;
  if (!boot.m || !boot.st) return <Loading />;
  return <Form m={boot.m} init={boot.st} />;
}

function Form({ m, init }: { m: Meta; init: State }) {
  const [st, setSt] = useState<State>(init);
  const [saved, setSaved] = useState(() => snap(init.post));
  const [tab, setTab] = useState<'write' | 'preview' | 'md'>('write');
  const [busy, setBusy] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[] | null>(null);
  const [dlg, setDlg] = useState<null | 'num' | 'hist' | 'hen' | 'up' | 'del'>(null);
  const [fmt, setFmt] = useState('p');
  const [inTable, setInTable] = useState(false);
  const rte = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const lastField = useRef<string>('body');
  const p = st.post;
  const isNew = !st.slug;
  const dirty = snap(p, st.newSlug) !== saved;
  const dirtyRef = useRef(dirty); dirtyRef.current = dirty;
  useEffect(() => { setGuard(() => dirtyRef.current); return () => setGuard(null); }, []);

  const setPost = useCallback((f: Partial<Post> | ((p: Post) => Partial<Post>)) => {
    setServerErrors(null);
    setSt((s) => ({ ...s, post: { ...s.post, ...(typeof f === 'function' ? f(s.post) : f) } }));
  }, []);
  const effSlug = st.slug || st.newSlug || slugify(p.title || '').slice(0, 80).replace(/-$/, '');
  const deferred = useDeferredValue(st);
  const result = useMemo(() => check(deferred.post, effSlug, m, { publish: true, manifest: deferred.images }), [deferred, effSlug, m]);
  const errs = serverErrors || result.errors;
  const blocked = result.errors.length > 0;

  // ----- Khung soạn trực quan -----
  const imgSrc = useCallback((n: number) => {
    const it = st.images?.items?.[n - 1];
    return it ? (st.local[it.file] || `/img/blog/${st.slug}/${it.file}`) : '';
  }, [st.images, st.local, st.slug]);
  const drawRte = (body = p.body) => {
    const el = rte.current; if (!el) return;
    el.innerHTML = toHtml(body, { imgSrc: imgSrc as any, numbers: m.numbers });
    el.classList.toggle('is-empty', !body.trim());
  };
  useEffect(() => { drawRte(); try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { /* trình duyệt cũ */ } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const syncRte = () => {
    const el = rte.current!;
    const body = toMd(el);
    el.classList.toggle('is-empty', !body.trim() && !el.querySelector('img, table, li'));
    setPost({ body });
  };
  const inRte = (n: Node | null) => !!n && !!rte.current && (n === rte.current || rte.current.contains(n));
  const here = (sel: string) => { const n = range.current?.startContainer; return ((n?.nodeType === 1 ? n : n?.parentElement) as Element | null)?.closest(sel) || null; };
  useEffect(() => {
    const on = () => {
      const s = getSelection();
      if (!s?.rangeCount || !inRte(s.anchorNode)) return;
      range.current = s.getRangeAt(0).cloneRange();
      const h = here('h2, h3, h1, h4');
      setFmt(h ? (h.tagName === 'H3' || h.tagName === 'H4' ? 'h3' : 'h2') : 'p');
      const c = here('td, th'); setInTable(!!c && inRte(c));
    };
    document.addEventListener('selectionchange', on);
    return () => document.removeEventListener('selectionchange', on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const restore = () => {
    const el = rte.current!;
    el.focus();
    if (!range.current || !inRte(range.current.startContainer)) { range.current = document.createRange(); range.current.selectNodeContents(el); range.current.collapse(false); }
    const s = getSelection()!; s.removeAllRanges(); s.addRange(range.current);
  };
  const exec = (c: string, v?: string) => document.execCommand(c, false, v);
  const insertHtml = (html: string) => { restore(); exec('insertHTML', html); syncRte(); };
  const escA = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function addLink() {
    const sel = getSelection();
    const text = sel?.rangeCount && inRte(sel.anchorNode) ? sel.toString() : '';
    const url = prompt('Link tới đâu? Trang trong web bắt đầu bằng / (ví dụ /chi-phi-nuoi-xe), trang ngoài bắt đầu bằng https://', here('a')?.getAttribute('href') || '/');
    if (!url || !url.trim()) return;
    const u = url.trim();
    if (!/^(\/|https:\/\/)/.test(u)) { toast('Link phải bắt đầu bằng / hoặc https://', 'danger'); return; }
    restore();
    if (text) exec('createLink', u);
    else { const t = prompt('Chữ hiện ra cho link:', ''); if (!t) return; exec('insertHTML', `<a href="${escA(u)}">${escA(t)}</a>`); }
    syncRte();
  }
  const emptyRow = (n: number, cell = 'td') => `<tr>${`<${cell}><br></${cell}>`.repeat(n)}</tr>`;
  function tableOp(op: string) {
    const c = here('td, th'); if (!c) return;
    const tr = c.closest('tr')!, tbl = c.closest('table')!;
    const idx = [...tr.children].indexOf(c);
    const rows = [...tbl.querySelectorAll('tr')];
    if (op === 'row') {
      const r = document.createElement('tbody'); r.innerHTML = emptyRow(tr.children.length);
      if (tr.parentElement!.tagName === 'THEAD') (tbl.tBodies[0] || tbl.appendChild(document.createElement('tbody'))).prepend(r.firstChild!);
      else tr.after(r.firstChild!);
    } else if (op === 'col') {
      for (const r of rows) { const ref = r.children[idx]; const x = document.createElement(ref?.tagName === 'TH' ? 'th' : 'td'); x.innerHTML = '<br>'; if (ref) ref.after(x); else r.append(x); }
    } else if (op === 'rmrow') {
      if (rows.length <= 2 || tr.parentElement!.tagName === 'THEAD') { if (confirm('Xoá cả bảng?')) tbl.remove(); } else tr.remove();
    } else if (op === 'rmcol') {
      if (tr.children.length <= 1) { if (confirm('Xoá cả bảng?')) tbl.remove(); } else for (const r of rows) r.children[idx]?.remove();
    }
    syncRte();
  }
  const CMD: Record<string, () => void> = {
    bold: () => exec('bold'), italic: () => exec('italic'), unlink: () => exec('unlink'),
    ul: () => exec('insertUnorderedList'), ol: () => exec('insertOrderedList'),
    quote: () => (here('blockquote') ? exec('outdent') : exec('formatBlock', '<blockquote>')),
    table: () => exec('insertHTML', `<table><thead><tr><th>Cột 1</th><th>Cột 2</th></tr></thead><tbody>${emptyRow(2)}${emptyRow(2)}</tbody></table><p><br></p>`),
    undo: () => exec('undo'), redo: () => exec('redo'),
  };
  const tool = (k: string) => {
    if (k === 'num') { setDlg('num'); return; }
    if (k === 'link') { addLink(); return; }
    if (['row', 'col', 'rmrow', 'rmcol'].includes(k)) { tableOp(k); return; }
    restore(); CMD[k](); syncRte();
  };
  const switchTab = (t: typeof tab) => {
    // Từ tab Mã quay lại Soạn: dựng lại khung soạn từ Markdown vừa sửa
    if (t === 'write' && tab === 'md') requestAnimationFrame(() => drawRte(st.post.body));
    setTab(t);
  };

  // Chèn ô số vào ô đang gõ cuối cùng (khung soạn hoặc ô chữ)
  function pickNumber(k: string) {
    setDlg(null);
    const f = lastField.current;
    if (f === 'body' && tab === 'write') {
      restore();
      const r = range.current!;
      const c = chip(document, k, m.numbers), sp = document.createTextNode('\u00a0');
      r.deleteContents(); r.insertNode(sp); r.insertNode(c);
      r.setStartAfter(sp); r.collapse(true);
      const s = getSelection()!; s.removeAllRanges(); s.addRange(r);
      syncRte();
      return;
    }
    const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-k="${f}"]`);
    const ins = `{{${k}}}`;
    const put = (v: string) => { if (!el) return v + ins; const a = el.selectionStart ?? v.length, b = el.selectionEnd ?? a; return v.slice(0, a) + ins + v.slice(b); };
    const key = f === 'body-md' ? 'body' : f;
    const fq = f.match(/^faq:(\d+):(q|a)$/);
    if (fq) setPost((x) => ({ faq: x.faq.map((y, i) => (i === Number(fq[1]) ? { ...y, [fq[2]]: put(y[fq[2] as 'q' | 'a']) } : y)) }));
    else setPost((x) => ({ [key]: put(String((x as any)[key] ?? '')) }) as Partial<Post>);
    el?.focus();
  }

  // ----- Lưu -----
  async function save(action: 'draft' | 'publish' | 'hide', { quiet = false } = {}) {
    if (busy) return false;
    if (action === 'publish' && result.errors.length) { toast('Bài còn lỗi, xem khung Kiểm tra bên phải.', 'danger'); return false; }
    if (action === 'draft' && !p.title.trim()) { toast('Cần có tiêu đề trước khi lưu.', 'danger'); document.getElementById('ed-title')?.focus(); return false; }
    if (action === 'hide' && !confirm('Ẩn bài này khỏi web? Bài chuyển về nháp, vẫn sửa và đăng lại được.')) return false;
    if (action === 'publish' && (isNew || p.draft) && !confirm(`Đăng bài lên web ngay?${st.hen ? ' Lịch hẹn giờ sẽ bị bỏ.' : ''} Web cập nhật sau khoảng 1–2 phút.`)) return false;
    setBusy(true);
    try {
      const r = await api('post', { method: 'PUT', body: { slug: st.slug, newSlug: st.newSlug, sha: st.sha, action, post: p, restoredFrom: st.restoredFrom } });
      const post = { ...EMPTY, ...r.post };
      if (!st.slug) history.replaceState(null, '', `#/bai/${r.slug}`);
      setSt((s) => ({ ...s, slug: r.slug, sha: r.sha, post, restoredFrom: null, newSlug: undefined, hen: action === 'publish' ? null : s.hen }));
      setSaved(snap(post));
      if (!quiet) toast({ draft: 'Đã lưu nháp.', publish: 'Đã lưu. Web cập nhật sau khoảng 1–2 phút.', hide: 'Đã ẩn bài, bài chuyển về nháp.' }[action], 'success');
      return r.slug as string;
    } catch (e: any) {
      if (e.data?.errors) setServerErrors(e.data.errors);
      toast(e.message, 'danger');
      return false;
    } finally { setBusy(false); }
  }
  const keyRef = useRef(save); keyRef.current = save;
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); keyRef.current(st.slug && !st.post.draft ? 'publish' : 'draft'); } };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
  });

  // Ghi ảnh xong: máy chủ đã đổi phần anh: (và bỏ dòng ảnh đã xoá). Giữ nguyên chữ đang soạn chưa lưu.
  function applyImages(r: any, removed: number | null, local: Record<string, string> = {}) {
    setSt((s) => {
      const body = removed ? dropImageRef(s.post.body, removed) : s.post.body;
      if (removed) requestAnimationFrame(() => drawRte(body));
      return { ...s, sha: r.sha, images: r.images, local: { ...s.local, ...local }, post: { ...s.post, anh: r.post.anh, body } };
    });
    if (removed) setSaved((x) => { const a = JSON.parse(x); a[8] = dropImageRef(a[8], removed); return JSON.stringify(a); });
  }

  const carName = (s: string) => m.cars.find((c: any) => c.slug === s)?.name || s;
  const fieldProps = (k: string) => ({ 'data-k': k, onFocus: () => { lastField.current = k; } });
  const anh = p.anh || [];
  const items = st.images?.items || [];
  const ready = anh.length === items.length;
  const pub = !isNew && !p.draft;
  const tl = fillSafe(p.title.trim(), m.numbers).length, dl = fillSafe(p.description.trim(), m.numbers).length;

  return <>
    <header className="ad-head ad-head--ed">
      <div className="ad-head__l">
        <a className="ad-back" href="#/bai">← Bài viết</a>
        <h1>{p.title.trim() || (isNew ? 'Bài mới' : st.slug)}</h1>
        <span>{isNew ? <span className="badge badge--neutral">Chưa lưu</span> : p.draft ? <><span className="badge badge--warning">Nháp</span>{st.hen ? <> <HenBadge h={st.hen} /></> : null}</> : <span className="badge badge--success">Đã đăng</span>}</span>
        <span className="ad-muted ad-saved">{dirty ? (st.restoredFrom ? `Đang dùng bản cũ ${st.restoredFrom.slice(0, 7)}, chưa lưu` : 'Có thay đổi chưa lưu') : ''}</span>
      </div>
      <div className="ad-head__actions" aria-busy={busy || undefined}>
        {isNew ? null : <><button className="btn btn--ghost btn--sm ad-del" type="button" onClick={() => { if (!dirty || confirm('Bài có thay đổi chưa lưu, xoá bài sẽ bỏ luôn. Tiếp tục?')) setDlg('del'); }}>Xoá bài</button>
          <button className="btn btn--secondary btn--sm" type="button" onClick={() => setDlg('hist')}>Lịch sử</button></>}
        {pub ? <button className="btn btn--secondary btn--sm" type="button" onClick={() => save('hide')}>Ẩn bài</button> : <button className="btn btn--secondary btn--sm" type="button" onClick={() => save('draft')}>Lưu nháp</button>}
        {pub ? null : <button className="btn btn--secondary btn--sm" type="button" aria-disabled={blocked || undefined} title={blocked ? 'Sửa lỗi ở khung Kiểm tra trước' : undefined}
          onClick={() => { if (blocked) toast('Bài còn lỗi, xem khung Kiểm tra bên phải. Sửa xong mới hẹn giờ được.', 'danger'); else setDlg('hen'); }}>{st.hen ? 'Đổi giờ hẹn' : 'Hẹn giờ đăng'}</button>}
        <button className="btn btn--primary btn--sm" type="button" aria-disabled={blocked || undefined} title={blocked ? 'Sửa lỗi ở khung Kiểm tra trước' : undefined} onClick={() => save('publish')}>{pub ? 'Cập nhật' : 'Đăng bài'}</button>
      </div>
    </header>
    <div className="ad-ed">
      <div className="ad-ed__main">
        <div className="ad-card ad-ed__title">
          <label className="ad-lbl" htmlFor="ed-title">Tiêu đề <Counter n={tl} lim={POST_LIMITS.title} /></label>
          <input className="ad-title-input" id="ed-title" type="text" autoFocus={isNew} value={p.title} onChange={(e) => setPost({ title: e.target.value })} {...fieldProps('title')} placeholder="Ví dụ: Chi phí nuôi xe máy 1 tháng hết bao nhiêu?" autoComplete="off" />
          <p className="ad-slug">{isNew ? <>Đường dẫn: <code>/blog/{effSlug || '…'}</code> <button className="btn btn--ghost btn--sm" type="button" onClick={() => {
            const v = prompt('Đường dẫn bài (chữ thường không dấu, số, gạch ngang):', effSlug);
            if (v != null) setSt((s) => ({ ...s, newSlug: slugify(v) }));
          }}>Đổi</button></> : <>Đường dẫn: <a href={`/blog/${st.slug}`} target="_blank" rel="noopener"><code>/blog/{st.slug}</code></a>{p.draft ? <> <span className="ad-muted">(chưa lên web)</span></> : null}</>}</p>
        </div>
        <div className="ad-card ad-ed__body">
          <div className="ad-ed__tabs">
            <div className="segmented ad-seg" role="tablist">{([['write', 'Soạn'], ['preview', 'Xem trước'], ['md', 'Mã']] as const).map(([k, t]) =>
              <button key={k} className="segmented__item" type="button" role="tab" aria-selected={tab === k} title={k === 'md' ? 'Mã Markdown của bài, cho ai quen viết Markdown' : undefined} onClick={() => switchTab(k)}>{t}</button>)}</div>
            <div className="ad-tools" role="toolbar" aria-label="Định dạng" hidden={tab !== 'write'} onMouseDown={(e) => { if ((e.target as Element).closest('button')) e.preventDefault(); }}
              onClick={(e) => { const k = (e.target as Element).closest<HTMLElement>('[data-cmd]')?.dataset.cmd; if (k) tool(k); }}>
              <select className="ad-tools__fmt" aria-label="Kiểu đoạn" title="Kiểu đoạn" value={fmt} onChange={(e) => { restore(); exec('formatBlock', `<${e.target.value}>`); syncRte(); }}>
                <option value="p">Đoạn văn</option><option value="h2">Tiêu đề mục</option><option value="h3">Tiêu đề mục nhỏ</option>
              </select>
              <span className="ad-tools__sep" />
              <button type="button" data-cmd="bold" title="Chữ đậm (Ctrl+B)"><b>B</b></button>
              <button type="button" data-cmd="italic" title="Chữ nghiêng (Ctrl+I)"><i>I</i></button>
              <button type="button" data-cmd="link" title="Chèn link (Ctrl+K)">Link</button>
              <button type="button" data-cmd="unlink" title="Bỏ link ở chữ đang chọn">Bỏ link</button>
              <span className="ad-tools__sep" />
              <button type="button" data-cmd="ul" title="Danh sách chấm">• Danh sách</button>
              <button type="button" data-cmd="ol" title="Danh sách số">1. Danh sách</button>
              <button type="button" data-cmd="quote" title="Trích dẫn">Trích dẫn</button>
              <button type="button" data-cmd="table" title="Chèn bảng">Bảng</button>
              <span className="ad-tools__tbl" hidden={!inTable}>
                <button type="button" data-cmd="row" title="Thêm dòng dưới ô đang chọn">+ Dòng</button>
                <button type="button" data-cmd="col" title="Thêm cột bên phải ô đang chọn">+ Cột</button>
                <button type="button" data-cmd="rmrow" title="Xoá dòng đang chọn">− Dòng</button>
                <button type="button" data-cmd="rmcol" title="Xoá cột đang chọn">− Cột</button>
              </span>
              <span className="ad-tools__sep" />
              <button type="button" data-cmd="undo" title="Hoàn tác (Ctrl+Z)" aria-label="Hoàn tác">↶</button>
              <button type="button" data-cmd="redo" title="Làm lại (Ctrl+Y)" aria-label="Làm lại">↷</button>
              <span className="ad-tools__sep" />
              <button type="button" className="ad-tools__num" data-cmd="num" title="Chèn số tự cập nhật (giá xăng, giá xe, phí…)">{'{{ }}'} Chèn số liệu</button>
            </div>
          </div>
          <div className="ad-rte post__body" id="ed-rte" ref={rte} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Nội dung bài" spellCheck hidden={tab !== 'write'}
            data-ph="Gõ nội dung bài ở đây, như trong Word. Chọn “Tiêu đề mục” cho mỗi phần lớn của bài. Có thể dán thẳng từ Word hoặc Google Docs."
            onInput={syncRte} onFocus={() => { lastField.current = 'body'; }}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); addLink(); } }}
            onPaste={(e) => {
              // Dán: giữ mục, đậm, nghiêng, link, danh sách, bảng; bỏ màu, cỡ chữ, ảnh. Chữ thường (kể cả Markdown) thì dựng thành đoạn.
              const html = e.clipboardData.getData('text/html'), text = e.clipboardData.getData('text/plain');
              if (!html && !text) return;
              e.preventDefault();
              exec('insertHTML', html ? cleanPaste(html) : toHtml(text, { imgSrc: imgSrc as any, numbers: m.numbers }));
              syncRte();
            }}
            onDrop={(e) => { if (e.dataTransfer?.files?.length) { e.preventDefault(); toast('Thêm ảnh bằng nút “+ Tải ảnh lên” ở khung Ảnh minh hoạ, rồi bấm “Chèn vào bài”.', 'info'); } }} />
          {tab === 'md' ? <textarea className="ad-body-input" id="ed-body" spellCheck={false} value={p.body} data-k="body-md" onFocus={() => { lastField.current = 'body-md'; }}
            onChange={(e) => setPost({ body: e.target.value })} placeholder="Mã Markdown của bài: ## mục lớn, ### mục nhỏ, **đậm**, [chữ](link). Ô số {{khóa}} tự cập nhật."
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'i')) {
                e.preventDefault();
                const el = e.currentTarget, mk = e.key === 'b' ? '**' : '*';
                const { selectionStart: a, selectionEnd: b, value: v } = el;
                setPost({ body: `${v.slice(0, a)}${mk}${v.slice(a, b) || 'chữ'}${mk}${v.slice(b)}` });
              }
            }} /> : null}
          {tab === 'preview' ? <div className="ad-preview"><Preview r={result} p={p} m={m} local={st.local} /></div> : null}
        </div>
      </div>
      <aside className="ad-ed__side">
        <section className="ad-card ad-check" aria-live="polite">
          {p.tu_viet ? <><h2 className="ad-card__t">Đăng bài</h2>
            {!errs.length ? <p className="ad-ok">{OK}Bài tự viết: bấm Đăng là lên web, không qua bước kiểm tra.</p> : <><p className="ad-bad">Cần sửa trước khi đăng:</p><ErrList list={errs} /></>}</>
            : <><h2 className="ad-card__t">Kiểm tra trước khi đăng</h2>
              {!errs.length ? <p className="ad-ok">{OK}Đạt, đăng được.</p> : <><p className="ad-bad">{errs.length} lỗi cần sửa trước khi đăng:</p><ErrList list={errs} /></>}
              {result.notes.length ? <><p className="ad-note-h">Gợi ý</p><ul className="ad-notes">{result.notes.map((x) => <li key={x}>{x}</li>)}</ul></> : null}
              <p className="ad-note-h">Bài có đọc như người viết không?</p>
              <ul className="ad-human">{result.human.map((x) => <li key={x.text} className={x.ok ? 'is-ok' : 'is-warn'}><span aria-hidden="true">{x.ok ? '✓' : '!'}</span>{x.text}</li>)}</ul></>}
        </section>
        {st.hen && p.draft ? <section className="ad-card ad-hen">
          <h2 className="ad-card__t">Hẹn giờ đăng</h2>
          {st.hen.error ? <><p className="ad-bad">Tới giờ hẹn nhưng chưa đăng được: {st.hen.error}</p><p className="ad-muted">Sửa bài rồi hẹn lại giờ khác.</p></>
            : <><p><b>{when(st.hen.at)}</b> <span className="ad-muted">({untilText(st.hen.at)})</span></p><p className="ad-muted">Đến giờ, bài tự đăng lên web (chậm nhất 5 phút), web cập nhật thêm 1–2 phút. Sửa bài thì nhớ <b>Lưu nháp</b>: lúc đăng sẽ lấy bản nháp đã lưu.</p></>}
          <Busy className="btn btn--ghost btn--sm" run={async () => {
            if (!confirm('Huỷ hẹn giờ? Bài vẫn là nháp.')) return;
            try { await api('schedule/cancel', { method: 'POST', body: { slug: st.slug } }); setSt((s) => ({ ...s, hen: null })); toast('Đã huỷ hẹn giờ.', 'success'); } catch (e: any) { toast(e.message, 'danger'); }
          }}>Huỷ hẹn giờ</Busy>
        </section> : null}
        <section className="ad-card">
          <div className="ad-card__row"><h2 className="ad-card__t">Ảnh minh hoạ <span className="ad-count">{anh.length}/{IMG.max}</span></h2>
            {isNew ? null : <button className="btn btn--ghost btn--sm" type="button" disabled={anh.length >= IMG.max || !ready} onClick={() => setDlg('up')}>+ Tải ảnh lên</button>}</div>
          {isNew ? <p className="ad-muted">Lưu nháp trước rồi thêm ảnh.</p> : null}
          {!isNew && !ready ? <div className="alert alert--warning ad-img-warn"><p>Bài ghi {anh.length} ảnh nhưng mới có tệp cho {items.length} ảnh (ảnh Wikimedia chưa tải). Bấm “Lấy ảnh Wikimedia”, đợi 2–3 phút rồi tải lại trang.</p></div> : null}
          <ol className="ad-imgs">{anh.map((a: any, i: number) => {
            const it = ready ? items[i] : null;
            return <li key={i} className="ad-img">
              {it ? <img src={st.local[it.file] || `/img/blog/${st.slug}/${it.file}`} alt="" loading="lazy" width={96} height={64} /> : <span className="ad-img__none">Chưa có tệp</span>}
              <div className="ad-img__t"><b>Ảnh {i + 1}{i === 0 ? ' · thumbnail' : ''}</b>
                <span className={`badge badge--${a.from === 'tai-len' ? 'primary' : 'neutral'}`}>{a.from === 'tai-len' ? 'Tải lên' : 'Wikimedia'}</span>
                <small title={a.alt}>{a.alt}</small>
                {it?.credit ? <small className="ad-img__cr">{it.credit}</small> : null}
                <span className="ad-img__act">{i > 0 ? <button type="button" title="Chèn ảnh vào chỗ con trỏ trong bài" onClick={() => {
                  switchTab('write');
                  requestAnimationFrame(() => insertHtml(`<p><img data-anh="${i + 1}" src="${escA(imgSrc(i + 1))}" alt="${escA(a.alt)}"></p><p><br></p>`));
                }}>Chèn vào bài</button> : <span className="ad-muted">Chỉ hiện ở danh sách blog và khi chia sẻ link</span>}
                  {ready ? <Busy className="ad-img__rm" run={async () => {
                    const n = i + 1;
                    if (!confirm(`Xoá ảnh ${n} khỏi bài? Tệp ảnh bị xoá, các dòng ![…](anh-${n}) trong bài cũng bỏ đi.${n === 1 ? ' Ảnh 2 (nếu có) thành thumbnail.' : ''}`)) return;
                    try { const r = await api('image/remove', { method: 'POST', body: { slug: st.slug, sha: st.sha, n } }); applyImages(r, n); toast(`Đã xoá ảnh ${n}.`, 'success'); }
                    catch (e: any) { toast(e.message, 'danger'); }
                  }}>Xoá</Busy> : null}</span>
              </div></li>;
          })}</ol>
          {!isNew && !anh.length ? <p className="ad-muted">Chưa có ảnh. Ảnh 1 là thumbnail (danh sách blog, chia sẻ link), không hiện trong bài; ảnh 2, 3 chèn vào các mục ##.</p> : null}
          {!isNew && anh.some((a: any) => a.from === 'commons') ? <Busy className="btn btn--secondary btn--sm ad-img-wm" title="Chạy việc “Ảnh bài viết” trên GitHub cho bài này" run={async () => {
            try { await api('run', { method: 'POST', body: { file: 'anh-bai.yml', inputs: { slug: st.slug } } }); toast('Đã gửi lệnh tải ảnh Wikimedia. Đợi 2–3 phút rồi tải lại trang.', 'success'); }
            catch (e: any) { toast(e.message, 'danger'); }
          }}>Lấy ảnh Wikimedia</Busy> : null}
        </section>
        {st.slug && !init.post.draft ? <section className="ad-card ad-seo-card"><h2 className="ad-card__t">Trên Google · 28 ngày</h2><SeoCard slug={st.slug} /></section> : null}
        <section className="ad-card">
          <h2 className="ad-card__t">Thông tin bài</h2>
          <label className="ad-lbl" htmlFor="ed-cat">Chuyên mục</label>
          <select className="select" id="ed-cat" value={p.category || ''} onChange={(e) => setPost({ category: e.target.value })}><option value="">Tự đoán từ nội dung</option>{Object.entries<string>(m.categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <label className="ad-lbl" htmlFor="ed-tool">Công cụ dẫn tới</label>
          <select className="select" id="ed-tool" value={p.tool || ''} onChange={(e) => setPost({ tool: e.target.value })}><option value="">Không có</option>{Object.entries<string>(m.tools).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <label className="ad-lbl" htmlFor="ed-car">Xe nhắc tới</label>
          <div className="ad-cars">{p.cars.length ? p.cars.map((s) => <span key={s} className="ad-tag">{carName(s)}<button type="button" aria-label={`Bỏ ${carName(s)}`} onClick={() => setPost((x) => ({ cars: x.cars.filter((y) => y !== s) }))}>×</button></span>) : <span className="ad-muted">Chưa chọn xe</span>}</div>
          <input className="ad-input" id="ed-car" list="ed-car-list" placeholder="Gõ tên xe rồi chọn" autoComplete="off" onChange={(e) => {
            const c = m.cars.find((x: any) => x.name === e.target.value || x.slug === e.target.value);
            if (c) { if (!p.cars.includes(c.slug)) setPost((x) => ({ cars: [...x.cars, c.slug] })); e.target.value = ''; }
          }} />
          <datalist id="ed-car-list">{m.cars.map((c: any) => <option key={c.slug} value={c.name} />)}</datalist>
        </section>
        <section className="ad-card">
          <h2 className="ad-card__t">Mô tả trên Google <Counter n={dl} lim={POST_LIMITS.description} empty="tự lấy" /></h2>
          <Grow id="ed-desc" rows={3} value={p.description} onChange={(e) => setPost({ description: e.target.value })} {...fieldProps('description')} placeholder="Để trống thì lấy đoạn mở đầu bài." />
          <h2 className="ad-card__t">Sapo</h2>
          <Grow id="ed-sum" rows={3} value={p.summary} onChange={(e) => setPost({ summary: e.target.value })} {...fieldProps('summary')} placeholder="2–3 câu dẫn ở đầu bài: nêu đúng điều người đọc đang băn khoăn, chưa nói đáp án, kết bằng lời mời đọc tiếp." />
          <h2 className="ad-card__t">Trải nghiệm của mình <span className="ad-count">không bắt buộc</span></h2>
          <Grow id="ed-exp" rows={3} value={p.trai_nghiem || ''} onChange={(e) => setPost({ trai_nghiem: e.target.value })} {...fieldProps('trai_nghiem')} placeholder="Vài câu thật: xe bạn đi, mỗi lần đổ bao nhiêu tiền, gặp chuyện gì. Để trống thì bài không hiện khung này." />
        </section>
        <section className="ad-card">
          <div className="ad-card__row"><h2 className="ad-card__t">Hỏi đáp (FAQ)</h2><button className="btn btn--ghost btn--sm" type="button" onClick={() => {
            setPost((x) => ({ faq: [...x.faq, { q: '', a: '' }] }));
            requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-k="faq:${p.faq.length}:q"]`)?.focus());
          }}>+ Thêm câu</button></div>
          {p.faq.length ? p.faq.map((f, i) => <div key={i} className="ad-faq">
            <div className="ad-card__row"><span className="ad-faq__n">Câu {i + 1}</span><button className="ad-x" type="button" aria-label={`Xoá câu ${i + 1}`} onClick={() => setPost((x) => ({ faq: x.faq.filter((_, j) => j !== i) }))}>×</button></div>
            <input className="ad-input" value={f.q} placeholder="Câu hỏi" {...fieldProps(`faq:${i}:q`)} onChange={(e) => setPost((x) => ({ faq: x.faq.map((y, j) => (j === i ? { ...y, q: e.target.value } : y)) }))} />
            <Grow rows={3} value={f.a} placeholder="Trả lời" {...fieldProps(`faq:${i}:a`)} onChange={(e) => setPost((x) => ({ faq: x.faq.map((y, j) => (j === i ? { ...y, a: e.target.value } : y)) }))} />
          </div>) : <p className="ad-muted">Chưa có câu nào. Nên có 2–4 câu hỏi người đọc hay tìm.</p>}
        </section>
      </aside>
    </div>
    {dlg === 'num' ? <NumDialog m={m} onPick={pickNumber} onClose={() => setDlg(null)} /> : null}
    {dlg === 'hist' && st.slug ? <HistoryDialog slug={st.slug} m={m} onClose={() => setDlg(null)} onRestore={(old, sha) => {
      setSt((s) => ({ ...s, restoredFrom: sha, post: { ...s.post, ...old, anh: s.post.anh, draft: s.post.draft, date: s.post.date, updated: s.post.updated, reviewed: s.post.reviewed } }));
      requestAnimationFrame(() => drawRte(old.body));
      setDlg(null);
      toast('Đã đưa bản cũ vào trình soạn. Bấm Lưu để ghi lại thành bản mới.', 'info');
    }} /> : null}
    {dlg === 'hen' ? <ScheduleDialog title={p.title.trim()} hen={st.hen} willSave={dirty || isNew} onClose={() => setDlg(null)} onGo={async (at) => {
      let slug = st.slug;
      if (dirty || isNew) { const r = await save('draft', { quiet: true }); if (!r) throw new Error('Chưa lưu được bản nháp, chưa hẹn giờ.'); slug = r; }
      const r = await api('schedule', { method: 'POST', body: { slug, at } });
      setSt((s) => ({ ...s, hen: r.items[slug!] }));
      setDlg(null);
      toast(`Đã hẹn đăng lúc ${when(at)}.`, 'success');
    }} /> : null}
    {dlg === 'up' && st.slug && st.sha ? <UploadDialog slug={st.slug} sha={st.sha} n={anh.length} onClose={() => setDlg(null)} onDone={(r, local) => { setDlg(null); applyImages(r, null, local); }} /> : null}
    {dlg === 'del' && st.slug && st.sha ? <DeleteDialog post={{ slug: st.slug, title: p.title || st.slug, sha: st.sha, draft: p.draft }} onDone={(ok) => {
      setDlg(null);
      if (ok) { setGuard(null); dirtyRef.current = false; location.hash = '#/bai'; }
    }} /> : null}
  </>;
}
