// Công cụ Chi phí nuôi xe trên trình duyệt.
// Công thức lấy từ chính model của site (build chép sang /js/models/), không viết lại ở đây.
import { monthly, compare } from './models/chiphi.model.js';
import { formatVND, formatSo, toInput } from './models/so.js';
import { FIELDS, paramOf, checkField, crossCheck } from './models/chiphi.fields.js';

const DATA = JSON.parse(document.getElementById('chiphi-data').textContent);
const STORE = 'nx-chiphi2';
const OLD_STORE = 'nx-chiphi'; // bản cũ luôn lưu giá xăng, kể cả khi người dùng không sửa
const form = document.getElementById('chiphi');
const $ = (sel, root = document) => root.querySelector(sel);
const out = (k) => $(`[data-r="${k}"]`);
const input = (id) => form.elements[id];
const idOf = (f, car) => f.id + (car === 'b' && f.group === 'xe' ? '2' : '');
const carFields = FIELDS.filter((f) => f.group === 'xe');
let two = false;

// ---------- Trạng thái ⇄ URL / bộ nhớ máy ----------
function toParams() {
  const p = new URLSearchParams();
  p.set('xe', input('xe').value);
  for (const f of FIELDS) {
    for (const car of f.group === 'xe' && two ? ['a', 'b'] : ['a']) {
      const v = input(idOf(f, car)).value.trim();
      // Giá xăng cập nhật tự động mỗi ngày: chỉ nhớ khi người dùng tự sửa, để lần sau thấy giá mới
      if (f.id === 'price' && checkField(f, v).value === DATA.defaults.price) continue;
      if (v !== '') p.set(paramOf(f, car), v);
    }
  }
  if (two) p.set('xe2', input('xe2').value);
  return p;
}

function fromParams(p) {
  if (p.has('xe') && hasOption('xe', p.get('xe'))) input('xe').value = p.get('xe');
  if (p.has('xe2') && hasOption('xe2', p.get('xe2'))) { input('xe2').value = p.get('xe2'); setMode(true, false); }
  for (const f of FIELDS) {
    for (const car of ['a', 'b']) {
      if (car === 'b' && f.group !== 'xe') continue;
      const key = paramOf(f, car);
      if (p.has(key)) input(idOf(f, car)).value = p.get(key);
      else if (f.id === 'l100') fillL100(car);
    }
  }
}

const hasOption = (sel, v) => [...input(sel).options].some((o) => o.value === v);

function save(p) {
  const qs = p.toString();
  history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  try { localStorage.setItem(STORE, qs); } catch (e) { /* chế độ riêng tư: bỏ qua */ }
}

// ---------- Ô nhập ----------
function fillL100(car) {
  const sel = input(car === 'b' ? 'xe2' : 'xe').value;
  const c = DATA.cars[sel];
  const el = input(car === 'b' ? 'l1002' : 'l100');
  if (c) el.value = toInput(c.l100);
  else if (sel === 'tu-nhap') el.value = '';
  updateL100Hint(car);
}

function updateL100Hint(car) {
  const sel = input(car === 'b' ? 'xe2' : 'xe').value;
  const c = DATA.cars[sel];
  const el = input(car === 'b' ? 'l1002' : 'l100');
  const hint = $(`#${el.id}-hint`);
  if (!c) hint.textContent = 'Nhập mức ăn xăng của xe bạn.';
  else if (el.value.trim() === toInput(c.l100)) hint.textContent = `Số hãng công bố${c.method === 'udc' ? ' (cách đo mới UDC)' : ''} ≈ ${formatSo(100 / c.l100, 1)} km/lít.`;
  else hint.textContent = 'Số bạn tự nhập.';
}

function setError(id, msg) {
  const wrap = $(`[data-field="${id}"]`);
  const el = input(id);
  wrap.classList.toggle('field--error', !!msg);
  $(`#${id}-err`).textContent = msg || '';
  if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
}

