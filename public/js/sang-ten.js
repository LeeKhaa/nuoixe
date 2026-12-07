// Phí sang tên xe cũ trên trình duyệt: cùng model và biểu phí với lúc build.
import { transfer } from './models/sangten.model.js';
import { parseSo, formatVND, formatSo } from './models/so.js';

const D = JSON.parse(document.getElementById('st-data').textContent);
const R = D.rules;
const form = document.getElementById('sang-ten');
const $ = (k) => document.querySelector(`[data-r="${k}"]`);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pressed = (g) => form.querySelector(`[data-group="${g}"] .chip[aria-pressed="true"]`)?.dataset.v;
const st = { level: Number(pressed('level') ?? 2), plate: pressed('plate') || 'keep' };

function update() {
  for (const c of form.querySelectorAll('[data-group="level"] .chip')) c.setAttribute('aria-pressed', String(Number(c.dataset.v) === st.level));
  for (const c of form.querySelectorAll('[data-group="plate"] .chip')) c.setAttribute('aria-pressed', String(c.dataset.v === st.plate));
  const own = form.elements.xe.value === 'tu-nhap';
  $('gia-field').hidden = !own;
  let name, price;
  if (own) {
    const { value, error } = parseSo(form.elements.gia.value);
    const err = error || (value === null ? 'Nhập giá xe mới, ví dụ 30.000.000.' : value < 1e6 || value > 2e9 ? 'Nhập từ 1 triệu đến 2 tỷ đồng.' : '');
    document.getElementById('gia-err').textContent = err;
    form.elements.gia.closest('.field').classList.toggle('field--error', !!err);
    if (err) return;
    name = 'Xe của bạn'; price = value;
  } else ({ name, price } = D.cars[form.elements.xe.value]);
  const r = transfer(price, st.level, st.plate, R);
  $('title').textContent = `${name} · dùng ${R.remain.levels[st.level].label.toLowerCase()}`;
  $('total').textContent = formatVND(r.total);
  const rows = [
    [own ? 'Giá xe mới' : 'Giá xe mới (giá đề xuất bản rẻ nhất)', formatVND(price)],
    [`Giá tính trước bạ (× ${formatSo(r.rate * 100)}% còn lại)`, formatVND(r.base)],
    [`Lệ phí trước bạ lần 2 (${formatSo(R.truocBa2.rate * 100)}%)`, formatVND(r.truocBa)],
    [r.regItem, formatVND(r.reg)],
  ];
  $('rows').innerHTML = rows.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${v}</dd></div>`).join('');
}

form.addEventListener('input', update);
form.addEventListener('change', update);
form.addEventListener('click', (e) => {
  const c = e.target.closest('.chip'); if (!c) return;
  const g = c.closest('[data-group]').dataset.group;
  st[g] = g === 'level' ? Number(c.dataset.v) : c.dataset.v;
  update();
});
