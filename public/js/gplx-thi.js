// Thi thử bằng lái (xe máy A1, A hoặc ô tô B): bốc đề đúng cấu trúc, đếm giờ, chấm khi nộp bài (giống phần mềm thi thật).
import { ruleFor, forHang, makeExam, grade, verdict, describe } from './models/gplx.model.js';
import { addExam, mark, seen, addSeen, resetSeen } from './gplx-store.js';
import { offlineCard } from './thi-offline.js';

const D = JSON.parse(document.getElementById('gx-data').textContent);
const byId = Object.fromEntries(D.questions.map((q) => [q.id, q]));
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
// Quy tắc theo ngày trên máy người dùng: trang dựng trước ngày đổi quy định vẫn thi đúng đề mới
const { rule: base, pending } = ruleFor(D.rules, today, D.questions);
let rule = base;
const $ = (id) => document.getElementById(id);
const intro = $('gx-intro'), exam = $('gx-exam'), result = $('gx-result'), h1 = $('gx-h1');
const r = (root, k) => root.querySelector(`[data-r="${k}"]`);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

const KIND = D.base.replace(/^\/thi-bang-lai-?/, '') || 'xe-may';
const dem = (e) => window.NuoiXe?.dem?.(`ev:thi.${KIND}.${e}`, true);
const asked = new URLSearchParams(location.search).get('hang');
let hang = D.hangs.includes(asked) ? asked : D.hangs[0];
let ids = [], answers = {}, cur = 0, endAt = 0, startAt = 0, timer = 0;

const chips = intro.querySelector('[data-group="hang"]');
function setHang(v) {
  hang = v; rule = forHang(base, v);
  // Số câu, phút, điểm đạt đổi theo hạng (và theo ngày). Chữ giống hệt chữ dựng sẵn thì không ghi lại.
  const t = describe(base, D.hangs, v, D.groups, D.questions.length, pending);
  for (const k of ['since', 'head', 'info', 'struct']) { const e = r(intro, `hang-${k}`); if (e && e.textContent !== t[k]) e.textContent = t[k]; }
  // Báo đề sắp đổi: đã tới ngày thì thôi
  for (const a of intro.querySelectorAll('[data-from]')) if (today >= a.dataset.from) a.hidden = true;
  for (const x of chips.querySelectorAll('.chip')) x.setAttribute('aria-pressed', String(x.dataset.v === v)); }
setHang(hang);
chips.addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) setHang(c.dataset.v); });

function img(q) {
  const i = el('img', 'gx-img');
  i.src = `/img/thi-bang-lai/c${q.id}.webp`; i.width = q.img.w; i.height = q.img.h; i.alt = `Hình minh họa câu ${q.id}`;
  return i;
}

