// Công cụ Chi phí nuôi xe trên trình duyệt: thông số chung nhập 1 lần, chọn tới 4 xe, bảng so chi phí mỗi tháng.
// Công thức và bảng lấy từ chính model của site (build chép sang /js/models/), không viết lại ở đây.
import { monthly } from './models/chiphi.model.js';
import { costTable } from './models/chiphi.table.js';
import { formatSo, toInput } from './models/so.js';
import { FIELDS, MAX_CARS, OWN_OIL, suffix, paramOf, checkField, crossCheck } from './models/chiphi.fields.js';

const DATA = JSON.parse(document.getElementById('chiphi-data').textContent);
const STORE = 'nx-chiphi2'; // cùng dạng tham số với bản 2 xe trước đây (xe, xe2, l, l2…) nên số cũ vẫn đọc được
const OLD_STORE = 'nx-chiphi'; // bản đầu luôn lưu giá xăng, kể cả khi người dùng không sửa
const CUSTOM = 'tu-nhap';
const form = document.getElementById('chiphi');
const $ = (sel, root = document) => root.querySelector(sel);
const out = (k) => $(`[data-r="${k}"]`);
const COMMON = FIELDS.filter((f) => f.group === 'chung');
const L100 = FIELDS.find((f) => f.id === 'l100');
const PRICE = FIELDS.find((f) => f.id === 'price');
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

// Mỗi xe: { slug, l100: chữ trong ô, own: null | { oilCost, oilKm } (nhớt sửa riêng, chữ trong ô) }
let cars = [];
const carInfo = (c) => DATA.cars[c.slug];
const carName = (c, i) => carInfo(c)?.name || (cars.filter((x) => x.slug === CUSTOM).length > 1 ? `Xe khác ${i + 1}` : 'Xe khác');
const newCar = (slug) => ({ slug, l100: DATA.cars[slug] ? toInput(DATA.cars[slug].l100) : '', own: null });

// ---------- Trạng thái ⇄ URL / bộ nhớ máy ----------
function toParams() {
  const p = new URLSearchParams();
  for (const f of COMMON) {
    const v = form.elements[f.id].value.trim();
    // Giá xăng cập nhật tự động mỗi ngày: chỉ nhớ khi người dùng tự sửa, để lần sau thấy giá mới
    if (f === PRICE && checkField(f, v).value === DATA.defaults.price) continue;
    if (v !== '') p.set(paramOf(f), v);
  }
  cars.forEach((c, i) => {
    const s = suffix(i);
    p.set(`xe${s}`, c.slug);
    const info = carInfo(c);
    if (!info || checkField(L100, c.l100).value !== info.l100) p.set(paramOf(L100, i), c.l100.trim());
    if (c.own) { p.set(`ntr${s}`, c.own.oilCost.trim()); p.set(`nkr${s}`, c.own.oilKm.trim()); }
  });
  return p;
}

function fromParams(p) {
  for (const f of COMMON) if (p.has(paramOf(f))) form.elements[f.id].value = p.get(paramOf(f));
  cars = [];
  for (let i = 0; i < MAX_CARS; i++) {
    const s = suffix(i);
    const slug = p.get(`xe${s}`);
    if (!slug || (slug !== CUSTOM && !DATA.cars[slug])) continue;
    const c = newCar(slug);
    if (p.has(paramOf(L100, i))) c.l100 = p.get(paramOf(L100, i));
    if (p.has(`ntr${s}`) || p.has(`nkr${s}`)) c.own = { oilCost: p.get(`ntr${s}`) || '', oilKm: p.get(`nkr${s}`) || '' };
    // Link cũ "So 2 xe": nhớt riêng của xe 2 nằm ở nt2, nk2
    else if (i === 1 && (p.has('nt2') || p.has('nk2')) && (p.get('nt2') !== p.get('nt') || p.get('nk2') !== p.get('nk'))) {
      c.own = { oilCost: p.get('nt2') || '', oilKm: p.get('nk2') || '' };
    }
    cars.push(c);
  }
  if (!cars.length) cars = [newCar(DATA.defaultCar)];
}

