// Xe điện hay xe xăng trên trình duyệt: cùng model và biểu giá điện với lúc build.
import { chargeCost, monthKwh, DAYS } from './models/dien.model.js';
import { parseSo, formatVND, formatSo } from './models/so.js';

const D = JSON.parse(document.getElementById('xd-data').textContent);
const form = document.getElementById('xe-dien');
const $ = (k) => document.querySelector(`[data-r="${k}"]`);
const el = (n) => form.elements[n];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const chips = [...form.querySelectorAll('[data-group="km"] .chip')];
let km = Number(chips.find((c) => c.getAttribute('aria-pressed') === 'true')?.dataset.v || 30);
const r1k = (n) => Math.round(n / 1000) * 1000;

function num(name, min, max, msg) {
  const { value, error } = parseSo(el(name).value);
  const err = error || (value !== null && (value < min || value > max) ? msg : '');
  document.getElementById(`${name}-err`).textContent = err;
  el(name).closest('.field').classList.toggle('field--error', !!err);
  return err ? undefined : value;
}

function update() {
  for (const c of chips) c.setAttribute('aria-pressed', String(Number(c.dataset.v) === km));
  const own = el('dien').value === 'tu-nhap';
  $('whkm-field').hidden = !own;
  let e = D.eCars[el('dien').value];
  if (own) {
    const w = num('whkm', 5, 200, 'Nhập từ 5 đến 200 Wh/km.');
    if (!w) return;
    e = { name: 'Xe điện của bạn', whkm: w, price: null };
  }
  const kwhIn = num('kwh', 0, 5000, 'Nhập từ 0 đến 5.000 kWh.');
  if (kwhIn === undefined) return;
  const home = kwhIn ?? D.dien.defaultKwh;
  const g = D.gCars[el('xang').value];
  const charge = monthKwh(km, e.whkm);
  const c = chargeCost(home, charge, D.dien);
  const litres = km * DAYS * g.l100 / 100, gas = litres * D.fuelPrice, save = gas - c.withVat;
  $('km').textContent = km;
  $('cheaper').textContent = save >= 0 ? 'Xe điện rẻ hơn mỗi tháng' : 'Xe xăng rẻ hơn mỗi tháng';
  $('save').textContent = formatVND(r1k(Math.abs(save)));
  const rows = [
    [`Tiền điện ${e.name} (${formatSo(charge, 1)} kWh)`, formatVND(r1k(c.withVat))],
    [`Tiền xăng ${g.name} (${formatSo(litres, 1)} lít)`, formatVND(r1k(gas))],
    [`Sau 3 năm, ${save >= 0 ? 'xe điện' : 'xe xăng'} rẻ hơn`, formatVND(Math.round(Math.abs(save) * 36 / 1e5) * 1e5)],
  ];
  if (e.price) rows.push([`Giá xe ${e.name}`, formatVND(e.price)]);
  rows.push([`Giá xe ${g.name}`, formatVND(g.price)]);
  $('rows').innerHTML = rows.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${v}</dd></div>`).join('');
  $('tier').textContent = (c.fromTier === c.toTier
    ? `Điện sạc rơi vào bậc ${c.toTier} (${formatSo(D.dien.tiers[c.toTier - 1].price)} đ/kWh chưa VAT).`
    : `Điện sạc rơi vào bậc ${c.fromTier} và bậc ${c.toTier}: nhà vượt sang bậc giá cao hơn khi sạc xe.`) + ' Nhà dùng càng nhiều điện thì sạc xe càng đắt.';
}

form.addEventListener('input', update);
form.addEventListener('change', update);
for (const c of chips) c.addEventListener('click', () => { km = Number(c.dataset.v); update(); });
