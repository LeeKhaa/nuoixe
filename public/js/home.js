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
  b.textContent = 'đã áp dụng';
  b.classList.add('is-done');
});
