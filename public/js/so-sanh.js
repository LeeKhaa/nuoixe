// So sánh 2 xe trên trình duyệt. Công thức và cách định dạng lấy từ model của site (build chép sang /js/models/).
import { compare2, rows, summary } from './models/sosanh.model.js';
import { parseSo } from './models/so.js';

const DATA = JSON.parse(document.getElementById('sosanh-data').textContent);
const form = document.getElementById('sosanh');
const $ = (sel) => document.querySelector(sel);
const out = (k) => $(`[data-r="${k}"]`);
const el = (id) => form.elements[id];
const YEARS = [...el('nam').options].map((o) => Number(o.value));

function readKm() {
  const { value, error } = parseSo(el('km').value);
  const err = error || (value === null ? 'Nhập số km mỗi ngày.' : value < 1 || value > 500 ? 'Nhập từ 1 đến 500 km.' : '');
  $('#km-err').textContent = err;
  form.querySelector('[for="km"]').closest('.field').classList.toggle('field--error', !!err);
  return err ? null : value;
}

function fuelWarning(a, b) {
  if (a.method === b.method) return '';
  const m = { cu: 'cách đo cũ', udc: 'cách đo mới (UDC)' };
  return `${a.name} và ${b.name} đo mức ăn xăng theo cách khác nhau (${m[a.method]} và ${m[b.method]}), không so trực tiếp được.`;
}

function update() {
  const sa = el('a').value, sb = el('b').value;
  const a = DATA.cars[sa], b = DATA.cars[sb];
  const km = readKm();
  const years = Number(el('nam').value);
  const area = el('kv').value;
  const ok = km !== null && a && b;
  out('error').hidden = ok;
  out('table-wrap').hidden = !ok;
  out('summary').hidden = !ok;
  if (!ok) return;

  const r = compare2(a, b, { kmPerDay: km, years, fuelPrice: DATA.fuelPrice, area, fees: DATA.fees });
  for (const [k, slug, car] of [['a', sa, a], ['b', sb, b]]) {
    const link = out(`${k}-name`);
    link.textContent = car.name;
    link.href = `/xe/${slug}`;
  }
  const tbody = out('rows');
  tbody.replaceChildren(...rows(r, a, b, years, DATA.fees.bienSo.areas[area].label).map((x) => {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    if (x.group) {
      tr.className = 'ss-group';
      th.scope = 'colgroup';
      th.colSpan = 3;
      th.textContent = x.group;
      tr.append(th);
      return tr;
    }
    tr.dataset.row = x.key;
    if (x.strong) tr.className = 'is-strong';
    th.scope = 'row';
    th.textContent = x.label;
    if (x.hint) {
      const hint = document.createElement('span');
      hint.className = 'ss-hint';
      hint.textContent = x.hint;
      th.append(hint);
    }
    tr.append(th);
    for (const c of ['a', 'b']) {
      const td = document.createElement('td');
      td.className = 'is-num' + (x.better === c ? ' is-better' : '');
      td.dataset.c = c;
      td.textContent = x[c];
      tr.append(td);
    }
    return tr;
  }));
  out('summary').textContent = summary(r, a, b, years);
  document.querySelectorAll('[data-r="src"]').forEach((span, i) => {
    const s = (i === 0 ? a : b).src;
    const link = document.createElement('a');
    link.href = s.url; link.rel = 'noopener'; link.target = '_blank'; link.textContent = s.label;
    span.replaceChildren(`${s.name}: `, link, `, tra ${s.date}${s.note ? ` (${s.note})` : ''}.`);
  });
  const warn = fuelWarning(a, b);
  out('warn').hidden = !warn;
  out('warn-text').textContent = warn;
  out('cost-link').href = `/chi-phi-nuoi-xe?xe=${sa}&xe2=${sb}&km=${encodeURIComponent(el('km').value.trim())}`;

  const p = new URLSearchParams({ a: sa, b: sb, km: el('km').value.trim(), nam: String(years), kv: area });
  history.replaceState(null, '', `?${p}`);
}

form.addEventListener('input', update);
form.addEventListener('change', update);
form.addEventListener('submit', (e) => e.preventDefault());

$('#doi-cho').addEventListener('click', () => {
  const a = el('a').value;
  el('a').value = el('b').value;
  el('b').value = a;
  update();
});

$('#chia-se').addEventListener('click', async () => {
  const msg = $('#chia-se-tb');
  try { await navigator.clipboard.writeText(location.href); msg.textContent = 'Đã chép link. Ai mở link sẽ thấy đúng 2 xe này.'; }
  catch (e) { msg.textContent = `Chép link này: ${location.href}`; }
});

// Khởi động: đọc ?a=&b=&km=&nam= (link chia sẻ, nút "So sánh" trên trang xe)
const p = new URLSearchParams(location.search);
const has = (sel, v) => [...el(sel).options].some((o) => o.value === v);
if (has('a', p.get('a'))) el('a').value = p.get('a');
if (has('b', p.get('b'))) el('b').value = p.get('b');
if (p.get('km')) el('km').value = p.get('km');
if (YEARS.includes(Number(p.get('nam')))) el('nam').value = p.get('nam');
if (has('kv', p.get('kv'))) el('kv').value = p.get('kv');
if ([...p.keys()].length) update();
