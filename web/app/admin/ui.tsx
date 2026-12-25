// Mảnh giao diện dùng chung của trang quản trị: thông báo, dải cảnh báo, hộp thoại, nhãn, đầu màn.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { banners, money, toasts, useStore, vnTime, toast, type ApiError } from './lib';

export function Toasts() {
  const t = useStore(toasts);
  return <div className={`ad-toast${t ? ` is-on ad-toast--${t.kind}` : ''}`} id="ad-toast" role="status" aria-live="polite">{t?.msg}</div>;
}

export function Banners() {
  const list = useStore(banners);
  return <div className="ad-banner" id="ad-banner" role="alert" hidden={!list.length}>
    {list.map((b) => <div key={b.key} data-banner={b.key} className={`ad-banner__item ad-banner__item--${b.kind}`}>{b.node}</div>)}
  </div>;
}

export const ErrorBox = ({ e }: { e: ApiError }) => <div className="alert alert--danger" role="alert"><p><b>Không tải được.</b> {e.message}</p></div>;
export const Loading = () => <p className="ad-loading">Đang tải…</p>;

// Hộp thoại: mở ngay khi gắn, đóng (Esc, nút ×, Huỷ) gọi onClose
export function Dialog({ onClose, wide, mid, children, label }: { onClose: () => void; wide?: boolean; mid?: boolean; children: ReactNode; label?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    const close = () => onClose();
    d.addEventListener('close', close);
    return () => d.removeEventListener('close', close);
  }, [onClose]);
  return <dialog ref={ref} className={`ad-dlg${wide ? ' ad-dlg--wide' : mid ? ' ad-dlg--mid' : ''}`} aria-label={label}
    onClick={(e) => { if ((e.target as HTMLElement).closest('[data-close]')) ref.current?.close(); }}>{children}</dialog>;
}
export const DlgHead = ({ children, id }: { children: ReactNode; id?: string }) =>
  <div className="ad-dlg__head"><h2 id={id}>{children}</h2><button className="ad-x" type="button" data-close aria-label="Đóng">×</button></div>;

// Nút làm việc bất đồng bộ: đang chạy thì khoá, báo aria-busy
export function Busy({ run, children, className = 'btn btn--secondary btn--sm', disabled, title, busyText }: { run: () => Promise<unknown>; children: ReactNode; className?: string; disabled?: boolean; title?: string; busyText?: ReactNode }) {
  const [busy, setBusy] = useState(false);
  return <button className={className} type="button" title={title} disabled={disabled || busy} aria-busy={busy || undefined}
    onClick={async () => { setBusy(true); try { await run(); } finally { setBusy(false); } }}>{busy && busyText ? busyText : children}</button>;
}

// Nút "Làm mới": chạy lại màn, báo giờ đã làm mới
export const ReloadBtn = ({ reload }: { reload: () => Promise<unknown> }) =>
  <Busy busyText="Đang tải…" run={async () => { await reload(); toast(`Đã làm mới lúc ${vnTime()}.`, 'success'); }}>Làm mới</Busy>;

export const NewPostBtn = () => <a className="btn btn--primary btn--sm ad-new" href="#/bai/moi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Viết bài mới</a>;

export function Head({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return <header className="ad-head"><div><h1>{title}</h1>{sub ? <p>{sub}</p> : null}</div>{children ? <div className="ad-head__actions">{children}</div> : null}</header>;
}

const RUN: Record<string, [string, string]> = { success: ['success', 'Thành công'], failure: ['danger', 'Lỗi'], timed_out: ['danger', 'Quá giờ'], cancelled: ['neutral', 'Đã huỷ'], skipped: ['neutral', 'Bỏ qua'], startup_failure: ['danger', 'Lỗi khởi động'] };
export function RunBadge({ r }: { r?: { status: string; conclusion?: string } | null }) {
  if (!r) return <span className="badge badge--neutral">Chưa chạy</span>;
  if (r.status !== 'completed') return <span className="badge badge--primary">Đang chạy</span>;
  const [k, t] = RUN[r.conclusion || ''] || ['neutral', r.conclusion || 'Không rõ'];
  return <span className={`badge badge--${k}`}>{t}</span>;
}

const UP = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>;
const DOWN = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" /></svg>;
export const Delta = ({ good, children }: { good: boolean | null; children?: ReactNode }) =>
  good === null ? <span className="ad-delta">không đổi</span> : <span className={`ad-delta ad-delta--${good ? 'good' : 'bad'}`}>{good ? UP : DOWN}{children}</span>;

export const TrashIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>;
export const SearchIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>;
export const Ext = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener">{children}</a>;
export const ErrList = ({ list }: { list?: string[] | null }) => <ul className="ad-errs">{(list || []).map((x) => <li key={x}>{x}</li>)}</ul>;
// Ô nhập có nhãn và gợi ý; tab phân đoạn (mỗi mục [khóa, chữ])
export const Field = ({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) =>
  <label className="ad-field"><span>{label}</span>{children}{hint ? <small className="ad-muted">{hint}</small> : null}</label>;
export const Tabs = ({ items, value, onChange, className = '' }: { items: [string, string][]; value: string; onChange: (k: string) => void; className?: string }) =>
  <div className={`segmented ad-seg ${className}`} role="tablist">{items.map(([k, t]) =>
    <button key={k} type="button" className="segmented__item" role="tab" aria-selected={value === k} onClick={() => onChange(k)}>{t}</button>)}</div>;
// Danh sách phiên bản + giá sửa được từng dòng (xe máy, ô tô). old: tên cũ, để máy chủ giữ thông tin kèm theo khi đổi tên
export type Ver = { name: string; price: number | string; old?: string };
export function VersionRows({ list, onChange }: { list: Ver[]; onChange: (l: Ver[]) => void }) {
  const set = (i: number, patch: Partial<Ver>) => onChange(list.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  return <div className="ad-rows">{list.map((v, i) => <div key={i} className="ad-row ad-row--ver">
    <input className="ad-input" aria-label="Tên bản" value={v.name} onChange={(e) => set(i, { name: e.target.value })} placeholder="Tên bản" />
    <input className="ad-input" aria-label="Giá" inputMode="numeric" value={money(v.price)} onChange={(e) => set(i, { price: e.target.value.replace(/\D/g, '') })} placeholder="Giá (đồng)" />
    <button type="button" className="btn btn--ghost btn--sm" aria-label={`Xoá bản ${v.name}`} onClick={() => onChange(list.filter((_, j) => j !== i))}>Xoá</button></div>)}
    <button type="button" className="btn btn--secondary btn--sm" onClick={() => onChange([...list, { name: '', price: '' }])}>+ Thêm bản</button></div>;
}
// Bảng của trang quản trị. Điện thoại: mỗi dòng thành một thẻ, tên cột (lấy từ thead) đứng trước giá trị.
export function Table({ className = '', children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLTableElement>(null);
  useEffect(() => {
    const heads = [...ref.current!.querySelectorAll('thead th')].map((th) => th.textContent!.trim());
    for (const tr of ref.current!.tBodies[0]?.rows || []) [...tr.cells].forEach((td, i) => { if (td.colSpan === 1) td.dataset.l = heads[i] || ''; });
  });
  return <div className="table-wrap"><table ref={ref} className={`table ad-table ${className}`}>{children}</table></div>;
}
