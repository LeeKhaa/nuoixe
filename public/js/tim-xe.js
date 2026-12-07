// Tìm xe hợp với bạn trên trình duyệt: cùng model với lúc build.
import { rank, YEARS } from './models/timxe.model.js';
import { formatVND, formatSo, formatTr } from './models/so.js';

const DATA = JSON.parse(document.getElementById('tx-data').textContent);
const form = document.getElementById('tim-xe');
const $ = (k) => document.querySelector(`[data-r="${k}"]`);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const state = { ...DATA.defaults };
const params = new URLSearchParams(location.search);
const groups = [...form.querySelectorAll('[data-group]')];
const valid = (g, v) => [...form.querySelectorAll(`[data-group="${g}"] .chip`)].some((c) => c.dataset.v === v);
for (const g of ['budget', 'km', 'type', 'area']) {
  const v = params.get(g);
  if (v !== null && valid(g, v)) state[g] = g === 'km' ? Number(v) : v;
}

function update() {
  for (const g of groups) for (const c of g.querySelectorAll('.chip')) c.setAttribute('aria-pressed', String(c.dataset.v === String(state[g.dataset.group])));
  const list = rank(DATA.cars, state, { fuelPrice: DATA.fuelPrice, fees: DATA.fees });
  $('count').textContent = list.length;
  $('empty').hidden = list.length > 0;
  $('list').innerHTML = list.map((c, i) => `<li class="tk-car${i ? '' : ' is-top'}"><span class="tk-rank">${i + 1}</span><span class="tk-car__main"><a href="/xe/${c.slug}">${esc(c.name)}</a>${c.method === 'udc' ? '<span class="badge badge--neutral">đo cách mới</span>' : ''}<span class="tk-car__meta">Lăn bánh ${formatTr(c.rollon)} tr · xăng ${formatVND(Math.round(c.fuelMonth / 1000) * 1000)}/tháng · ${formatSo(c.l100, 2)} L/100 km</span></span><span class="tk-sum"><b>${formatTr(c.total)} tr</b><span>${YEARS} năm</span></span></li>`).join('');
}

form.addEventListener('click', (e) => {
  const c = e.target.closest('.chip');
  if (!c) return;
  const g = c.closest('[data-group]').dataset.group;
  state[g] = g === 'km' ? Number(c.dataset.v) : c.dataset.v;
  update();
  history.replaceState(null, '', `?${new URLSearchParams(state)}`);
});
if (location.search) update();
