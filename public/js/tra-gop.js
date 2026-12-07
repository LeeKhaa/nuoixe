// Công cụ Trả góp trên trình duyệt: 1 xe và giá, tới 3 gói vay (mỗi gói 1 cột), bảng so các gói.
// Công thức, bảng và câu chữ lấy từ model của site (/js/models/), không viết lại ở đây.
import { plan } from './models/tragop.model.js';
import { formatVND, toInput } from './models/so.js';
import { FIELDS, MAX_PLANS, LETTERS, suffix, idOf, paramOf, planLabel, checkField, crossCheck, toPlanInput, planTable, verdict, explain } from './models/tragop.fields.js';

const DATA = JSON.parse(document.getElementById('tragop-data').textContent);
const STORE = 'nx-tragop'; // cùng dạng tham số với bản 2 gói trước đây (kl, tt, kl2, tt2…) nên số cũ vẫn đọc được
const form = document.getElementById('tragop');
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const out = (k) => $(`[data-r="${k}"]`);
const el = (name) => form.elements[name];
const mk = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const planFields = FIELDS.filter((f) => f.group === 'goi');
const priceField = FIELDS.find((f) => f.id === 'price');
const inTable = $('#tg-in');
const outTable = $('#tg-out');

// Mỗi gói: chữ trong các ô { name, method, down, downUnit, months, rate, rateUnit, insurance, processing, collection }
let plans = [];
let show = 0; // gói đang xem trên điện thoại (mỗi lần 1 cột)
const fromDefaults = (d) => ({
  name: d.name || '', method: d.method,
  ...Object.fromEntries(planFields.flatMap((f) => [[f.id, toInput(d[f.id] ?? NaN)], ...(f.units ? [[f.id + 'Unit', d[f.id + 'Unit']]] : [])])),
});
const labelOf = (i) => planLabel(i, plans[i].name.trim());

// Mẫu ô của từng hàng: chép từ cột gói A lúc tải trang, để thêm gói thì dựng cột y hệt
const templates = new Map([...inTable.tBodies[0].rows].map((tr) => [tr.dataset.row, tr.cells[1].cloneNode(true)]));
const rowLabels = new Map([...inTable.tBodies[0].rows].map((tr) => [tr.dataset.row, tr.cells[0].firstChild.textContent]));

// ---------- Trạng thái ⇄ URL / bộ nhớ máy ----------
function toParams() {
  const p = new URLSearchParams();
  p.set('xe', el('xe').value);
  p.set('gia', el('price').value.trim());
  plans.forEach((v, i) => {
    const s = suffix(i);
    p.set('kl' + s, v.method);
    if (v.name.trim()) p.set('ten' + s, v.name.trim());
    for (const f of planFields) {
      if (v[f.id].trim() !== '') p.set(paramOf(f, i), v[f.id].trim());
      if (f.units) p.set(paramOf(f, i) + 'u', v[f.id + 'Unit']);
    }
  });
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
  plans = [];
  for (let i = 0; i < MAX_PLANS; i++) {
    const s = suffix(i);
    if (!p.has('kl' + s)) continue;
    const v = { name: p.get('ten' + s) || '', method: p.get('kl' + s) === 'phang' ? 'phang' : 'giam-dan' };
    for (const f of planFields) {
      // Có lưu gói này thì ô trống trên URL nghĩa là người dùng đã xóa
      v[f.id] = p.get(paramOf(f, i)) ?? '';
      if (f.units) { const u = p.get(paramOf(f, i) + 'u'); v[f.id + 'Unit'] = f.units.some((x) => x.value === u) ? u : f.units[0].value; }
    }
    plans.push(v);
    if (i === 0 && p.get('goi') === '1') break; // link cũ chế độ "1 gói"
  }
  if (!plans.length) plans = DATA.defaults.plans.map(fromDefaults);
}

function save() {
  const qs = toParams().toString();
  history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  try { localStorage.setItem(STORE, qs); } catch (e) { /* chế độ riêng tư: bỏ qua */ }
}

