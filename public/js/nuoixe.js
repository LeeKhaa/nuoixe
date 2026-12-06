/* @ds-bundle: {"format":4,"namespace":"NuoiXe","components":[]} */
/* Nuôi Xe — tiện ích dùng chung cho trang tĩnh (không cần React).
   window.NuoiXe.formatVND(3663808)      → "3.663.808 đ"
   window.NuoiXe.formatMillion(57090000) → "57,09 tr"
   window.NuoiXe.formatNumber(2.23, 2)   → "2,23"
   window.NuoiXe.parseNumber("1.200.000")→ 1200000
   window.NuoiXe.setTheme("dark" | "light" | "auto") */
(function () {
  var nf = function (digits) {
    return new Intl.NumberFormat('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  };
  function formatNumber(n, digits) {
    if (typeof n !== 'number' || !isFinite(n)) return '–';
    return nf(digits || 0).format(n);
  }
  function formatVND(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '–';
    return nf(0).format(Math.round(n)) + ' đ';
  }
  function formatMillion(n, digits) {
    if (typeof n !== 'number' || !isFinite(n)) return '–';
    return nf(digits == null ? 2 : digits).format(n / 1e6) + ' tr';
  }
  function parseNumber(s) {
    if (typeof s === 'number') return s;
    var t = String(s || '').replace(/\s|đ|tr/g, '').replace(/\./g, '').replace(',', '.');
    var v = parseFloat(t);
    return isFinite(v) ? v : NaN;
  }
  function setTheme(mode) {
    var root = document.documentElement;
    var dark = mode === 'dark' || (mode === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    try { localStorage.setItem('nx-theme', mode); } catch (e) {}
  }
  window.NuoiXe = { formatNumber: formatNumber, formatVND: formatVND, formatMillion: formatMillion, parseNumber: parseNumber, setTheme: setTheme };
})();

/* Bảng cuộn ngang (màn hình hẹp): cho dùng bàn phím cuộn được và đọc được tên vùng. */
(function () {
  function mark() {
    document.querySelectorAll('.table-wrap').forEach(function (w) {
      var scroll = w.scrollWidth > w.clientWidth + 1;
      if (scroll) {
        w.setAttribute('tabindex', '0');
        w.setAttribute('role', 'region');
        if (!w.hasAttribute('aria-label')) {
          var t = w.querySelector('caption') || w.closest('section, details, .card')?.querySelector('h2, h3, summary');
          w.setAttribute('aria-label', (t ? t.textContent.trim() + ': ' : '') + 'bảng, cuộn ngang để xem thêm');
        }
      } else if (w.getAttribute('tabindex') === '0') {
        w.removeAttribute('tabindex'); w.removeAttribute('role');
      }
    });
  }
  var timer;
  function later() { clearTimeout(timer); timer = setTimeout(mark, 150); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mark); else mark();
  window.addEventListener('resize', later);
  // Công cụ tính vẽ lại bảng / ẩn hiện kết quả → kiểm tra lại
  if (window.MutationObserver) new MutationObserver(later).observe(document.body || document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] });
})();