function save() {
  const qs = toParams().toString();
  history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  try { localStorage.setItem(STORE, qs); } catch (e) { /* chế độ riêng tư: bỏ qua */ }
}

// ---------- Ô nhập chung ----------
function setError(id, msg) {
  const wrap = $(`[data-field="${id}"]`);
  const input = form.elements[id];
  wrap?.classList.toggle('field--error', !!msg);
  const err = $(`#${id}-err`);
  if (err) err.textContent = msg || '';
  if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
}

function readCommon() {
  const values = {};
  let ok = true;
  for (const f of COMMON) {
    const { value, error } = checkField(f, form.elements[f.id].value);
    values[f.id] = value;
    setError(f.id, error);
    if (error) ok = false;
  }
  for (const [k, msg] of Object.entries(crossCheck(values))) {
    if (!$(`#${k}-err`).textContent) setError(k, msg);
    ok = false;
  }
  return { values, ok };
}

// ---------- Thẻ xe ----------
function renderCards() {
  const wrap = $('#cp-cars');
  const add = $('#cp-add-wrap');
  wrap.querySelectorAll('.cp-car').forEach((n) => n.remove());
  cars.forEach((c, i) => {
    const id = `l100${suffix(i)}`;
    const name = carName(c, i);
    const input = el('input', { className: 'field__input', id, name: id, inputMode: 'decimal', autocomplete: 'off', value: c.l100 });
    input.setAttribute('aria-describedby', `${id}-hint ${id}-err`);
    input.dataset.car = i;
    const x = el('button', { className: 'cp-car__x', type: 'button', textContent: '×', disabled: cars.length === 1 });
    x.setAttribute('aria-label', `Bỏ ${name}`);
    x.addEventListener('click', () => removeCar(i));
    const field = el('div', { className: 'field cp-car__field' },
      el('label', { className: 'field__label', htmlFor: id, textContent: 'Mức ăn xăng' }),
      el('div', { className: 'field__control' }, input, el('span', { className: 'field__unit', textContent: 'L/100 km' })),
      el('p', { className: 'field__hint', id: `${id}-hint` }),
      el('p', { className: 'field__error', id: `${id}-err`, role: 'alert' }));
    field.dataset.field = id;
    const card = el('div', { className: 'cp-car' }, el('div', { className: 'cp-car__head' }, el('b', { className: 'cp-car__name', textContent: name }), x), field);
    card.dataset.slug = c.slug;
    wrap.insertBefore(card, add);
  });
  add.hidden = cars.length >= MAX_CARS;
  out('full').hidden = cars.length < MAX_CARS;
  out('count').textContent = `tối đa ${MAX_CARS} xe · đã chọn ${cars.length}`;
}

function l100Hint(c, i) {
  const info = carInfo(c);
  const hint = $(`#l100${suffix(i)}-hint`);
  if (!info) hint.textContent = 'Nhập mức ăn xăng của xe bạn.';
  else if (checkField(L100, c.l100).value === info.l100) hint.textContent = `Hãng công bố${info.method === 'udc' ? ' (cách đo mới UDC)' : ''} ≈ ${formatSo(100 / info.l100, 1)} km/lít`;
  else hint.textContent = `Số bạn tự nhập (hãng: ${toInput(info.l100)}).`;
}

function addCar(slug) {
  if (cars.length >= MAX_CARS) return;
  cars.push(newCar(slug));
  renderCards();
  buildTable();
  update();
  closePicker(false);
  const input = form.elements[`l100${suffix(cars.length - 1)}`];
  if (slug === CUSTOM || cars.length >= MAX_CARS) input.focus();
  else addBtn.focus();
}

function removeCar(i) {
  cars.splice(i, 1);
  renderCards();
  buildTable();
  update();
  (form.elements[`l100${suffix(Math.min(i, cars.length - 1))}`] || addBtn).focus();
}

// ---------- Hộp chọn xe ----------
const picker = $('#cp-pick');
const addBtn = $('#cp-add');
const query = $('#cp-q');
let brand = '';
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');

