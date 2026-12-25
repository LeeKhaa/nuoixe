// Phần dùng chung của trang quản trị: gọi API, thời gian, số tiền, thông báo, dải cảnh báo, chặn rời trang.
import { useEffect, useState, useSyncExternalStore } from 'react';

export type ApiError = Error & { status?: number; data?: any };

export async function api<T = any>(path: string, { method = 'GET', body }: { method?: string; body?: unknown } = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/admin/${path}`, {
      method, credentials: 'same-origin',
      headers: body ? { 'content-type': 'application/json', 'x-admin': '1' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // Hết phiên Cloudflare Access: yêu cầu bị chuyển sang trang đăng nhập (khác tên miền) nên fetch lỗi
    throw Object.assign(new Error('Mất kết nối hoặc phiên đăng nhập đã hết. Tải lại trang để đăng nhập lại.'), { status: 0 });
  }
  const data = await r.json().catch(() => ({ error: `Máy chủ trả lỗi ${r.status}.` }));
  if (!r.ok) throw Object.assign(new Error(data.error || `Lỗi ${r.status}`), { status: r.status, data });
  return data;
}

// Dữ liệu dựng sẵn cho trang quản trị (danh mục, xe, ô số, đường dẫn…)
export type Meta = Record<string, any>;
let metaP: Promise<Meta> | undefined;
export const meta = () => (metaP ||= fetch('/admin/meta.json').then((r) => r.json()));

let meP: Promise<any> | undefined;
export const me = () => (meP ||= api('me'));

// Thời gian: "11/12/2026 09:30" và "5 phút trước"
const p2 = (n: number) => String(n).padStart(2, '0');
export function when(iso?: string) {
  if (!iso) return '';
  const d = new Date(/T\d\d:\d\d$/.test(iso) ? `${iso}:00+07:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const vn = new Date(d.getTime() + 7 * 3600e3);
  return `${p2(vn.getUTCDate())}/${p2(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()} ${p2(vn.getUTCHours())}:${p2(vn.getUTCMinutes())}`;
}
export function ago(iso?: string) {
  const t = Date.parse(iso || '');
  if (!t) return '';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'vừa xong';
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)} ngày trước`;
  return when(iso).slice(0, 10);
}
export const dmy = (iso?: string) => String(iso || '').slice(0, 10).split('-').reverse().join('/');
export const vnTime = () => { const d = new Date(Date.now() + 7 * 3600e3); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; };

// Số tiền: "18.730" → 18730; gõ sai thì NaN
export const parseMoney = (s: unknown) => { const t = String(s ?? '').replace(/[.\s,đ]/g, ''); return /^\d+$/.test(t) ? Number(t) : NaN; };
export const money = (n: unknown) => (n !== '' && n != null && Number.isFinite(Number(n)) ? Number(n).toLocaleString('vi-VN') : '');
export const fold = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
export const host = (u?: string) => { try { return new URL(u || '').hostname.replace(/^www\./, ''); } catch { return u || ''; } };

// Token GitHub: còn bao nhiêu ngày (null = không đặt hạn)
export const TOKEN_WARN_DAYS = 14;
export const tokenDays = (t: any, now = Date.now()) => (t?.expires ? Math.floor((Date.parse(t.expires) - now) / 86400e3) : null);

// ----- Kho nhỏ cho thông báo, dải cảnh báo (gọi được từ mọi nơi, React vẽ) -----
function store<T>(init: T) {
  let v = init;
  const subs = new Set<() => void>();
  return {
    get: () => v,
    set: (n: T) => { v = n; subs.forEach((f) => f()); },
    sub: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  };
}
export type Toast = { msg: string; kind: 'info' | 'success' | 'danger'; id: number };
export const toasts = store<Toast | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string, kind: Toast['kind'] = 'info') {
  toasts.set({ msg, kind, id: Date.now() });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toasts.set(null), kind === 'danger' ? 8000 : 4000);
}
// Lưu qua API nội dung: báo mã commit, hoặc gộp các lỗi máy chủ trả về
export async function saveContent(path: string, body: unknown) {
  try {
    const r = await api(path, { method: 'POST', body });
    toast(`Đã lưu (commit ${r.commit}). Web cập nhật sau vài phút.`, 'success');
    return true;
  } catch (e: any) {
    toast(e?.data?.errors?.length > 1 ? e.data.errors.join(' · ') : e.message, 'danger');
    return false;
  }
}
export type Banner = { key: string; kind: string; node: React.ReactNode };
export const banners = store<Banner[]>([]);
export function banner(key: string, node: React.ReactNode | null, kind = 'danger') {
  const rest = banners.get().filter((b) => b.key !== key);
  banners.set(node ? [...rest, { key, kind, node }] : rest);
}
export const useStore = <T,>(s: { get: () => T; sub: (f: () => void) => () => void }) => useSyncExternalStore(s.sub, s.get, s.get);

// Chặn rời trang khi còn thay đổi chưa lưu
let guard: (() => boolean) | null = null;
export const setGuard = (fn: (() => boolean) | null) => { guard = fn; };
export const hasGuard = () => Boolean(guard?.());
if (typeof window !== 'undefined') window.addEventListener('beforeunload', (ev) => { if (guard?.()) { ev.preventDefault(); ev.returnValue = ''; } });

// Tải dữ liệu cho một màn: { data, error, loading, reload(fresh) }
export function useLoad<T>(fn: (fresh: boolean) => Promise<T>, deps: unknown[] = []) {
  const [s, setS] = useState<{ data?: T; error?: ApiError; loading: boolean; n: number; fresh: boolean }>({ loading: true, n: 0, fresh: false });
  useEffect(() => {
    let alive = true;
    fn(s.fresh).then((data) => { if (alive) setS((o) => ({ ...o, data, error: undefined, loading: false })); },
      (error) => { if (alive) setS((o) => ({ ...o, error, loading: false })); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, s.n]);
  const reload = (fresh = false) => new Promise<void>((res) => { setS((o) => ({ ...o, n: o.n + 1, fresh, loading: true })); setTimeout(res, 0); });
  return { ...s, reload };
}

// Đổi #/… không chạy lại màn (giữ bộ lọc trên địa chỉ)
export const setHashQuiet = (h: string) => history.replaceState(null, '', h);

export type ScreenProps = { q: URLSearchParams; arg?: string | null };
