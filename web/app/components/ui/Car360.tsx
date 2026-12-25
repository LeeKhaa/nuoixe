// Ảnh xe trang /o-to/<mã>: chọn màu, kéo (chuột/ngón tay) hoặc bấm nút / phím ← → để xoay 360°.
// Mỗi màu: 1 ảnh tĩnh (khung đầu, dựng sẵn trong HTML) + 1 ảnh ghép các khung xoay (spin, lưới cols cột).
// Ảnh ghép chỉ tải khi trang đã nạp xong, của màu đang chọn; chưa tải xong thì vẫn thấy ảnh tĩnh.
import { useEffect, useRef, useState } from 'react';

export type CarColor = { name: string; hex: string | null; hex2?: string; img: string; spin?: string; frames?: number; cols?: number; w: number; h: number };
export type CarImages = { colors: CarColor[]; src: { name: string; url: string; date: string }; version?: string };

const STEP = 10; // kéo 10px = 1 khung

export function Car360({ data, name }: { data: CarImages; name: string }) {
  const [ci, setCi] = useState(0);
  const [frame, setFrame] = useState(0);
  const [ready, setReady] = useState<Record<string, boolean>>({});
  const drag = useRef<{ x: number; f: number } | null>(null);
  const c = data.colors[ci];
  const n = c.spin && c.frames && c.frames > 1 ? c.frames : 0;
  const cols = c.cols || n;
  const rows = n ? Math.ceil(n / cols) : 1;

  // Tải ảnh ghép của màu đang chọn sau khi trang nạp xong
  useEffect(() => {
    if (!c.spin || ready[c.spin]) return;
    let off = false;
    const load = () => { const im = new Image(); im.onload = () => { if (!off) setReady((r) => ({ ...r, [c.spin!]: true })); }; im.src = c.spin!; };
    if (document.readyState === 'complete') load(); else window.addEventListener('load', load, { once: true });
    return () => { off = true; window.removeEventListener('load', load); };
  }, [c.spin, ready]);

  const spinOn = !!(n && ready[c.spin!]);
  const go = (d: number) => n && setFrame((f) => ((f + d) % n + n) % n);
  const onDown = (e: React.PointerEvent) => {
    if (!spinOn) return;
    drag.current = { x: e.clientX, f: frame };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const d = Math.round((drag.current.x - e.clientX) / STEP);
    setFrame((((drag.current.f + d) % n) + n) % n);
  };
  const onUp = () => { drag.current = null; };
  const pos = n ? `${cols > 1 ? ((frame % cols) / (cols - 1)) * 100 : 0}% ${rows > 1 ? (Math.floor(frame / cols) / (rows - 1)) * 100 : 0}%` : '0 0';

  return (
    <figure className="car360">
      <div
        className={`car360__stage${spinOn ? ' is-spin' : ''}`}
        style={{ aspectRatio: `${c.w} / ${c.h}` }}
        tabIndex={n ? 0 : undefined}
        role={n ? 'img' : undefined}
        aria-label={n ? `${name} màu ${c.name}, kéo hoặc dùng phím mũi tên để xoay` : undefined}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      >
        <img className="car360__img" src={c.img} width={c.w} height={c.h} alt={`${name} màu ${c.name}`} fetchPriority="high" draggable={false} />
        {spinOn && frame !== 0 && <div className="car360__spin" aria-hidden="true"
          style={{ backgroundImage: `url(${c.spin})`, backgroundSize: `${cols * 100}% ${rows * 100}%`, backgroundPosition: pos }} />}
        {n > 0 && <span className="car360__badge t-small" aria-hidden="true">{spinOn ? '360° · kéo để xoay' : '360° · đang tải'}</span>}
      </div>
      {n > 0 && <div className="car360__turn">
        <button type="button" className="btn btn--ghost" onClick={() => go(-3)} disabled={!spinOn} aria-label="Xoay trái">‹</button>
        <button type="button" className="btn btn--ghost" onClick={() => go(3)} disabled={!spinOn} aria-label="Xoay phải">›</button>
      </div>}
      {data.colors.length > 1 && <div className="car360__colors" role="group" aria-label="Chọn màu xe">
        {data.colors.map((x, i) => (
          <button type="button" key={x.img} className="car360__swatch" aria-pressed={i === ci} title={x.name}
            onClick={() => { setCi(i); setFrame(0); }}>
            <span className="car360__dot" style={x.hex ? { background: x.hex2 ? `linear-gradient(135deg, ${x.hex} 50%, ${x.hex2} 50%)` : x.hex } : undefined} aria-hidden="true" />
            <span className="visually-hidden">{x.name}</span>
          </button>
        ))}
      </div>}
      <figcaption className="t-small muted">
        {data.colors.length > 1 ? <><strong className="car360__name">Màu {c.name}</strong> · </> : null}
        Ảnh: <a href={data.src.url} rel="noopener" target="_blank">{data.src.name}</a>{data.version ? ` (bản ${data.version})` : ''}, tra ngày {data.src.date}. Màu thực tế có thể khác.
      </figcaption>
    </figure>
  );
}