function renderList() {
  const q = fold(query.value);
  const chosen = new Set(cars.map((c) => c.slug));
  const items = Object.entries(DATA.cars)
    .filter(([slug, c]) => !chosen.has(slug) && (!brand || c.brand === brand) && (!q || fold(c.name).includes(q)))
    .sort(([, a], [, b]) => a.stopped - b.stopped || a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name, 'vi'));
  const li = (slug, name, meta) => {
    const b = el('button', { className: 'cp-pick__item', type: 'button' }, document.createTextNode(name), el('span', { textContent: meta }));
    b.addEventListener('click', () => addCar(slug));
    return el('li', {}, b);
  };
  const list = $('#cp-list');
  list.replaceChildren(...items.map(([slug, c]) => li(slug, c.name,
    `${toInput(c.l100)} L/100 km${c.price ? ` · từ ${formatSo(c.price / 1e6, 2)} tr` : ''}${c.stopped ? ' · ngừng bán' : ''}`)));
  if (!items.length) list.append(el('li', { className: 'cp-pick__empty', textContent: 'Không thấy xe khớp. Chọn "Xe khác" để tự nhập.' }));
  list.append(li(CUSTOM, 'Xe khác', 'tự nhập mức ăn xăng'));
}

function openPicker() {
  picker.hidden = false;
  addBtn.setAttribute('aria-expanded', 'true');
  query.value = '';
  renderList();
  query.focus();
}
function closePicker(focusBack = true) {
  if (picker.hidden) return;
  picker.hidden = true;
  addBtn.setAttribute('aria-expanded', 'false');
  if (focusBack && !$('#cp-add-wrap').hidden) addBtn.focus();
}
addBtn.addEventListener('click', () => (picker.hidden ? openPicker() : closePicker()));
query.addEventListener('input', renderList);
query.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); $('#cp-list .cp-pick__item')?.click(); }
  if (e.key === 'ArrowDown') { e.preventDefault(); $('#cp-list .cp-pick__item')?.focus(); }
});
picker.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); closePicker(); return; }
  if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !e.target.matches('.cp-pick__item')) return;
  e.preventDefault();
  const all = [...picker.querySelectorAll('.cp-pick__item')];
  const next = all[all.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1)];
  (next || query).focus();
});
for (const chip of picker.querySelectorAll('[data-brand]')) {
  chip.addEventListener('click', () => {
    brand = chip.dataset.brand;
    for (const c of picker.querySelectorAll('[data-brand]')) c.setAttribute('aria-pressed', String(c === chip));
    renderList();
    query.focus();
  });
}
document.addEventListener('click', (e) => { if (!picker.hidden && !$('#cp-add-wrap').contains(e.target)) closePicker(false); });

// ---------- Bảng so ----------
const table = $('#cp-table');

// Dựng khung bảng (chỉ khi đổi số xe hoặc bật/tắt nhớt riêng); khi gõ chỉ đổi chữ trong ô để không mất con trỏ.
function buildTable() {
  const t = costTable(cars.map(() => null), cars.map(carName));
  table.tHead.rows[0].replaceChildren(el('th', { scope: 'col', textContent: 'Khoản' }),
    ...t.head.map(() => el('th', { scope: 'col', className: 'is-num cp-col' }, el('span', { className: 'cp-name' }), el('span', { className: 'cp-tag' }))));
  // Hàng "Đắt hơn xe rẻ nhất" chỉ có khi ≥ 2 xe; dựng sẵn để ẩn/hiện
  const keys = costTable([null, null], ['', '']).rows;
  table.tBodies[0].replaceChildren(...keys.map((r) => {
    const tr = el('tr', { className: `cp-row--${r.key}${r.total ? ' cp-total' : ''}${r.muted ? ' cp-muted' : ''}` }, el('th', { scope: 'row', textContent: r.label }));
    tr.dataset.row = r.key;
    cars.forEach((c, i) => {
      const td = el('td', { className: 'is-num' }, el('span', { className: 'cp-v' }));
      if (r.total) td.append(el('span', { className: 'cp-bar' }, el('span')));
      if (r.key === 'nhot') td.append(...oilCell(c, i));
      tr.append(td);
    });
    return tr;
  }));
}

