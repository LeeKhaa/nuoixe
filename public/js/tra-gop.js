// Công cụ Trả góp trên trình duyệt. Công thức và chữ hiển thị lấy từ model của site (/js/models/).
import { plan } from './models/tragop.model.js';
import { formatVND, toInput } from './models/so.js';
import { FIELDS, idOf, paramOf, checkField, crossCheck, toPlanInput, summaryRows, explain, compareLine } from './models/tragop.fields.js';

const DATA = JSON.parse(document.getElementById('tragop-data').textContent);
const STORE = 'nx-tragop';
const form = document.getElementById('tragop');
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const out = (k) => $(`[data-r="${k}"]`);
const el = (name) => form.elements[name];
const planFields = FIELDS.filter((f) => f.group === 'goi');
const priceField = FIELDS.find((f) => f.id === 'price');
const methodId = (p) => (p === 'b' ? 'method2' : 'method');
let two = true;

// ---------- Trạng thái ⇄ URL / bộ nhớ máy ----------
function toParams() {
  const p = new URLSearchParams();
  p.set('xe', el('xe').value);
  p.set('gia', el('price').value.trim());
  for (const key of two ? ['a', 'b'] : ['a']) {
    const sfx = key === 'b' ? '2' : '';
    p.set('kl' + sfx, el(methodId(key)).value);
    for (const f of planFields) {
      const id = idOf(f, key);
      const v = el(id).value.trim();
      if (v !== '') p.set(paramOf(f, key), v);
      if (f.units) p.set(paramOf(f, key) + 'u', el(id + 'U').value);
    }
  }
  if (!two) p.set('goi', '1');
  return p;
}

function fromParams(p) {
  const setSel = (name, v) => { if (v !== null && [...el(name).options].some((o) => o.value === v)) el(name).value = v; };
  setSel('xe', p.get('xe'));
  if (p.has('gia')) {
    const g = checkField(priceField, p.get('gia'));
    el('price').value = g.value !== null ? toInput(g.value) : p.get('gia');
    // Giá đến từ trang xe không có trong danh sách (vd. xe ngừng bán): ghi là tự nhập
    if (el('xe').value !== p.get('xe')) el('xe').value = 'tu-nhap';
  }
  for (const key of ['a', 'b']) {
    const sfx = key === 'b' ? '2' : '';
    setSel(methodId(key), p.get('kl' + sfx));
    for (const f of planFields) {
      const id = idOf(f, key);
      const k = paramOf(f, key);
      // Có lưu gói này thì ô trống trên URL nghĩa là người dùng đã xóa
      if (p.has('kl' + sfx)) el(id).value = p.get(k) ?? '';
      if (f.units) setSel(id + 'U', p.get(k + 'u'));
    }
  }
  if (p.get('goi') === '1') two = false;
}

function save(p) {
  const qs = p.toString();
  history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  try { localStorage.setItem(STORE, qs); } catch (e) { /* chế độ riêng tư: bỏ qua */ }
}

// ---------- Kiểm ô ----------
function setError(id, msg) {
  const wrap = $(`[data-field="${id}"]`);
  wrap.classList.toggle('field--error', !!msg);
  $(`#${id}-err`).textContent = msg || '';
  if (msg) el(id).setAttribute('aria-invalid', 'true'); else el(id).removeAttribute('aria-invalid');
}

function readPrice() {
  const { value, error } = checkField(priceField, el('price').value);
  setError('price', error);
  return value;
}

function readPlan(key, price) {
  const v = { method: el(methodId(key)).value };
  let ok = true;
  for (const f of planFields) {
    const id = idOf(f, key);
    const unit = f.units ? el(id + 'U').value : undefined;
    if (f.units) v[f.id + 'Unit'] = unit;
    const { value, error } = checkField(f, el(id).value, unit);
    v[f.id] = value;
    setError(id, error);
    if (error) ok = false;
  }
  for (const [k, msg] of Object.entries(crossCheck(v, price))) {
    const id = idOf(FIELDS.find((x) => x.id === k), key);
    if (!$(`#${id}-err`).textContent) setError(id, msg);
    ok = false;
  }
  return { v, ok };
}

// ---------- Hiển thị ----------
function fillTable(rowsA, rowsB) {
  for (const [i, r] of rowsA.entries()) {
    const tr = $(`[data-row="${r.key}"]`);
    $('[data-c="a"]', tr).textContent = r.value;
    $('[data-c="b"]', tr).textContent = rowsB ? rowsB[i].value : '';
  }
}

function fillSchedule(key, p, fee) {
  const box = $(`[data-schedule="${key}"]`);
  box.hidden = !p;
  if (!p) return;
  const tbody = $('tbody', box);
  tbody.replaceChildren(...p.schedule.map((r) => {
    const tr = document.createElement('tr');
    const cells = [String(r.month), formatVND(r.payment + fee), formatVND(r.principal), formatVND(r.interest), formatVND(fee), formatVND(r.balance)];
    cells.forEach((text, i) => {
      const c = document.createElement(i === 0 ? 'th' : 'td');
      if (i === 0) c.scope = 'row'; else c.className = 'is-num';
      c.textContent = text;
      tr.append(c);
    });
    return tr;
  }));
}