// ---------- Bảng nhập các gói ----------
function cellFor(row, i) {
  const td = templates.get(row).cloneNode(true);
  const s = suffix(i);
  const v = plans[i];
  const base = row === 'name' ? 'ten' : row === 'method' ? 'method' : row;
  const id = base + s;
  for (const n of $$('[data-part]', td)) {
    const part = n.dataset.part;
    if (part === 'input') {
      n.id = id; n.name = id; n.dataset.i = i;
      n.value = row === 'name' ? v.name : row === 'method' ? v.method : v[row];
      if (n.hasAttribute('aria-describedby')) n.setAttribute('aria-describedby', `${id}-err`);
      if (row === 'name') n.placeholder = planLabel(i);
    }
    if (part === 'unit') { n.id = `${id}U`; n.name = `${id}U`; n.dataset.i = i; n.value = v[row + 'Unit']; n.setAttribute('aria-label', `Đơn vị của ô ${rowLabels.get(row)} – ${planLabel(i)}`); }
    if (part === 'err') { n.id = `${id}-err`; n.textContent = ''; }
    if (part === 'label') { n.htmlFor = id; n.textContent = `${rowLabels.get(row)} – ${planLabel(i)}`; }
    if (part === 'wrap') { n.dataset.field = id; n.classList.remove('field--error'); }
  }
  return td;
}

function buildInputs() {
  const canAdd = plans.length < MAX_PLANS;
  const head = inTable.tHead.rows[0];
  head.replaceChildren(head.cells[0], ...plans.map((v, i) => {
    const x = mk('button', { className: 'cp-car__x', type: 'button', textContent: '×', disabled: plans.length === 1 });
    x.setAttribute('aria-label', `Bỏ ${planLabel(i)}`);
    x.addEventListener('click', () => removePlan(i));
    return mk('th', { scope: 'col' }, mk('div', { className: 'tg-gh' }, mk('span', { className: 'tg-letter', textContent: LETTERS[i] }), x));
  }));
  if (canAdd) {
    const add = mk('button', { className: 'tg-add', type: 'button', id: 'tg-add', textContent: '+ Thêm gói' });
    add.addEventListener('click', addPlan);
    head.append(mk('th', { scope: 'col', className: 'tg-addcol' }, add));
  }
  for (const tr of inTable.tBodies[0].rows) {
    tr.replaceChildren(tr.cells[0], ...plans.map((v, i) => cellFor(tr.dataset.row, i)));
    if (canAdd) tr.append(mk('td', { className: 'tg-addcol' }));
  }
  out('count').textContent = `tối đa ${MAX_PLANS} gói · đã có ${plans.length}`;
  out('full').hidden = canAdd;
}

function addPlan() {
  const prev = plans[plans.length - 1];
  // Gói mới chép sẵn trả trước và kỳ hạn của gói trước, các ô khác để trống
  plans.push({ ...fromDefaults({ method: 'giam-dan', downUnit: prev.downUnit, rateUnit: 'thang' }), down: prev.down, months: prev.months });
  show = plans.length - 1;
  rebuild();
  el(`ten${suffix(plans.length - 1)}`).focus();
}

function removePlan(i) {
  plans.splice(i, 1);
  show = Math.min(show, plans.length - 1);
  rebuild();
  ($('#tg-add') || el(`ten${suffix(Math.min(i, plans.length - 1))}`)).focus();
}

// ---------- Kiểm ô ----------
function setError(id, msg) {
  $(`[data-field="${id}"]`)?.classList.toggle('field--error', !!msg);
  const err = $(`#${id}-err`);
  if (err) err.textContent = msg || '';
  if (msg) el(id).setAttribute('aria-invalid', 'true'); else el(id).removeAttribute('aria-invalid');
}

function readPrice() {
  const { value, error } = checkField(priceField, el('price').value);
  setError('price', error);
  return value;
}

function readPlan(i, price) {
  const src = plans[i];
  const v = { method: src.method, name: src.name };
  let ok = true;
  for (const f of planFields) {
    const unit = f.units ? src[f.id + 'Unit'] : undefined;
    if (f.units) v[f.id + 'Unit'] = unit;
    const { value, error } = checkField(f, src[f.id], unit);
    v[f.id] = value;
    setError(idOf(f, i), error);
    if (error) ok = false;
  }
  for (const [k, msg] of Object.entries(crossCheck(v, price))) {
    const id = idOf(FIELDS.find((x) => x.id === k), i);
    if (!$(`#${id}-err`).textContent) setError(id, msg);
    ok = false;
  }
  return { v, ok };
}

