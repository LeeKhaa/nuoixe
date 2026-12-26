// Thanh kết quả dính cuối màn hình (điện thoại, ≤ 899px): khi khung #ket-qua khuất, hiện số chính, nút "Chi tiết"
// cuộn về kết quả. Lấy số theo thứ tự: hàng tổng của bảng so (Chi phí, Trả góp, So sánh: từng xe/gói),
// ô [data-bar] (nhãn = giá trị thuộc tính), khối số lớn .tk-big (Lăn bánh, Xe điện, Sang tên).
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';

const ROWS = '#ket-qua tr.cp-total, #ket-qua tr.tg-big, #ket-qua tr[data-row="total"]';
const SOURCES = `${ROWS}, #ket-qua [data-bar], #ket-qua .tk-big`;
const visible = (el: Element) => !el.closest('[hidden]');

function read(result: HTMLElement): [string, string][] {
  const err = result.querySelector('.result__error');
  let parts: [string, string][] = [];
  if (err && visible(err)) parts.push(['', err.textContent!.trim()]);
  const row = document.querySelector<HTMLTableRowElement>(ROWS);
  const head = row?.closest('table')?.tHead?.rows[0];
  if (!parts.length && row && head) {
    [...row.cells].forEach((td, i) => {
      if (!i || td.tagName !== 'TD' || td.classList.contains('tg-filler') || td.classList.contains('tg-addcol')) return;
      const v = (td.querySelector('.cp-v') || td).textContent!.replace(/\s+/g, ' ').trim();
      const th = head.cells[i];
      if (!th || !v) return;
      const name = th.querySelector('.cp-name')?.textContent ?? th.firstChild?.textContent ?? '';
      parts.push([name.split(' · ')[0].trim(), v]); // "Gói A · Ví dụ 0% có phí" → "Gói A"
    });
    parts = parts.slice(0, 3);
  }
  if (!parts.length) {
    const tag = [...result.querySelectorAll<HTMLElement>('[data-bar]')].filter(visible);
    if (tag.length) parts = tag.slice(0, 2).map((e) => [e.dataset.bar || '', e.textContent!.replace(/\s+/g, ' ').trim()]);
  }
  if (!parts.length) {
    const big = result.querySelector('.tk-big');
    if (big && visible(big)) parts = [[big.querySelector('small')?.textContent?.trim() || '', big.querySelector('strong')?.textContent?.trim() || '']];
  }

  // Nhiều cột: bỏ chữ "đ" ở số cho vừa màn hình hẹp, ghi đơn vị ở nhãn
  const unit = row?.dataset.row === 'total' ? 'đ' : 'đ/tháng'; // So sánh: tổng cả kỳ; Chi phí, Trả góp: mỗi tháng
  if (parts.length > 1) parts = parts.map((p) => (/\sđ$/.test(p[1]) ? [`${p[0].split(' · ')[0]} · ${unit}`, p[1].replace(/\sđ$/, '')] : p));
  return parts;
}

export function ResultBar() {
  const { pathname } = useLocation();
  const [parts, setParts] = useState<[string, string][] | null>(null); // null = ẩn

  useEffect(() => {
    const result = document.getElementById('ket-qua');
    if (!result || !result.querySelector(SOURCES) || !window.IntersectionObserver) return;
    const mq = matchMedia('(max-width: 899px)');
    let inView = true;
    const show = () => {
      const on = mq.matches && !inView;
      document.body.classList.toggle('has-result-bar', on);
      setParts(on ? read(result) : null);
    };
    const io = new IntersectionObserver((es) => { inView = es[0].isIntersecting; show(); }, { threshold: 0.15 });
    io.observe(result);
    const mo = new MutationObserver(() => { if (!inView) show(); });
    mo.observe(result, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
    mq.addEventListener('change', show);
    return () => { io.disconnect(); mo.disconnect(); mq.removeEventListener('change', show); document.body.classList.remove('has-result-bar'); setParts(null); };
  }, [pathname]);

  if (!parts) return null;
  const go = (e: React.MouseEvent) => {
    e.preventDefault();
    const r = document.getElementById('ket-qua')!;
    r.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    r.setAttribute('tabindex', '-1'); r.focus({ preventScroll: true });
  };
  return (
    <div className="result-bar">
      <div className="result-bar__items" aria-hidden="true">{parts.map(([l, v], i) => <span className={`result-bar__item${v.length <= 6 ? ' is-short' : ''}`} key={i}>{l && <span className="result-bar__label">{l}</span>}<b className="result-bar__value">{v}</b></span>)}</div>
      <a className="btn btn--primary result-bar__btn" href="#ket-qua" onClick={go}>Chi tiết</a>
    </div>
  );
}