function oilCell(c, i) {
  const s = suffix(i);
  if (!c.own) {
    const b = el('button', { className: 'cp-link', type: 'button', textContent: 'Sửa riêng' });
    b.setAttribute('aria-label', `Sửa riêng tiền thay nhớt cho ${carName(c, i)}`);
    b.addEventListener('click', () => {
      c.own = { oilCost: form.elements.oilCost.value, oilKm: form.elements.oilKm.value };
      buildTable();
      update();
      form.elements[`nkr${s}`].focus();
    });
    return [b];
  }
  const inp = (f) => {
    const id = `${f.param}${s}`;
    const input = el('input', { id, name: id, inputMode: 'numeric', autocomplete: 'off', value: c.own[f.id] });
    input.dataset.car = i; input.dataset.own = f.id;
    return el('label', { className: 'cp-oil__in', htmlFor: id }, el('span', { className: 'visually-hidden', textContent: `${f.label} (${carName(c, i)})` }), input, document.createTextNode(f.id === 'oilKm' ? 'km' : 'đ/lần'));
  };
  const back = el('button', { className: 'cp-link', type: 'button', textContent: 'Dùng chung' });
  back.addEventListener('click', () => { c.own = null; buildTable(); update(); });
  return [el('span', { className: 'cp-own', textContent: 'riêng' }),
    el('div', { className: 'cp-oil' }, inp(OWN_OIL[1]), inp(OWN_OIL[0]), el('p', { className: 'cp-oil__err', id: `oil${s}-err`, role: 'alert' }), back)];
}

function fillTable(t) {
  t.head.forEach((h, i) => {
    const th = table.tHead.rows[0].cells[i + 1];
    th.classList.toggle('is-best', h.best);
    th.querySelector('.cp-name').textContent = h.name;
    th.querySelector('.cp-tag').textContent = h.tag;
  });
  const rows = new Map([...table.tBodies[0].rows].map((tr) => [tr.dataset.row, tr]));
  for (const tr of rows.values()) tr.hidden = !t.rows.some((r) => r.key === tr.dataset.row);
  for (const r of t.rows) {
    const tr = rows.get(r.key);
    r.cells.forEach((cell, i) => {
      const td = tr.cells[i + 1];
      td.classList.toggle('is-best', cell.best);
      td.querySelector('.cp-v').textContent = cell.text;
      if (cell.share) td.querySelector('.cp-bar > span').style.width = cell.share;
    });
  }
}

