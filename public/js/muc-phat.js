// Mức phạt xe máy: lọc theo nhóm và chữ tìm (bảng đã có sẵn khi build, JS chỉ ẩn/hiện dòng).
import { match } from './models/mucphat.model.js';

const D = JSON.parse(document.getElementById('mp-data').textContent);
const form = document.getElementById('muc-phat');
form.addEventListener('submit', (e) => e.preventDefault()); // lọc tại chỗ, không gửi form (Enter trong ô tìm)
const rows = [...document.querySelectorAll('.mp-table tbody tr')];
const $ = (k) => document.querySelector(`[data-r="${k}"]`);
let group = '';

function update() {
  const q = form.elements['mp-q'].value;
  let n = 0;
  rows.forEach((tr, k) => { const on = match(D.items[k], group, q); tr.hidden = !on; n += on; });
  $('count').textContent = n;
  $('empty').hidden = n > 0;
  for (const c of form.querySelectorAll('.chip')) c.setAttribute('aria-pressed', String(c.dataset.v === group));
}

form.addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (!c) return; group = c.dataset.v; update(); });
form.elements['mp-q'].addEventListener('input', update);
