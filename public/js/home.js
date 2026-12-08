// Khung Tính nhanh tiền xăng: tính lại bằng chính model của trang Chi phí nuôi xe khi đổi xe hoặc quãng đường.
import { fuelMonthly } from './models/chiphi.model.js';
import { parseSo, formatSo, formatVND } from './models/so.js';

const qk = document.querySelector('[data-qk]');
if (qk) {
  const sel = qk.querySelector('#qk-xe'), km = qk.querySelector('#qk-km');
  const link = document.querySelector('[data-qk-link]');
  const price = Number(qk.dataset.price), days = Number(qk.dataset.days);
  const put = (k, v) => { qk.querySelector(`[data-qk-r="${k}"]`).textContent = v; };
  const run = () => {
    const l100 = Number(sel.selectedOptions[0].dataset.l100);
    const kmDay = parseSo(km.value).value;
    const ok = Number.isFinite(kmDay) && kmDay > 0 && kmDay <= 500;
    km.closest('.field').classList.toggle('field--error', !ok && km.value.trim() !== '');
    const r = fuelMonthly({ kmPerDay: ok ? kmDay : 0, daysPerMonth: days, l100, fuelPrice: price });
    put('monthly', formatSo(Math.round(r.cost)));
    put('yearly', formatVND(r.cost * 12));
    put('litres', `${formatSo(r.litres, 1)} lít`);
    put('perKm', formatVND((l100 / 100) * price));
    if (link) link.href = `/chi-phi-nuoi-xe?xe=${encodeURIComponent(sel.value)}${ok ? `&km=${String(kmDay).replace('.', ',')}` : ''}`;
  };
  sel.addEventListener('change', run);
  km.addEventListener('input', run);
  qk.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); run(); });
  run();
}

// Trang chủ là trang tĩnh: cập nhật theo ngày xem (giờ Việt Nam) trạng thái các mốc quy định.
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

document.querySelectorAll('.hm-tl li[data-date]').forEach((li) => {
  if (li.dataset.date > today) return;
  const b = li.querySelector('[data-status]');
  b.textContent = 'Đã áp dụng';
  b.classList.replace('badge--warning', 'badge--success');
});

// Khung có hơn 4 dòng: chỉ hiện vừa 4 dòng, phần còn lại cuộn trong khung.
// Hai khung đứng cạnh nhau thì cao bằng nhau (theo khung cao hơn); khung thấp hơn giãn ra, chân khung nằm dưới cùng.
const ROWS = 4;
function fitRows() {
  const panels = [...document.querySelectorAll('.hm-duo .hm-panel')];
  panels.forEach((p) => { p.style.height = ''; });
  document.querySelectorAll('.hm-scroll').forEach((box) => {
    const rows = box.querySelectorAll('tbody tr, li');
    if (rows.length <= ROWS) { box.style.maxHeight = 'none'; return; }
    box.style.maxHeight = `${rows[ROWS].getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop}px`;
  });
  const sideBySide = panels.length > 1 && panels[0].getBoundingClientRect().top === panels[1].getBoundingClientRect().top;
  if (!sideBySide) return;
  const h = Math.max(...panels.map((p) => p.getBoundingClientRect().height));
  panels.forEach((p) => {
    p.style.height = `${h}px`;
    // Khung thấp hơn đã giãn bằng khung kia: dùng hết chỗ trống, chỉ cuộn khi vẫn không đủ chỗ
    const box = p.querySelector('.hm-scroll');
    if (box) box.style.maxHeight = 'none';
  });
}
fitRows();
document.fonts?.ready.then(fitRows);
addEventListener('resize', fitRows);