// same: thi lại đúng đề vừa làm; không thì bốc đề mới
function start(same = false) {
  if (same !== true || !ids.length) ids = makeExam(D.questions, rule, Math.random, seen());
  dem(`bat-dau.${hang.toLowerCase()}`);
  answers = {}; cur = 0; startAt = Date.now(); endAt = startAt + rule.minutes * 60e3;
  intro.hidden = true; result.hidden = true; exam.hidden = false;
  document.body.classList.add('gx-focus');
  h1.textContent = `Thi thử hạng ${hang}`;
  r(exam, 'title').textContent = `Thi thử hạng ${hang}`;
  r(exam, 'sub').textContent = `${same === true ? 'Thi lại đề vừa làm' : 'Đề ngẫu nhiên'} · ${ids.length} câu · đạt từ ${rule.pass[hang]}`;
  const grid = r(exam, 'grid'); grid.replaceChildren();
  ids.forEach((id, k) => { const b = el('button', null, String(k + 1)); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-label', `Câu ${k + 1}`); grid.append(b); });
  clearInterval(timer); timer = setInterval(tick, 1000); tick();
  show(0);
  scrollTo(0, 0);
}

function tick() {
  const left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
  const t = r(exam, 'time');
  t.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  t.classList.toggle('is-low', left <= 60);
  if (left === 0) submit(true);
}

function show(k) {
  cur = Math.max(0, Math.min(ids.length - 1, k));
  const q = byId[ids[cur]];
  const main = r(exam, 'main'); main.replaceChildren();
  const p = el('p', 'gx-q'); p.append(el('small', null, `Câu ${cur + 1}/${ids.length} · ${D.groups[q.group]}`), q.q);
  main.append(p);
  if (q.img) main.append(img(q));
  const ol = el('ol', 'gx-opts');
  q.opts.forEach((o, i) => {
    const b = el('button', 'gx-opt'); b.type = 'button'; b.dataset.v = i + 1;
    b.setAttribute('aria-pressed', String(answers[q.id] === i + 1));
    b.append(el('kbd', null, String(i + 1)), el('span', null, o));
    const li = el('li'); li.append(b); ol.append(li);
  });
  main.append(ol);
  for (const b of r(exam, 'grid').children) {
    const n = Number(b.dataset.k);
    b.classList.toggle('is-done', ids[n] in answers);
    b.classList.toggle('is-cur', n === cur);
    if (n === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  }
  r(exam, 'count').textContent = `Đã trả lời ${Object.keys(answers).length}/${ids.length}`;
  r(exam, 'prev').disabled = cur === 0;
  r(exam, 'next').textContent = cur === ids.length - 1 ? 'Nộp bài' : 'Câu sau →';
}

function choose(v) {
  const q = byId[ids[cur]];
  if (v < 1 || v > q.opts.length) return;
  answers[q.id] = v;
  show(cur);
}

function submit(auto = false) {
  if (exam.hidden) return;
  const left = ids.length - Object.keys(answers).length;
  if (!auto && left > 0 && !confirm(`Còn ${left} câu chưa trả lời (tính là sai). Nộp bài?`)) return;
  clearInterval(timer);
  document.body.classList.remove('gx-focus');
  const g = grade(ids, answers, byId, rule, hang);
  const spent = Math.min(Date.now(), endAt) - startAt;
  addExam({ at: Date.now(), hang, correct: g.correct, total: g.total, passed: g.passed });
  dem(`${g.passed ? 'dat' : 'truot'}.${hang.toLowerCase()}`);
  for (const id of ids) if (id in answers) mark(id, answers[id] === byId[id].ans);
  addSeen(ids); showSeen();
  exam.hidden = true; result.hidden = false;
  h1.textContent = `Kết quả: ${g.passed ? 'Đạt' : 'Không đạt'}`;
  const v = r(result, 'verdict');
  v.className = `alert ${g.passed ? 'alert--success' : 'alert--danger'}`;
  v.querySelector('p').textContent = `${auto ? 'Hết giờ, máy tự nộp bài. ' : ''}${verdict(g)} Hạng ${hang} đạt khi đúng từ ${g.need}/${g.total} câu${g.liet ? ' và không sai câu điểm liệt' : ''}.`;
  r(result, 'score').textContent = `${g.correct}/${g.total}`;
  r(result, 'spent').textContent = `Thời gian làm: ${Math.floor(spent / 60000)} phút ${Math.round((spent % 60000) / 1000)} giây`;
  r(result, 'wrong-h').textContent = g.wrong.length ? `${g.wrong.length} câu sai` : 'Không sai câu nào';
  const box = r(result, 'review'); box.replaceChildren();
  for (const id of g.wrong) {
    const q = byId[id];
    const art = el('article', 'gx-card is-done');
    const p = el('p', 'gx-q'); const s = el('small');
    const a = el('a', null, `Câu ${id}`); a.href = D.hrefs?.[id] || `${D.base}/cau-${id}`; s.append(a, ` · ${D.groups[q.group]}`);
    if (q.liet && rule.liet) s.append(' ', el('span', 'badge badge--danger', 'Điểm liệt'));
    p.append(s, q.q); art.append(p);
    if (q.img) art.append(img(q));
    const ol = el('ol', 'gx-opts');
    q.opts.forEach((o, i) => {
      const n = i + 1, right = n === q.ans, mine = answers[id] === n;
      const d = el('div', `gx-opt${right ? ' is-right' : ''}${mine && !right ? ' is-wrong' : ''}`);
      const span = el('span', null, o);
      if (right) span.append(' ', el('b', 'gx-tag', '✓ Đáp án đúng'));
      if (mine && !right) span.append(' ', el('b', 'gx-tag', '✗ Bạn chọn'));
      d.append(el('kbd', null, String(n)), span);
      const li = el('li'); li.append(d); ol.append(li);
    });
    art.append(ol);
    if (!(id in answers)) art.append(el('p', 'gx-small', 'Bạn chưa trả lời câu này (tính là sai).'));
    box.append(art);
  }
  scrollTo(0, 0); h1.focus();
}

// Đã gặp bao nhiêu câu của bộ đề (đề sau ưu tiên câu chưa gặp)
function showSeen() {
  const set = seen(); const n = D.questions.filter((q) => set.has(q.id)).length;
  for (const box of document.querySelectorAll('[data-r="seen"]')) {
    box.hidden = n === 0;
    r(box, 'seen-n').textContent = `${n}/${D.questions.length}`;
    r(box, 'seen-t').textContent = n >= D.questions.length ? ' Bạn đã gặp hết bộ câu, đề mới bốc ngẫu nhiên.' : ' Đề mới ưu tiên câu bạn chưa gặp.';
  }
}
showSeen();
for (const b of document.querySelectorAll('[data-r="seen-reset"]')) b.addEventListener('click', () => { if (confirm('Xóa danh sách câu đã gặp và bắt đầu lại từ đầu?')) { resetSeen(); showSeen(); } });
$('gx-start').addEventListener('click', () => start());
offlineCard($('gx-off'), D.questions);
r(result, 'again').addEventListener('click', () => start());
r(result, 'retry').addEventListener('click', () => start(true));
r(exam, 'grid').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(Number(b.dataset.k)); });
r(exam, 'main').addEventListener('click', (e) => { const b = e.target.closest('.gx-opt'); if (b) choose(Number(b.dataset.v)); });
r(exam, 'prev').addEventListener('click', () => show(cur - 1));
r(exam, 'next').addEventListener('click', () => (cur === ids.length - 1 ? submit() : show(cur + 1)));
r(exam, 'submit').addEventListener('click', () => submit());
document.addEventListener('keydown', (e) => {
  if (exam.hidden || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea')) return;
  if (/^[1-4]$/.test(e.key)) { choose(Number(e.key)); e.preventDefault(); }
  else if (e.key === 'ArrowRight') { show(cur + 1); e.preventDefault(); }
  else if (e.key === 'ArrowLeft') { show(cur - 1); e.preventDefault(); }
});
addEventListener('beforeunload', (e) => { if (!exam.hidden) e.preventDefault(); });
