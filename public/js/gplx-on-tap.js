// Ôn tập từng câu: câu làm sai, câu chưa làm, sa hình, điểm liệt. Chọn ý là biết đúng sai ngay, lưu tiến độ trên máy.
import { load, mark } from './gplx-store.js';
import { register } from './thi-offline.js';

register(); // lưu sẵn phần thi bằng lái để dùng khi mất mạng

const D = JSON.parse(document.getElementById('gx-data').textContent);
const $ = (id) => document.getElementById(id);
const one = $('gx-one'), empty = $('gx-empty'), nav = $('gx-nav'), modes = $('gx-modes');
const r = (root, k) => root.querySelector(`[data-r="${k}"]`);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const score = document.querySelector('.gx-aside [data-r="score"]');

const POOL = {
  sai: (d) => D.questions.filter((q) => d.hoc[q.id] === 0),
  'chua-lam': (d) => D.questions.filter((q) => !(q.id in d.hoc)),
  'sa-hinh': () => D.questions.filter((q) => q.group === 'sa-hinh'),
  liet: () => D.questions.filter((q) => q.liet),
};
const EMPTY = {
  sai: 'Chưa có câu nào làm sai. Câu bạn làm sai khi học theo chương, thi thử hay ôn ở đây sẽ hiện ra để ôn lại.',
  'chua-lam': 'Bạn đã làm hết các câu. Chuyển sang "Câu làm sai" để ôn lại câu chưa chắc.',
};
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

let mode = D.mode, list = [], pos = 0, ok = 0, bad = 0, answered = false;

function counts() {
  const d = load();
  for (const c of modes.querySelectorAll('.chip')) r(c, 'n').textContent = `(${POOL[c.dataset.v](d).length})`;
}

function start(m) {
  mode = m;
  for (const c of modes.querySelectorAll('.chip')) c.setAttribute('aria-pressed', String(c.dataset.v === m));
  // Câu sai, chưa làm: theo thứ tự bộ đề; sa hình, điểm liệt: xáo ngẫu nhiên
  const pool = POOL[m](load());
  list = m === 'sai' || m === 'chua-lam' ? pool : shuffle(pool.slice());
  pos = 0;
  show();
}

function show() {
  one.replaceChildren(); answered = false;
  const q = list[pos];
  empty.hidden = !!q; nav.hidden = !q;
  if (!q) { r(empty, 'text').textContent = EMPTY[mode] || 'Không có câu nào.'; return; }
  const card = el('article', 'gx-card');
  const head = el('p', 'gx-q');
  const small = el('small');
  const a = el('a', null, `Câu ${q.id}`); a.href = D.hrefs?.[q.id] || `${D.base}/cau-${q.id}`; small.append(a, ` · ${D.groups[q.group] || ''}`);
  if (q.liet) small.append(' ', el('span', 'badge badge--danger', 'Điểm liệt'));
  head.append(small, q.q);
  const body = el('div', `gx-body${q.img ? ' has-img' : ''}`);
  if (q.img) {
    const i = el('img', 'gx-img'); i.src = `/img/thi-bang-lai/c${q.id}.webp`; i.width = q.img.w; i.height = q.img.h; i.alt = `Hình minh họa câu ${q.id}`;
    body.append(i);
  }
  const col = el('div', 'gx-col');
  const ol = el('ol', 'gx-opts');
  q.opts.forEach((t, k) => {
    const b = el('button', 'gx-opt'); b.type = 'button'; b.dataset.v = k + 1;
    b.append(el('kbd', null, String(k + 1)), el('span', null, t));
    const li = el('li'); li.append(b); ol.append(li);
  });
  col.append(ol);
  body.append(col);
  card.append(head, body);
  one.append(card);
  r(nav, 'pos').textContent = `Câu ${pos + 1}/${list.length}`;
  r(nav, 'next').disabled = true;
  r(nav, 'next').textContent = pos < list.length - 1 ? 'Câu tiếp →' : 'Làm lại từ đầu';
}

function answer(v) {
  const q = list[pos]; if (!q || answered) return;
  answered = true;
  const right = v === q.ans;
  one.querySelector('.gx-card').classList.add('is-done');
  for (const b of one.querySelectorAll('.gx-opt')) {
    const n = Number(b.dataset.v);
    b.classList.toggle('is-right', n === q.ans);
    b.classList.toggle('is-wrong', n === v && !right);
    b.setAttribute('aria-pressed', String(n === v));
    b.disabled = true;
  }
  const res = el('p', `gx-verdict ${right ? 'is-ok' : 'is-bad'}`, right ? 'Đúng.' : `Sai. Đáp án đúng: ${q.ans}. ${q.opts[q.ans - 1]}`);
  one.querySelector('.gx-col').append(res);
  if (right) ok++; else bad++;
  score.textContent = `${ok} đúng · ${bad} sai`;
  mark(q.id, right);
  counts();
  const next = r(nav, 'next'); next.disabled = false; next.focus({ preventScroll: true });
}

function next() {
  if (!answered) return;
  if (pos < list.length - 1) { pos++; show(); } else start(mode);
  one.scrollIntoView({ block: 'nearest' });
}

one.addEventListener('click', (e) => { const b = e.target.closest('.gx-opt'); if (b) answer(Number(b.dataset.v)); });
r(nav, 'next').addEventListener('click', next);
modes.addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) start(c.dataset.v); });
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input, textarea, select')) return;
  if (/^[1-4]$/.test(e.key) && list[pos] && Number(e.key) <= list[pos].opts.length) answer(Number(e.key));
  else if (e.key === 'Enter' && answered && !e.target.closest('a, button')) { e.preventDefault(); next(); }
});
counts();
start(mode);