// ---------- Bảng so + giải thích + lịch trả ----------
function buildOutput() {
  const filler = plans.length < MAX_PLANS;
  const head = outTable.tHead.rows[0];
  head.replaceChildren(head.cells[0], ...plans.map(() => mk('th', { scope: 'col', className: 'is-num cp-col' }, mk('span', { className: 'cp-name' }), mk('span', { className: 'cp-tag' }))));
  if (filler) head.append(mk('th', { scope: 'col', className: 'tg-filler' }));
  const keys = planTable([null, null], ['', '']).rows; // đủ hàng (gồm "Đắt hơn gói rẻ nhất"), ẩn/hiện khi điền
  outTable.tBodies[0].replaceChildren(...keys.map((r) => {
    const tr = mk('tr', { className: `cp-row--${r.key}${r.total ? ' cp-total' : ''}${r.big ? ' tg-big' : ''}${r.strong ? ' tg-strong' : ''}` }, mk('th', { scope: 'row', textContent: r.label }));
    tr.dataset.row = r.key;
    plans.forEach(() => {
      const td = mk('td', { className: 'is-num' }, mk('span', { className: 'cp-v' }));
      if (r.big) td.append(mk('span', { className: 'tg-low', textContent: 'trả tháng thấp nhất', hidden: true }));
      if (r.total) td.append(mk('span', { className: 'cp-bar' }, mk('span')));
      tr.append(td);
    });
    if (filler) tr.append(mk('td', { className: 'tg-filler' }));
    return tr;
  }));
  out('schedules').replaceChildren(...plans.map((v, i) => {
    const table = mk('table', { className: 'table' },
      mk('thead', {}, mk('tr', {}, ...['Tháng', 'Trả kỳ này', 'Tiền gốc', 'Tiền lãi', 'Phí thu hộ', 'Còn nợ'].map((t, k) => mk('th', { scope: 'col', className: k ? 'is-num' : '', textContent: t })))),
      mk('tbody'));
    const d = mk('details', { className: 'accordion__item' }, mk('summary'), mk('div', { className: 'table-wrap' }, table));
    d.dataset.schedule = i;
    return d;
  }));
}

function fillOutput(t) {
  t.head.forEach((h, i) => {
    const th = outTable.tHead.rows[0].cells[i + 1];
    th.classList.toggle('is-best', h.best);
    th.querySelector('.cp-name').textContent = h.label;
    th.querySelector('.cp-tag').textContent = h.tag;
  });
  const rows = new Map([...outTable.tBodies[0].rows].map((tr) => [tr.dataset.row, tr]));
  for (const tr of rows.values()) tr.hidden = !t.rows.some((r) => r.key === tr.dataset.row);
  for (const r of t.rows) {
    r.cells.forEach((cell, i) => {
      const td = rows.get(r.key).cells[i + 1];
      td.classList.toggle('is-best', cell.best);
      td.querySelector('.cp-v').textContent = cell.text;
      if (r.big) td.querySelector('.tg-low').hidden = !cell.low;
      if (cell.share) td.querySelector('.cp-bar > span').style.width = cell.share;
    });
  }
}

function fillSchedule(i, p, fee) {
  const box = $(`[data-schedule="${i}"]`);
  $('summary', box).textContent = `${labelOf(i)}${p ? ` – ${p.schedule.length} kỳ` : ''}`;
  box.hidden = !p;
  if (!p) return;
  $('tbody', box).replaceChildren(...p.schedule.map((r) => mk('tr', {},
    mk('th', { scope: 'row', textContent: String(r.month) }),
    ...[r.payment + fee, r.principal, r.interest, fee, r.balance].map((n) => mk('td', { className: 'is-num', textContent: formatVND(n) })))));
}

function update() {
  const price = readPrice();
  const read = plans.map((v, i) => readPlan(i, price));
  const ps = read.map((r) => (price !== null && r.ok ? plan(toPlanInput(price, r.v)) : null));
  out('error').hidden = ps.every(Boolean);
  const table = planTable(ps, plans.map((v, i) => labelOf(i)));
  fillOutput(table);
  renderTabs(table.head.findIndex((h) => h.best));
  const verdictText = ps.every(Boolean) ? verdict(ps, read.map((r) => r.v)) : '';
  out('verdict').textContent = verdictText;
  out('verdict').hidden = !verdictText;
  out('why').replaceChildren(...ps.map((p, i) => {
    if (!p) return '';
    const lines = explain(p, `Gói ${LETTERS[i]}`);
    return mk('div', { className: 'alert alert--info tg-why__box' }, mk('div', {},
      mk('p', { className: 't-label', textContent: labelOf(i) }),
      lines.length ? mk('ul', { className: 'tg-explain' }, ...lines.map((t) => mk('li', { textContent: t })))
        : mk('p', { className: 'tg-explain-none', textContent: 'Không có phí nào làm lãi thật cao hơn lãi quảng cáo.' })));
  }));
  out('why-wrap').hidden = !ps.some(Boolean);
  ps.forEach((p, i) => fillSchedule(i, p, p ? read[i].v.collection || 0 : 0));
  save();
}

