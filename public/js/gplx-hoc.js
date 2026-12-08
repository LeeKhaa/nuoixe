// Học theo chương: bấm 1 ý → tô đúng/sai ngay, mở đáp án, lưu tiến độ trên máy.
import { load, mark } from './gplx-store.js';

const list = document.getElementById('gx-list');
const cards = [...list.querySelectorAll('.gx-card')];
const doneEl = document.querySelector('.gx-lead [data-r="done"]');
function count(d) {
  const n = cards.filter((c) => c.dataset.id in d.hoc).length;
  const right = cards.filter((c) => d.hoc[c.dataset.id] === 1).length;
  doneEl.textContent = n ? `Đã làm ${n}/${cards.length} câu, đúng ${right}.` : '';
}
function show(card, v) {
  const ans = Number(card.dataset.ans);
  for (const b of card.querySelectorAll('.gx-opt')) {
    const n = Number(b.dataset.v);
    b.classList.toggle('is-right', n === ans);
    b.classList.toggle('is-wrong', n === v && v !== ans);
    b.setAttribute('aria-pressed', String(n === v));
  }
  card.classList.add('is-done');
  card.querySelector('.gx-ans').open = true;
}
list.addEventListener('click', (e) => {
  const b = e.target.closest('.gx-opt'); if (!b) return;
  const card = b.closest('.gx-card');
  const v = Number(b.dataset.v);
  show(card, v);
  count(mark(card.dataset.id, v === Number(card.dataset.ans)));
});
count(load());
