// Hành vi chung của trang công cụ (thay phần cuối public/js/nuoixe.js):
// - đếm lượt dùng ẩn danh (worker/so-lieu.js): mở trang, lần đầu bấm/nhập, trang 404
// - bảng cuộn ngang thì cho focus bằng bàn phím + nhãn đọc màn hình
// - điện thoại: khung details[data-mobile-collapse] đóng sẵn nếu chưa nhập gì
import { useEffect } from 'react';
import { useLocation } from 'react-router';

const sent = new Set<string>();

export function dem(data: string | { n: string; [k: string]: unknown }, again = false) {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.webdriver || nav.doNotTrack === '1' || nav.globalPrivacyControl === true) return;
  const key = typeof data === 'string' ? data : data.n;
  if (!again && sent.has(key)) return;
  sent.add(key);
  const body = JSON.stringify(typeof data === 'string' ? { n: data } : data);
  try {
    if (nav.sendBeacon) nav.sendBeacon('/api/dem', new Blob([body], { type: 'text/plain' }));
    else fetch('/api/dem', { method: 'POST', body, keepalive: true });
  } catch { /* không đếm được thì thôi */ }
}

// Tên trang để đếm: /gia-lan-banh/<xe>, /so-sanh-o-to/<cặp> gom chung, /.../cau-12 gom chung
export const toolName = (path: string) => {
  const p = path.replace(/\/+$/, '').slice(1).replace(/\/cau-\d+$/, '/cau').replace(/^(gia-lan-banh|so-sanh-o-to)\/.+$/, '$1/xe');
  const name = (p || 'trang-chu').replace(/\//g, '.');
  return /^[a-z0-9][a-z0-9.-]{1,59}$/.test(name) ? name : '';
};

function markTables() {
  document.querySelectorAll<HTMLElement>('.table-wrap').forEach((w) => {
    if (w.scrollWidth > w.clientWidth + 1) {
      w.tabIndex = 0;
      w.setAttribute('role', 'region');
      if (!w.hasAttribute('aria-label')) {
        const t = w.querySelector('caption') || w.closest('section, details, .card')?.querySelector('h2, h3, summary');
        w.setAttribute('aria-label', `${t ? `${t.textContent!.trim()}: ` : ''}bảng, cuộn ngang để xem thêm`);
      }
    } else if (w.getAttribute('tabindex') === '0') {
      w.removeAttribute('tabindex'); w.removeAttribute('role');
    }
  });
}

export function useToolPage() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (document.querySelector('[data-404]')) {
      let ref = document.referrer, same = false;
      try { same = !!ref && new URL(ref).origin === location.origin; } catch { ref = ''; }
      // đường dẫn thật trên thanh địa chỉ (bộ định tuyến coi trang này là /404, xem routes/not-found.tsx)
      dem({ n: '404', path: location.pathname, ref, same }, true);
      return;
    }
    const name = document.querySelector('.tool-page, .sl-page, .hm-top') && toolName(pathname);
    if (!name) return;
    dem(`xem:${name}`);
    const evs = ['input', 'change', 'click'] as const;
    const used = (e: Event) => {
      if (e.type === 'click' && !(e.target as Element).closest?.('button, [role="tab"], select, input, label')) return;
      dem(`dung:${name}`);
      evs.forEach((t) => document.removeEventListener(t, used, true));
    };
    evs.forEach((t) => document.addEventListener(t, used, true));
    return () => evs.forEach((t) => document.removeEventListener(t, used, true));
  }, [pathname]);

  useEffect(() => {
    if (matchMedia('(max-width: 599px)').matches) {
      document.querySelectorAll<HTMLDetailsElement>('details[data-mobile-collapse]').forEach((d) => {
        const filled = [...d.querySelectorAll('input')].some((i) => i.value.trim() !== '');
        if (!filled && !d.querySelector('[aria-invalid="true"]')) d.open = false;
      });
    }
    let timer = 0;
    const later = () => { clearTimeout(timer); timer = window.setTimeout(markTables, 150); };
    markTables();
    addEventListener('resize', later);
    const mo = new MutationObserver(later);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] });
    return () => { removeEventListener('resize', later); mo.disconnect(); clearTimeout(timer); };
  }, [pathname]);
}
