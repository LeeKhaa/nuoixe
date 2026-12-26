// Khoảng giá: thanh kéo 2 đầu + 2 ô gõ số (triệu đồng). '' = không chặn đầu đó.
// Nấc kéo (stops) thưa dần theo giá để khoảng hay mua kéo được từng chục triệu; cần số lẻ hơn thì gõ vào ô.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { parseSo, formatSo } from '../../../../app/models/so.js';
import { nearestStop } from '../../../../app/models/timxe.model.js';

type Props = { from: string; to: string; stops: string[]; onChange: (from: string, to: string) => void };

function Box({ id, label, value, empty, onCommit }: { id: string; label: string; value: string; empty: string; onCommit: (v: string) => void }) {
  const show = value === '' ? '' : formatSo(Number(value), Number.isInteger(Number(value)) ? 0 : 2).replace(/(,\d)0$/, '$1');
  const [text, setText] = useState(show);
  useEffect(() => setText(show), [show]);
  const commit = () => {
    const n = parseSo(text.replace(/\s*(tr|triệu)$/i, '')).value;
    if (text.trim() === '') onCommit('');
    else if (n && n > 0) onCommit(String(n >= 1e6 ? n / 1e6 : n)); // gõ đủ "500.000.000" cũng hiểu
    else setText(show);
  };
  return (
    <div className="field">
      <label className="bg-label" htmlFor={id}>{label}</label>
      <div className="field__control">
        <input className="field__input" id={id} inputMode="decimal" autoComplete="off" placeholder={empty} value={text}
          onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
        {text !== '' && <span className="field__unit">triệu</span>}
      </div>
    </div>
  );
}

export function BudgetRange({ from, to, stops, onChange }: Props) {
  const last = stops.length - 1;
  const a = from === '' ? 0 : nearestStop(stops, from), b = to === '' ? last : nearestStop(stops, to);
  const say = (v: string, none: string) => (v === '' ? none : `${formatSo(Number(v))} triệu`);
  const moveA = (i: number) => onChange(stops[Math.min(i, b - 1)], to);
  const moveB = (i: number) => onChange(from, stops[Math.max(i, a + 1)]);
  // Gõ vượt qua đầu kia (đang 25–40, gõ "Từ" 700): bỏ chặn đầu kia để gõ tiếp, không tự đảo hai đầu
  const over = (f: string, t: string) => f !== '' && t !== '' && Number(f) > Number(t);

  // Chuột và ngón tay do thanh xử lý (2 ô range chỉ dành cho bàn phím, trình đọc màn hình): lấy núm gần hơn,
  // 2 núm chồng nhau thì theo hướng kéo. Chưa kéo ngang quá 3 px thì chưa đổi giá, để vuốt cuộn trang không đổi nhầm.
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; off: number; which: 'a' | 'b' | null } | null>(null);
  const geo = () => {
    const el = box.current!, r = el.getBoundingClientRect(), th = parseFloat(getComputedStyle(el).getPropertyValue('--th')) || 24;
    return { th, x: (i: number) => r.left + th / 2 + ((r.width - th) * i) / last, i: (x: number) => Math.max(0, Math.min(last, Math.round(((x - r.left - th / 2) / (r.width - th)) * last))) };
  };
  const move = (which: 'a' | 'b', x: number) => (which === 'a' ? moveA : moveB)(geo().i(x));
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    const g = geo(), da = e.clientX - g.x(a), db = e.clientX - g.x(b);
    const near = Math.abs(da) < Math.abs(db) ? da : db, onThumb = Math.abs(near) <= g.th * 0.7;
    const overlap = onThumb && g.x(b) - g.x(a) < g.th;
    drag.current = { x: e.clientX, off: onThumb ? near : 0, which: overlap ? null : near === da ? 'a' : 'b' };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || (d.x >= 0 && Math.abs(e.clientX - d.x) < 3)) return;
    d.which ??= e.clientX < d.x ? 'a' : 'b';
    if (d.x >= 0) box.current!.querySelectorAll('input')[d.which === 'a' ? 0 : 1].focus({ preventScroll: true });
    d.x = -1; // đã bắt đầu kéo
    move(d.which, e.clientX - d.off);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (d && d.x >= 0 && d.which && !d.off) move(d.which, e.clientX); // bấm vào thanh: núm gần hơn nhảy tới
  };

  return (
    <fieldset className="tk-set">
      <legend className="field__label">Ngân sách mua xe</legend>
      <div className="bg-boxes">
        <Box id="gia-tu" label="Từ" value={from} empty="Thấp nhất" onCommit={(v) => onChange(v, over(v, to) ? '' : to)} />
        <Box id="gia-den" label="Đến" value={to} empty="Cao nhất" onCommit={(v) => onChange(over(from, v) ? '' : from, v)} />
      </div>
      <div className="bg-range" style={{ '--a': a / last, '--b': b / last } as CSSProperties} ref={box}
        onPointerDown={down} onPointerMove={onMove} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
        <input type="range" min={0} max={last} step={1} value={a} aria-label="Giá thấp nhất" aria-valuetext={say(from, 'không giới hạn')} onChange={(e) => moveA(Number(e.target.value))} />
        <input type="range" min={0} max={last} step={1} value={b} aria-label="Giá cao nhất" aria-valuetext={say(to, 'không giới hạn')} onChange={(e) => moveB(Number(e.target.value))} />
      </div>
    </fieldset>
  );
}