// Đọc + kiểm mọi ô của 1 xe. Trả { values, ok }.
function read(car) {
  const values = {};
  let ok = true;
  const fields = FIELDS.filter((f) => car === 'a' || f.group === 'xe');
  for (const f of fields) {
    const id = idOf(f, car);
    const { value, error } = checkField(f, input(id).value);
    values[f.id] = value;
    setError(id, error);
    if (error) ok = false;
  }
  const cross = crossCheck(values);
  for (const [k, msg] of Object.entries(cross)) {
    const f = FIELDS.find((x) => x.id === k);
    if (!$(`#${idOf(f, car)}-err`).textContent) setError(idOf(f, car), msg);
    ok = false;
  }
  return { values, ok };
}

// ---------- Tính + hiển thị ----------
function calc(common, own, carKey) {
  const c = DATA.cars[input(carKey).value];
  return monthly({
    kmPerDay: common.km, daysPerMonth: common.days, weekendKm: common.weekend, fuelPrice: common.price,
    parkingMonthly: common.parking, washMonthly: common.wash,
    l100: own.l100, oilCost: own.oilCost, oilEveryKm: own.oilKm, serviceYearly: own.service, insuranceYearly: own.insurance,
    tank: c ? c.tank : null,
  });
}

const carName = (key) => DATA.cars[input(key).value]?.name || 'xe của bạn';

function renderRows(r) {
  const ul = out('rows');
  ul.replaceChildren(...r.items.map((i) => {
    const li = document.createElement('li');
    li.className = 'result__row';
    const name = Object.assign(document.createElement('span'), { className: 'result__row-name', textContent: i.label });
    const val = Object.assign(document.createElement('span'), { className: 'result__row-value', textContent: formatVND(i.cost) });
    const bar = Object.assign(document.createElement('span'), { className: 'result__bar' });
    const fill = document.createElement('span');
    fill.style.setProperty('--share', `${(i.share * 100).toFixed(1)}%`);
    bar.append(fill);
    li.append(name, val, bar);
    return li;
  }));
}

// Nút "Dùng giá mới nhất" cạnh ô giá xăng
const priceBtn = document.getElementById('price-act');
const priceField = FIELDS.find((f) => f.id === 'price');
function syncPriceBtn() {
  if (!priceBtn) return;
  const latest = checkField(priceField, input('price').value).value === DATA.defaults.price;
  priceBtn.disabled = latest;
  priceBtn.textContent = latest ? 'Đang dùng giá mới nhất' : 'Dùng giá mới nhất';
}
priceBtn?.addEventListener('click', () => {
  input('price').value = toInput(DATA.defaults.price);
  update();
  input('price').focus();
});

function update() {
  syncPriceBtn();
  const a = read('a');
  const b = two ? read('b') : { ok: true, values: {} };
  updateL100Hint('a');
  if (two) updateL100Hint('b');
  const ok = a.ok && b.ok;
  out('error').hidden = ok;
  for (const k of ['rows', 'fuel']) out(k).hidden = !ok;
  if (!ok) {
    out('total').textContent = '–';
    out('sub').textContent = 'Chưa đủ số để tính.';
    out('compare').hidden = true;
    return;
  }
  const ra = calc(a.values, a.values, 'xe');
  out('title').textContent = `Nuôi ${carName('xe')} mỗi tháng`;
  out('total').textContent = formatSo(ra.total);
  out('sub').textContent = `≈ ${formatVND(ra.yearly)} mỗi năm · ${formatVND(ra.perKm)} mỗi km · ${formatSo(ra.km)} km/tháng`;
  out('fuel').textContent = `${formatSo(ra.litres, 1)} lít xăng mỗi tháng` + (ra.refuels ? ` · đổ đầy bình khoảng ${formatSo(ra.refuels, 1)} lần` : '');
  renderRows(ra);

  out('compare').hidden = !two;
  out('warn').hidden = true;
  if (two) {
    const rb = calc(a.values, b.values, 'xe2');
    const d = compare(ra, rb);
    out('title2').textContent = `${carName('xe2')}:`;
    out('total2').textContent = `${formatVND(rb.total)}/tháng`;
    const word = d.month > 0 ? 'đắt hơn' : 'rẻ hơn';
    out('diff').textContent = Math.round(d.month) === 0 ? 'Bằng nhau.'
      : `${d.month > 0 ? '+' : '−'}${formatVND(Math.abs(d.month))}/tháng (${word}) · ${formatVND(Math.abs(d.year))}/năm · ${formatVND(Math.abs(d.threeYears))}/3 năm`;
    const ca = DATA.cars[input('xe').value], cb = DATA.cars[input('xe2').value];
    if (ca && cb && ca.method !== cb.method) {
      out('warn-text').textContent = `${ca.name} và ${cb.name} đo mức ăn xăng theo cách khác nhau (một xe theo cách đo mới UDC của Honda), nên chênh lệch tiền xăng chỉ để tham khảo.`;
      out('warn').hidden = false;
    }
  }
  save(toParams());
}

