// Giá lăn bánh trên trình duyệt: cùng model với lúc build (build chép sang /js/models/).
import { rollOn, plateTier } from './models/lanbanh.model.js';
import { formatVND, formatSo } from './models/so.js';

const DATA = JSON.parse(document.getElementById('lb-data').textContent);
const form = document.getElementById('lan-banh');
const $ = (k) => document.querySelector(`[data-r="${k}"]`);
const selXe = form.elements.xe, selBan = form.elements.ban;
const chips = [...form.querySelectorAll('[data-group="kv"] .chip')];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const params = new URLSearchParams(location.search);
let area = chips.find((c) => c.getAttribute('aria-pressed') === 'true')?.dataset.v || 'kv1';

function fillVersions(keep) {
  const car = DATA.cars[selXe.value];
  selBan.innerHTML = car.versions.map((v, i) => `<option value="${i}">${esc(v.name)} · ${formatVND(v.price)}</option>`).join('');
  if (keep !== undefined && car.versions[keep]) selBan.value = String(keep);
}

function update() {
  const slug = selXe.value, car = DATA.cars[slug], vi = Number(selBan.value) || 0, v = car.versions[vi];
  const f = DATA.fees, r = rollOn(v.price, area, f), tier = plateTier(v.price, area, f).label;
  $('name').textContent = car.name;
  $('version').textContent = v.name;
  $('link').href = `/xe/${slug}`;
  $('area').textContent = f.bienSo.areas[area].label;
  $('total').textContent = formatVND(r.total);
  const rows = [['Giá đề xuất của hãng', v.price], [`Lệ phí trước bạ (${formatSo(f.truocBa.rate * 100)}%)`, r.items[0].cost], [`Biển số${tier ? ` (${tier})` : ''}`, r.items[1].cost], ['Bảo hiểm bắt buộc 1 năm', r.items[2].cost]];
  $('rows').innerHTML = rows.map(([l, n]) => `<div><dt>${esc(l)}</dt><dd>${formatVND(n)}</dd></div>`).join('');
  $('table').innerHTML = car.versions.map((x) => `<tr><th scope="row">${esc(x.name)}</th><td class="is-num">${formatVND(rollOn(x.price, 'kv1', f).total)}</td><td class="is-num">${formatVND(rollOn(x.price, 'kv2', f).total)}</td></tr>`).join('');
  $('loan').href = `/tra-gop-xe-may?xe=${slug}.${vi}&gia=${v.price}`;
  $('cost').href = `/chi-phi-nuoi-xe?xe=${slug}`;
  for (const c of chips) c.setAttribute('aria-pressed', String(c.dataset.v === area));
  const q = new URLSearchParams({ xe: slug, ban: String(vi), kv: area });
  history.replaceState(null, '', `?${q}`);
}

// Mở từ link có sẵn lựa chọn (vd trang xe: /gia-lan-banh?xe=vision)
if (DATA.cars[params.get('xe')]) { selXe.value = params.get('xe'); fillVersions(Number(params.get('ban')) || 0); }
if (DATA.fees.bienSo.areas[params.get('kv')]) area = params.get('kv');
if (location.search) update();

selXe.addEventListener('change', () => { fillVersions(); update(); });
selBan.addEventListener('change', update);
for (const c of chips) c.addEventListener('click', () => { area = c.dataset.v; update(); });