function update() {
  const price = readPrice();
  const a = readPlan('a', price);
  const b = two ? readPlan('b', price) : { ok: true };
  const ok = price !== null && a.ok && b.ok;
  for (const n of $$('[data-r="b-col"]')) n.hidden = !two;
  out('error').hidden = ok;
  out('table-wrap').hidden = !ok;
  out('compare').hidden = !ok || !two;
  if (!ok) {
    for (const k of ['a-monthly', 'b-monthly', 'a-apr', 'b-apr']) out(k).textContent = '–';
    out('explain-box').hidden = true;
    fillSchedule('a', null); fillSchedule('b', null);
    return;
  }
  const pa = plan(toPlanInput(price, a.v));
  const pb = two ? plan(toPlanInput(price, b.v)) : null;
  const ra = summaryRows(pa), rb = pb && summaryRows(pb);
  out('a-monthly').textContent = formatVND(pa.monthly);
  out('a-apr').textContent = ra.at(-1).value;
  if (pb) {
    out('b-monthly').textContent = formatVND(pb.monthly);
    out('b-apr').textContent = rb.at(-1).value;
    out('compare').textContent = compareLine(pa, pb);
  }
  fillTable(ra, rb);
  const lines = [...explain(pa, two ? 'Gói A' : 'Gói này'), ...(pb ? explain(pb, 'Gói B') : [])];
  out('explain').replaceChildren(...lines.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  out('explain-box').hidden = !lines.length;
  fillSchedule('a', pa, a.v.collection || 0);
  fillSchedule('b', pb, pb ? b.v.collection || 0 : 0);
  save(toParams());
}

// ---------- Chế độ 1 gói / 2 gói ----------
function setMode(isTwo, run = true) {
  two = isTwo;
  for (const btn of $$('[data-mode]', form)) btn.setAttribute('aria-checked', String((btn.dataset.mode === '2') === two));
  $('#goi-b').hidden = !two;
  $('#goi-a legend').firstChild.textContent = two ? 'Gói A ' : 'Gói trả góp ';
  $('#goi-a legend .muted').hidden = !two;
  if (run) update();
}

// Đổi đơn vị trả trước: đổi luôn số đang nhập cho khớp (30% ⇄ 17.127.000 đ)
function convertDown(key) {
  const id = key === 'b' ? 'down2' : 'down';
  const unit = el(id + 'U').value;
  const price = checkField(priceField, el('price').value).value;
  const raw = checkField({ ...FIELDS.find((f) => f.id === 'down'), units: null, min: 0, max: Infinity }, el(id).value).value;
  if (price === null || raw === null) return;
  el(id).value = unit === 'vnd' ? toInput(Math.round((price * raw) / 100)) : toInput(Math.round((raw / price) * 1000) / 10);
}

// Đổi đơn vị lãi: %/tháng ⇄ %/năm (×12)
function convertRate(key) {
  const id = key === 'b' ? 'rate2' : 'rate';
  const raw = checkField({ ...FIELDS.find((f) => f.id === 'rate'), units: null, min: 0, max: Infinity }, el(id).value).value;
  if (raw === null) return;
  const v = el(id + 'U').value === 'nam' ? raw * 12 : raw / 12;
  el(id).value = toInput(Math.round(v * 1000) / 1000);
}

// ---------- Sự kiện ----------
form.addEventListener('input', (e) => {
  if (e.target.id === 'price') el('xe').value = 'tu-nhap';
  if (e.target.matches('input')) update();
});
form.addEventListener('change', (e) => {
  const n = e.target.name;
  if (n === 'xe' && DATA.prices[e.target.value]) el('price').value = toInput(DATA.prices[e.target.value]);
  if (n === 'downU' || n === 'down2U') convertDown(n === 'down2U' ? 'b' : 'a');
  if (n === 'rateU' || n === 'rate2U') convertRate(n === 'rate2U' ? 'b' : 'a');
  if (e.target.matches('select')) update();
});
form.addEventListener('focusout', (e) => {
  // Rời ô tiền thì viết lại có dấu chấm hàng nghìn: 57090000 → 57.090.000
  const f = FIELDS.find((x) => idOf(x, 'a') === e.target.id || idOf(x, 'b') === e.target.id);
  if (!f || (f.decimal && !(f.units && el(e.target.id + 'U').value === 'vnd'))) return;
  const { value, error } = checkField({ ...f, units: null, min: 0, max: Infinity, integer: false }, e.target.value);
  if (!error && value !== null) e.target.value = toInput(value);
});
form.addEventListener('submit', (e) => e.preventDefault());

const modeButtons = $$('[data-mode]', form);
for (const btn of modeButtons) {
  btn.addEventListener('click', () => setMode(btn.dataset.mode === '2'));
  btn.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const next = modeButtons[(modeButtons.indexOf(btn) + 1) % modeButtons.length];
    next.focus();
    setMode(next.dataset.mode === '2');
  });
}

$('#chia-se').addEventListener('click', async () => {
  const msg = $('#chia-se-tb');
  try { await navigator.clipboard.writeText(location.href); msg.textContent = 'Đã chép link. Ai mở link sẽ thấy đúng các số bạn đã nhập.'; }
  catch (e) { msg.textContent = `Chép link này: ${location.href}`; }
});

$('#dat-lai').addEventListener('click', () => {
  try { localStorage.removeItem(STORE); } catch (e) { /* bỏ qua */ }
  const d = DATA.defaults;
  el('xe').value = d.priceKey;
  el('price').value = toInput(d.price);
  for (const key of ['a', 'b']) {
    el(methodId(key)).value = d[key].method;
    for (const f of planFields) {
      const id = idOf(f, key);
      el(id).value = toInput(d[key][f.id] ?? NaN);
      if (f.units) el(id + 'U').value = d[key][f.id + 'Unit'];
    }
  }
  $('#chia-se-tb').textContent = '';
  setMode(true);
});

// ---------- Khởi động: URL trước, rồi số đã nhớ trong máy ----------
let start = new URLSearchParams(location.search);
if (![...start.keys()].length) {
  try { start = new URLSearchParams(localStorage.getItem(STORE) || ''); } catch (e) { /* bỏ qua */ }
}
fromParams(start);
setMode(two);
