// Trang ôn tập một hạng: tiến độ cả bộ đề và từng chương, lần thi gần nhất (đọc từ máy người dùng).
import { load, ago } from './gplx-store.js';
import { register } from './thi-offline.js';

register(); // lưu sẵn phần thi bằng lái để dùng khi mất mạng

const d = load();
const $ = (k, root = document) => root.querySelector(`[data-r="${k}"]`);
const vi = (n) => n.toLocaleString('vi-VN');
const last = d.thi[0];
if (last) {
  const el = document.getElementById('gx-last');
  el.textContent = `Lần thi thử trước: ${last.correct}/${last.total} · ${last.passed ? 'Đạt' : 'Không đạt'} · hạng ${last.hang} · ${ago(last.at)}`;
  el.hidden = false;
}
for (const tr of document.querySelectorAll('tr[data-ids]')) {
  const ids = tr.dataset.ids.split(',');
  const done = ids.filter((id) => id in d.hoc);
  if (!done.length) continue;
  $('done', tr).textContent = vi(done.length);
  $('ok', tr).textContent = vi(done.filter((id) => d.hoc[id] === 1).length);
  $('go', tr).textContent = done.length === ids.length ? 'Làm lại' : 'Học tiếp';
}
// Tổng cả bộ đề: chỉ đếm câu có trong bộ này (khóa lưu đã riêng theo loại bằng)
const all = new Set([...document.querySelectorAll('tr[data-ids]')].flatMap((tr) => tr.dataset.ids.split(',')));
const ok = [...all].filter((id) => d.hoc[id] === 1).length;
const bad = [...all].filter((id) => d.hoc[id] === 0).length;
if (ok + bad) {
  $('all-done').textContent = vi(ok + bad);
  $('all-ok').textContent = vi(ok);
  $('all-bad').textContent = vi(bad);
  $('all-left').textContent = vi(all.size - ok - bad);
  $('all-bar').style.width = `${Math.round(((ok + bad) / all.size) * 100)}%`;
}
const wEl = $('wrong');
if (wEl && bad) wEl.textContent = `${vi(bad)} câu đang sai`;
