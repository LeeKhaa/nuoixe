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
