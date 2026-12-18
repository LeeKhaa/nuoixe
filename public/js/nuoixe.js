/* @ds-bundle: {"format":4,"namespace":"NuoiXe","components":[]} */
/* Cẩm Nang Xe Việt — tiện ích dùng chung cho trang tĩnh (không cần React).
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

/* Thanh kết quả dính cuối màn hình (điện thoại): hiện số ở các phần tử [data-bar-item] khi khung #ket-qua khuất. */
(function () {
  var result = document.getElementById('ket-qua');
  var ROWS = '#ket-qua tr.cp-total, #ket-qua tr.tg-big';
  if (!result || !document.querySelector('[data-bar-item], ' + ROWS) || !window.IntersectionObserver) return;
  var mq = window.matchMedia('(max-width: 899px)');
  var bar = document.createElement('div');
  bar.className = 'result-bar';
  bar.hidden = true;
  bar.innerHTML = '<div class="result-bar__items" aria-hidden="true"></div><a class="btn btn--primary result-bar__btn" href="#ket-qua">Chi tiết</a>';
  document.body.appendChild(bar);
  var items = bar.firstChild;
  var inView = true;
  function visible(el) { return !el.closest('[hidden]'); }
  function fill() {
    var err = result.querySelector('.result__error');
    var parts = [];
    if (err && visible(err)) parts.push(['', err.textContent.trim()]);
    else document.querySelectorAll('[data-bar-item]').forEach(function (it) {
      if (!visible(it)) return;
      var l = it.querySelector('[data-bar-label]'), v = it.querySelector('[data-bar-value]');
      if (v) parts.push([l ? l.textContent.trim() : '', v.textContent.replace(/\s+/g, ' ').trim()]);
    });
    // Bảng so (Chi phí, Trả góp): lấy hàng tổng, nhãn là tên cột (xe hoặc gói)
    if (!parts.length) {
      var row = document.querySelector(ROWS);
      var head = row && row.closest('table').tHead && row.closest('table').tHead.rows[0];
      if (row && head) Array.prototype.forEach.call(row.cells, function (td, i) {
        if (!i || td.tagName !== 'TD' || td.classList.contains('tg-filler') || td.classList.contains('tg-addcol')) return;
        var v = (td.querySelector('.cp-v') || td).textContent.replace(/\s+/g, ' ').trim();
        var th = head.cells[i]; if (!th || !v) return;
        var n = th.querySelector('.cp-name'); var name = n ? n.textContent : (th.firstChild ? th.firstChild.textContent : '');
        parts.push([name.trim(), v]);
      });
      parts = parts.slice(0, 3);
    }
    // 2 gói: bỏ chữ "đ" ở số cho vừa màn hình hẹp, ghi đơn vị ở nhãn
    if (parts.length > 1) parts = parts.map(function (p) { return /\sđ$/.test(p[1]) ? [p[0] + ' · đ/tháng', p[1].replace(/\sđ$/, '')] : p; });
    items.replaceChildren.apply(items, parts.map(function (p) {
      var s = document.createElement('span');
      s.className = 'result-bar__item';
      if (p[0]) { var l = document.createElement('span'); l.className = 'result-bar__label'; l.textContent = p[0]; s.appendChild(l); }
      var b = document.createElement('b'); b.className = 'result-bar__value'; b.textContent = p[1]; s.appendChild(b);
      return s;
    }));
  }
  function show() {
    var on = mq.matches && !inView;
    bar.hidden = !on;
    document.body.classList.toggle('has-result-bar', on);
    if (on) fill();
  }
  new IntersectionObserver(function (es) { inView = es[0].isIntersecting; show(); }, { threshold: 0.15 }).observe(result);
  new MutationObserver(function () { if (!bar.hidden) fill(); }).observe(result, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  (mq.addEventListener ? mq.addEventListener('change', show) : mq.addListener(show));
  bar.querySelector('a').addEventListener('click', function (e) {
    e.preventDefault();
    result.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    result.setAttribute('tabindex', '-1'); result.focus({ preventScroll: true });
  });
})();

/* Ngày hôm nay theo giờ Việt Nam cạnh logo: "Thứ Hai, 7 tháng 12, 2026" */
(function () {
  var el = document.getElementById('site-date');
  if (!el) return;
  var DAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  function show() {
    var d = new Date(Date.now() + 7 * 3600e3); // giờ Việt Nam (UTC+7), đọc bằng getUTC*
    var iso = d.toISOString().slice(0, 10);
    if (el.getAttribute('datetime') === iso) return;
    el.setAttribute('datetime', iso);
    el.textContent = DAYS[d.getUTCDay()] + ', ' + d.getUTCDate() + ' tháng ' + (d.getUTCMonth() + 1) + ', ' + d.getUTCFullYear();
    el.hidden = false;
  }
  show();
  setInterval(show, 60000); // qua nửa đêm thì tự đổi ngày
})();

/* Máy tính: mục "Công cụ" thả xuống (bấm để mở, bấm ra ngoài hoặc Esc để đóng) */
(function () {
  var btn = document.querySelector('.site-nav__dd-btn');
  if (!btn) return;
  var dd = btn.parentNode;
  function set(open) { btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
  btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('click', function (e) { if (!dd.contains(e.target)) set(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { set(false); btn.focus(); } });
})();

/* Menu trên điện thoại: nút ☰ mở tấm phủ toàn màn hình.
   Khi mở: khóa cuộn trang, phần còn lại của trang không bấm/tab tới được (inert),
   Tab chỉ đi vòng trong menu và nút đóng; Esc, chọn 1 mục hoặc xoay ngang ra màn rộng thì đóng. */
(function () {
  var btn = document.querySelector('.site-header__menu');
  var nav = document.getElementById('site-nav');
  if (!btn || !nav) return;
  var root = document.documentElement;
  var behind = [document.getElementById('noi-dung'), document.querySelector('.site-footer'), document.querySelector('.skip-link')];
  var wide = window.matchMedia('(min-width: 900px)');
  function isOpen() { return nav.classList.contains('is-open'); }
  function set(open) {
    if (open === isOpen()) return;
    nav.classList.toggle('is-open', open);
    root.classList.toggle('nav-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Đóng menu' : 'Mở menu');
    behind.forEach(function (el) { if (el) el.inert = open; });
    if (open) nav.scrollTop = 0;
  }
  btn.addEventListener('click', function () { set(!isOpen()); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', function (e) {
    if (!isOpen()) return;
    if (e.key === 'Escape') { set(false); btn.focus(); return; }
    if (e.key !== 'Tab') return;
    var items = [btn].concat(Array.prototype.filter.call(nav.querySelectorAll('a, button'), function (el) { return el.offsetParent !== null; }));
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  // Quay lại trang bằng nút Back (bfcache) thì menu phải đóng
  addEventListener('pageshow', function () { set(false); });
  (wide.addEventListener ? wide.addEventListener.bind(wide, 'change') : wide.addListener.bind(wide))(function (e) { if (e.matches) set(false); });
})();

/* Hàng lọc cuộn ngang trên điện thoại: đưa mục đang chọn vào tầm nhìn (không cuộn cả trang) */
(function () {
  if (!window.matchMedia('(max-width: 899px)').matches) return;
  document.querySelectorAll('.bn-tabs [aria-current="page"], .gx-chaps [aria-current="page"]').forEach(function (el) {
    var row = el.parentNode;
    var delta = el.getBoundingClientRect().left - row.getBoundingClientRect().left;
    var left = row.scrollLeft + delta - (row.clientWidth - el.offsetWidth) / 2;
    if (left > 0) row.scrollLeft = left;
  });
})();

// Điện thoại: khung "thêm" (như Chi phí khác) đóng sẵn, trừ khi đã có số người dùng nhập
(function () {
  if (!window.matchMedia('(max-width: 599px)').matches) return;
  window.addEventListener('load', function () {
    document.querySelectorAll('details[data-mobile-collapse]').forEach(function (d) {
      var filled = Array.prototype.some.call(d.querySelectorAll('input'), function (i) { return i.value.trim() !== ''; });
      var bad = d.querySelector('[aria-invalid="true"]');
      if (!filled && !bad) d.open = false;
    });
  });
})();

// Điện thoại: chú thích nguồn dài dưới bảng gom vào 1 dòng "Nguồn và cách tính", bấm mới mở
(function () {
  if (!window.matchMedia('(max-width: 599px)').matches) return;
  function fold() {
    var list = document.querySelectorAll('.tool-page table > caption:not(.visually-hidden), .xe-page table > caption:not(.visually-hidden), .ss-notes');
    Array.prototype.forEach.call(list, function (box) {
      if (box.querySelector('.nx-src')) return;
      var d = document.createElement('details'); d.className = 'nx-src';
      var s = document.createElement('summary'); s.textContent = 'Nguồn và cách tính';
      var body = document.createElement('div'); body.className = 'nx-src__body';
      while (box.firstChild) body.appendChild(box.firstChild);
      d.appendChild(s); d.appendChild(body); box.appendChild(d);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fold); else fold();
})();

// Đếm lượt dùng ẩn danh (worker/so-lieu.js): mở trang công cụ, lần đầu bấm/nhập trên trang, trang lỗi 404.
// Không cookie, không gửi nội dung người dùng nhập. Bỏ qua khi trình duyệt bật "Không theo dõi" hoặc do máy tự chạy.
(function () {
  var nav = navigator;
  var off = nav.webdriver || nav.doNotTrack === '1' || window.doNotTrack === '1' || nav.globalPrivacyControl === true;
  var sent = {};
  function dem(data, again) {
    var key = typeof data === 'string' ? data : data.n;
    if (off || (!again && sent[key])) return;
    sent[key] = 1;
    var body = JSON.stringify(typeof data === 'string' ? { n: data } : data);
    try {
      if (nav.sendBeacon) nav.sendBeacon('/api/dem', new Blob([body], { type: 'text/plain' }));
      else fetch('/api/dem', { method: 'POST', body: body, keepalive: true });
    } catch (e) { /* không đếm được thì thôi */ }
  }
  window.NuoiXe = window.NuoiXe || {};
  window.NuoiXe.dem = dem;

  function start() {
    if (document.querySelector('[data-404]')) {
      var ref = document.referrer, same = false;
      try { same = !!ref && new URL(ref).origin === location.origin; } catch (e) { ref = ''; }
      dem({ n: '404', path: location.pathname, ref: ref, same: same });
      return;
    }
    var root = document.querySelector('.tool-page, .sl-page, .hm-top');
    if (!root) return;
    var p = location.pathname.replace(/\/+$/, '').slice(1)
      .replace(/\/cau-\d+$/, '/cau')
      .replace(/^gia-lan-banh\/.+$/, 'gia-lan-banh/xe');
    var name = (p || 'trang-chu').replace(/\//g, '.');
    if (!/^[a-z0-9][a-z0-9.-]{1,59}$/.test(name)) return;
    dem('xem:' + name);
    var used = function (e) {
      if (e.type === 'click' && !(e.target.closest && e.target.closest('button, [role="tab"], select, input, label'))) return;
      dem('dung:' + name);
      ['input', 'change', 'click'].forEach(function (t) { document.removeEventListener(t, used, true); });
    };
    ['input', 'change', 'click'].forEach(function (t) { document.addEventListener(t, used, true); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
