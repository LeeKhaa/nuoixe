// Trang tổng quan thi bằng lái: chọn hạng, lần thi gần nhất, tiến độ từng chương.
import { load, ago } from './gplx-store.js';
import { register } from './thi-offline.js';

register(); // lưu sẵn phần thi bằng lái để dùng khi mất mạng

const d = load();
const go = document.getElementById('gx-go');
const chips = document.querySelector('.gx-start [data-group="hang"]');
chips?.addEventListener('click', (e) => {
  const c = e.target.closest('.chip'); if (!c) return;
  for (const x of chips.querySelectorAll('.chip')) x.setAttribute('aria-pressed', String(x === c));
  go.href = `${go.dataset.base}/thi-thu?hang=${c.dataset.v}`;
});
const last = d.thi[0];
if (last) {
  const el = document.getElementById('gx-last');
  el.textContent = `Lần trước: ${last.correct}/${last.total} · ${last.passed ? 'Đạt' : 'Không đạt'} · hạng ${last.hang} · ${ago(last.at)}`;
  el.hidden = false;
}
for (const a of document.querySelectorAll('.gx-ch__item[data-ids]')) {
  const ids = a.dataset.ids.split(',');
  const done = ids.filter((id) => id in d.hoc).length;
  if (!done) continue;
  a.querySelector('[data-r="done"]').textContent = `đã làm ${done}`;
  a.querySelector('[data-r="bar"]').style.width = `${Math.round((done / ids.length) * 100)}%`;
}
const wrong = Object.values(d.hoc).filter((v) => v === 0).length;
const wEl = document.querySelector('[data-r="wrong"]');
if (wEl && wrong) wEl.textContent = `${wrong} câu đang sai`;
