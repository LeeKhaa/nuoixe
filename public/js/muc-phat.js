// Mức phạt xe máy, ô tô: lọc theo loại xe, nhóm và chữ tìm (bảng đã có sẵn khi build, JS chỉ ẩn/hiện dòng).
import { match } from './models/mucphat.model.js';

const D = JSON.parse(document.getElementById('mp-data').textContent);
const form = document.getElementById('muc-phat');
form.addEventListener('submit', (e) => e.preventDefault()); // lọc tại chỗ, không gửi form (Enter trong ô tìm)
const rows = [...document.querySelectorAll('.mp-table tbody tr')];
const $ = (k) => document.querySelector(`[data-r="${k}"]`);
const pick = { g: '', xe: '' };

function update() {
  const q = form.elements['mp-q'].value;
  let n = 0;
  rows.forEach((tr, k) => { const on = match(D.items[k], pick.g, q, pick.xe); tr.hidden = !on; n += on; });
  $('count').textContent = n;
  $('empty').hidden = n > 0;
  for (const box of form.querySelectorAll('.chips[data-k]')) {
    for (const c of box.querySelectorAll('.chip')) c.setAttribute('aria-pressed', String(c.dataset.v === pick[box.dataset.k]));
  }
}

form.addEventListener('click', (e) => {
  const c = e.target.closest('.chip');
  if (!c) return;
  pick[c.closest('.chips').dataset.k] = c.dataset.v;
  update();
});
form.elements['mp-q'].addEventListener('input', update);
