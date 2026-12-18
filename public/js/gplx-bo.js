// Trang tất cả câu của bộ đề: tìm theo chữ (có hoặc không dấu) hoặc số câu, lọc, bật đáp án, trạng thái từng câu.
// Danh sách có sẵn trong HTML; ở đây chỉ ẩn hiện từng dòng. Tiến độ đọc từ máy người dùng.
import { load } from './gplx-store.js';

const d = load();
const list = document.getElementById('gb-list');
const items = [...list.querySelectorAll('li[data-id]')];
const sections = [...list.querySelectorAll('.gb-ch')];
const q = document.getElementById('gb-q');
const ans = document.getElementById('gb-ans');
const count = document.getElementById('gb-count');
const empty = document.getElementById('gb-empty');
const chips = document.querySelector('[data-group="loc"]');
const total = items.length;
let loc = '';

// Bỏ dấu để gõ "vuot xe" vẫn ra "vượt xe"
const fold = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const rows = items.map((li) => {
  const t = li.querySelector('[data-t]');
  const text = t.textContent;
  return { li, t, text, id: li.dataset.id, hay: fold(`${text} ${li.querySelector('.gb-ans').textContent}`), liet: li.hasAttribute('data-liet'), img: li.hasAttribute('data-img') };
});

// Trạng thái từng câu
let done = 0;
for (const r of rows) {
  const v = d.hoc[r.id];
  const st = r.li.querySelector('[data-st]');
  if (v === 1) { st.textContent = 'Đúng'; st.className = 'is-ok'; done++; }
  else if (v === 0) { st.textContent = 'Sai'; st.className = 'is-bad'; done++; }
  else st.textContent = 'Chưa làm';
}

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
// Tô chữ khớp: tìm trên bản bỏ dấu, tô đúng vị trí đó trong câu gốc (bỏ dấu không đổi độ dài chuỗi NFC sau khi gộp lại)
function mark(r, key) {
  if (!key) { r.t.textContent = r.text; return; }
  const f = fold(r.text);
  if (f.length !== r.text.length) { r.t.textContent = r.text; return; }
  let out = '', i = 0, j;
  while ((j = f.indexOf(key, i)) !== -1) { out += esc(r.text.slice(i, j)) + `<mark>${esc(r.text.slice(j, j + key.length))}</mark>`; i = j + key.length; }
  r.t.innerHTML = out + esc(r.text.slice(i));
}

function apply() {
  const raw = q.value.trim();
  const key = fold(raw);
  const num = (key.match(/^(?:cau\s*)?(\d{1,3})$/) || [])[1];
  let shown = 0;
  for (const r of rows) {
    const v = d.hoc[r.id];
    const okLoc = !loc || (loc === 'chua' && v === undefined) || (loc === 'sai' && v === 0) || (loc === 'liet' && r.liet) || (loc === 'hinh' && r.img);
    const okKey = !key || (num ? r.id === num : r.hay.includes(key));
    const on = okLoc && okKey;
    r.li.hidden = !on;
    if (on) { shown++; mark(r, num ? '' : key); }
  }
  for (const s of sections) s.hidden = !s.querySelector('li:not([hidden])');
  empty.hidden = shown > 0;
  const filtered = key || loc;
  count.textContent = filtered ? `${shown.toLocaleString('vi-VN')} / ${total} câu` : `${total} câu${done ? ` · đã làm ${done.toLocaleString('vi-VN')}` : ''}`;
  // Giữ từ khóa trên địa chỉ trang để gửi link hoặc quay lại vẫn thấy kết quả
  const u = new URL(location.href);
  if (raw) u.searchParams.set('q', raw); else u.searchParams.delete('q');
  history.replaceState(null, '', u);
}

let timer;
q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(apply, 120); });
chips.addEventListener('click', (e) => {
  const c = e.target.closest('.chip'); if (!c) return;
  for (const x of chips.querySelectorAll('.chip')) x.setAttribute('aria-pressed', String(x === c));
  loc = c.dataset.v; apply();
});
ans.addEventListener('change', () => list.classList.toggle('is-noans', !ans.checked));

// Mục lục: sáng chương đang xem
const toc = new Map([...document.querySelectorAll('[data-toc]')].map((a) => [a.dataset.toc, a]));
const io = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) for (const [k, a] of toc) a.toggleAttribute('aria-current', k === e.target.id);
}, { rootMargin: '-30% 0px -60% 0px' });
for (const s of sections) io.observe(s);

const start = new URLSearchParams(location.search).get('q');
if (start) q.value = start;
apply();