// Nhớt riêng của 1 xe: { ok, cost, km }
function readOwn(c, i) {
  if (!c.own) return { ok: true };
  const s = suffix(i);
  const v = {}, errs = [];
  for (const f of OWN_OIL) {
    const input = form.elements[`${f.param}${s}`];
    const { value, error } = checkField(f, input.value);
    v[f.id] = value;
    if (error) errs.push(`${f.id === 'oilKm' ? 'Số km' : 'Tiền'}: ${error}`);
    if (error) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
  errs.push(...Object.values(crossCheck(v)));
  $(`#oil${s}-err`).textContent = errs.join(' ');
  return { ok: !errs.length, cost: v.oilCost, km: v.oilKm };
}

// ---------- Nút giá xăng mới nhất ----------
const priceBtn = document.getElementById('price-act');
function syncPriceBtn() {
  if (!priceBtn) return;
  const latest = checkField(PRICE, form.elements.price.value).value === DATA.defaults.price;
  priceBtn.disabled = latest;
  priceBtn.textContent = latest ? 'Đang dùng giá mới nhất' : 'Dùng giá mới nhất';
}
priceBtn?.addEventListener('click', () => {
  form.elements.price.value = toInput(DATA.defaults.price);
  update();
  form.elements.price.focus();
});

// ---------- Tính + hiển thị ----------
function update() {
  syncPriceBtn();
  const common = readCommon();
  let allOk = common.ok;
  const results = cars.map((c, i) => {
    const { value: l100, error } = checkField(L100, c.l100);
    setError(`l100${suffix(i)}`, error);
    l100Hint(c, i);
    const own = readOwn(c, i);
    if (error || !own.ok) allOk = false;
    if (!common.ok || error || !own.ok) return null;
    const v = common.values;
    return monthly({
      kmPerDay: v.km, daysPerMonth: v.days, weekendKm: v.weekend, fuelPrice: v.price,
      parkingMonthly: v.parking, washMonthly: v.wash,
      l100, oilCost: c.own ? own.cost : v.oilCost, oilEveryKm: c.own ? own.km : v.oilKm,
      serviceYearly: v.service, insuranceYearly: v.insurance, tank: carInfo(c)?.tank,
    });
  });
  out('error').hidden = allOk;
  const first = results.find(Boolean);
  out('km').textContent = first ? `${formatSo(first.km)} km/tháng` : '';
  fillTable(costTable(results, cars.map(carName)));

  // Xe đo ăn xăng khác cách (UDC của Honda và cách cũ) thì phần tiền xăng chỉ để tham khảo
  const hang = cars.filter((c) => carInfo(c) && checkField(L100, c.l100).value === carInfo(c).l100);
  const methods = new Set(hang.map((c) => carInfo(c).method));
  out('warn').hidden = methods.size < 2;
  if (methods.size > 1) {
    const udc = hang.filter((c) => carInfo(c).method === 'udc').map((c) => carInfo(c).name).join(', ');
    out('warn-text').textContent = `${udc} đo mức ăn xăng theo cách mới (UDC) của Honda, thường ra số cao hơn cách cũ. Chênh lệch tiền xăng giữa các xe chỉ để tham khảo.`;
  }
  const known = cars.filter((c) => carInfo(c));
  $('#ss-link').href = known.length >= 2 ? `/so-sanh-xe?a=${known[0].slug}&b=${known[1].slug}` : '/so-sanh-xe';
  save();
}

// ---------- Gắn sự kiện ----------
form.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.matches('input') || t === query) return;
  if (t.dataset.own) cars[t.dataset.car].own[t.dataset.own] = t.value;
  else if (t.dataset.car) cars[t.dataset.car].l100 = t.value;
  update();
});
form.addEventListener('focusout', (e) => {
  // Rời ô tiền thì viết lại có dấu chấm hàng nghìn: 150000 → 150.000
  const t = e.target;
  const f = t.dataset?.own ? OWN_OIL.find((x) => x.id === t.dataset.own) : COMMON.find((x) => x.id === t.id);
  if (!f || f.decimal) return;
  const { value, error } = checkField(f, t.value);
  if (!error && value !== null) {
    t.value = toInput(value);
    if (t.dataset.own) cars[t.dataset.car].own[t.dataset.own] = t.value;
  }
});
form.addEventListener('submit', (e) => e.preventDefault());

$('#chia-se').addEventListener('click', async () => {
  const msg = $('#chia-se-tb');
  try { await navigator.clipboard.writeText(location.href); msg.textContent = 'Đã chép link. Ai mở link sẽ thấy đúng các xe và số bạn đã nhập.'; }
  catch (e) { msg.textContent = `Chép link này: ${location.href}`; }
});

$('#dat-lai').addEventListener('click', () => {
  try { localStorage.removeItem(STORE); localStorage.removeItem(OLD_STORE); } catch (e) { /* bỏ qua */ }
  for (const f of COMMON) form.elements[f.id].value = toInput(DATA.defaults[f.id] ?? NaN);
  cars = [newCar(DATA.defaultCar)];
  $('#chia-se-tb').textContent = '';
  renderCards();
  buildTable();
  update();
});

// ---------- Khởi động: URL trước, rồi số đã nhớ trong máy ----------
let start = new URLSearchParams(location.search);
if (![...start.keys()].length) {
  try {
    const old = localStorage.getItem(OLD_STORE);
    if (old !== null) {
      // Số nhớ từ bản đầu: bỏ giá xăng (lúc đó là giá mặc định cũ), giữ các ô khác
      const p = new URLSearchParams(old);
      p.delete(paramOf(PRICE));
      localStorage.setItem(STORE, p.toString());
      localStorage.removeItem(OLD_STORE);
    }
    start = new URLSearchParams(localStorage.getItem(STORE) || '');
  } catch (e) { /* bỏ qua */ }
}
fromParams(start);
renderCards();
buildTable();
update();
