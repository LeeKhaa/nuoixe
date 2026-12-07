// Kiểm định khí thải trên trình duyệt: cùng model và luật (data/khi-thai.json) với lúc build.
import { check, describe } from './models/khithai.model.js';

const RULES = JSON.parse(document.getElementById('kt-data').textContent);
const form = document.getElementById('khi-thai');
const $ = (k) => document.querySelector(`[data-r="${k}"]`);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const chips = [...form.querySelectorAll('[data-group="kind"] .chip')];
let kind = chips.find((c) => c.getAttribute('aria-pressed') === 'true')?.dataset.v || 'mo-to';
const params = new URLSearchParams(location.search);
if (chips.some((c) => c.dataset.v === params.get('loai'))) kind = params.get('loai');
if ([...form.elements.noi.options].some((o) => o.value === params.get('noi'))) form.elements.noi.value = params.get('noi');
if ([...form.elements.nam.options].some((o) => o.value === params.get('nam'))) form.elements.nam.value = params.get('nam');

function update() {
  const place = form.elements.noi.value, year = Number(form.elements.nam.value);
  for (const c of chips) c.setAttribute('aria-pressed', String(c.dataset.v === kind));
  const r = check({ place, kind, year }, RULES);
  const d = describe(r, year);
  $('title').textContent = d.title;
  $('lead').textContent = d.lead;
  $('steps').innerHTML = d.steps.map((s) => `<li><time datetime="${s.date}">${s.dateText}</time><span>${esc(s.text)}${s.note ? ` <span class="tk-tone tk-tone--${s.note.tone}">${esc(s.note.text)}</span>` : ''}</span></li>`).join('');
  $('lez').hidden = !r.lez;
}

form.addEventListener('change', () => { update(); save(); });
for (const c of chips) c.addEventListener('click', () => { kind = c.dataset.v; update(); save(); });
function save() { history.replaceState(null, '', `?${new URLSearchParams({ noi: form.elements.noi.value, loai: kind, nam: form.elements.nam.value })}`); }
if (location.search) update();