// ---------- Chế độ 1 xe / 2 xe ----------
function setMode(isTwo, run = true) {
  // Lần đầu bật 2 xe: xe B lấy sẵn nhớt, bảo dưỡng, bảo hiểm của xe A (ô B còn trống) để so cho công bằng
  if (isTwo && !two) {
    for (const f of carFields) {
      if (f.id === 'l100') continue;
      const elB = input(idOf(f, 'b'));
      if (elB.value.trim() === '') elB.value = input(f.id).value;
    }
  }
  two = isTwo;
  for (const btn of form.querySelectorAll('[data-mode]')) btn.setAttribute('aria-checked', String((btn.dataset.mode === '2') === two));
  $('#xe-b').hidden = !two;
  $('#khac-b').hidden = !two;
  $('[data-label-a]').textContent = two ? 'Xe thứ nhất' : 'Mẫu xe';
  if (run) update();
}

// ---------- Gắn sự kiện ----------
form.addEventListener('input', (e) => { if (e.target.matches('input')) update(); });
form.addEventListener('change', (e) => {
  if (e.target.name === 'xe') { fillL100('a'); update(); }
  if (e.target.name === 'xe2') { fillL100('b'); update(); }
});
form.addEventListener('focusout', (e) => {
  // Rời ô tiền thì viết lại có dấu chấm hàng nghìn: 150000 → 150.000
  const f = FIELDS.find((x) => idOf(x, 'a') === e.target.id || idOf(x, 'b') === e.target.id);
  if (!f || f.decimal) return;
  const { value, error } = checkField(f, e.target.value);
  if (!error && value !== null) e.target.value = toInput(value);
});
form.addEventListener('submit', (e) => e.preventDefault());
const modeButtons = [...form.querySelectorAll('[data-mode]')];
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
  try { localStorage.removeItem(STORE); localStorage.removeItem(OLD_STORE); } catch (e) { /* bỏ qua */ }
  input('xe').value = DATA.defaultCar;
  input('xe2').value = DATA.defaultCarB;
  for (const f of FIELDS) {
    for (const car of ['a', 'b']) {
      if (car === 'b' && f.group !== 'xe') continue;
      input(idOf(f, car)).value = f.id === 'l100' ? '' : toInput(DATA.defaults[f.id] ?? NaN);
    }
  }
  fillL100('a'); fillL100('b');
  $('#chia-se-tb').textContent = '';
  setMode(false);
});

// ---------- Khởi động: URL trước, rồi số đã nhớ trong máy ----------
let start = new URLSearchParams(location.search);
if (![...start.keys()].length) {
  try {
    const old = localStorage.getItem(OLD_STORE);
    if (old !== null) {
      // Số nhớ từ bản cũ: bỏ giá xăng (lúc đó là giá mặc định cũ), giữ các ô khác
      const p = new URLSearchParams(old);
      p.delete(paramOf(FIELDS.find((f) => f.id === 'price'), 'a'));
      localStorage.setItem(STORE, p.toString());
      localStorage.removeItem(OLD_STORE);
    }
    start = new URLSearchParams(localStorage.getItem(STORE) || '');
  } catch (e) { /* bỏ qua */ }
}
fromParams(start);
update();