// Điện thoại: hàng nút Gói A | Gói B | Gói C, chỉ hiện cột của gói đang chọn
function renderTabs(best) {
  form.dataset.show = String(show);
  for (const box of $$('.tg-tabs')) {
    const btns = plans.map((v, i) => {
      const b = mk('button', { type: 'button', className: 'tg-tab' }, `Gói ${LETTERS[i]}`);
      if (i === best && plans.length > 1) b.append(mk('span', { className: 'tg-tab__best', textContent: 'Rẻ nhất' }));
      b.setAttribute('aria-pressed', String(i === show));
      b.addEventListener('click', () => { show = i; renderTabs(best); });
      return b;
    });
    if (plans.length < MAX_PLANS) {
      const add = mk('button', { type: 'button', className: 'tg-tab tg-tab--add', textContent: '+ Thêm gói' });
      add.addEventListener('click', addPlan);
      btns.push(add);
    }
    box.replaceChildren(...btns);
  }
}

function rebuild() { buildInputs(); buildOutput(); update(); }

// Đổi đơn vị trả trước: đổi luôn số đang nhập cho khớp (30% ⇄ 17.127.000 đ)
function convertDown(i) {
  const v = plans[i];
  const price = checkField(priceField, el('price').value).value;
  const raw = checkField({ ...FIELDS.find((f) => f.id === 'down'), units: null, min: 0, max: Infinity }, v.down).value;
  if (price === null || raw === null) return;
  v.down = v.downUnit === 'vnd' ? toInput(Math.round((price * raw) / 100)) : toInput(Math.round((raw / price) * 1000) / 10);
  el(`down${suffix(i)}`).value = v.down;
}

// Đổi đơn vị lãi: %/tháng ⇄ %/năm (×12)
function convertRate(i) {
  const v = plans[i];
  const raw = checkField({ ...FIELDS.find((f) => f.id === 'rate'), units: null, min: 0, max: Infinity }, v.rate).value;
  if (raw === null) return;
  v.rate = toInput(Math.round((v.rateUnit === 'nam' ? raw * 12 : raw / 12) * 1000) / 1000);
  el(`rate${suffix(i)}`).value = v.rate;
}

// ---------- Sự kiện ----------
function syncFrom(t) {
  if (t.dataset.i === undefined) return false;
  const v = plans[t.dataset.i];
  const f = t.dataset.f;
  if (t.dataset.part === 'unit') v[f + 'Unit'] = t.value; else v[f] = t.value;
  return true;
}
form.addEventListener('input', (e) => {
  if (e.target.id === 'price') el('xe').value = 'tu-nhap';
  syncFrom(e.target);
  if (e.target.matches('input')) update();
});
form.addEventListener('change', (e) => {
  const t = e.target;
  if (t.name === 'xe' && DATA.prices[t.value]) el('price').value = toInput(DATA.prices[t.value]);
  if (syncFrom(t) && t.dataset.part === 'unit') (t.dataset.f === 'down' ? convertDown : convertRate)(Number(t.dataset.i));
  if (t.matches('select')) update();
});
form.addEventListener('focusout', (e) => {
  // Rời ô tiền thì viết lại có dấu chấm hàng nghìn: 57090000 → 57.090.000
  const t = e.target;
  const f = t.id === 'price' ? priceField : planFields.find((x) => x.id === t.dataset.f && t.dataset.part === 'input');
  if (!f) return;
  const isVnd = f.units && plans[t.dataset.i][f.id + 'Unit'] === 'vnd';
  if (f.decimal && !isVnd) return;
  const { value, error } = checkField({ ...f, units: null, min: 0, max: Infinity, integer: false }, t.value);
  if (!error && value !== null) { t.value = toInput(value); syncFrom(t); }
});
form.addEventListener('submit', (e) => e.preventDefault());

$('#chia-se').addEventListener('click', async () => {
  const msg = $('#chia-se-tb');
  try { await navigator.clipboard.writeText(location.href); msg.textContent = 'Đã chép link. Ai mở link sẽ thấy đúng các gói bạn đã nhập.'; }
  catch (e) { msg.textContent = `Chép link này: ${location.href}`; }
});

$('#dat-lai').addEventListener('click', () => {
  try { localStorage.removeItem(STORE); } catch (e) { /* bỏ qua */ }
  el('xe').value = DATA.defaults.priceKey;
  el('price').value = toInput(DATA.defaults.price);
  plans = DATA.defaults.plans.map(fromDefaults);
  $('#chia-se-tb').textContent = '';
  rebuild();
});

// ---------- Khởi động: URL trước, rồi số đã nhớ trong máy ----------
let start = new URLSearchParams(location.search);
if (![...start.keys()].length) {
  try { start = new URLSearchParams(localStorage.getItem(STORE) || ''); } catch (e) { /* bỏ qua */ }
}
fromParams(start);
rebuild();
