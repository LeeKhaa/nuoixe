// Tiến độ học và lịch sử thi thử, lưu trên máy người dùng (localStorage), mỗi loại bằng một khóa riêng
// (cùng khóa và dạng dữ liệu với bản cũ public/js/gplx-store.js nên tiến độ cũ vẫn đọc được). Không gửi đi đâu.
export type Exam = { at: number; hang: string; correct: number; total: number; passed: boolean };
export type Store = { hoc: Record<string, 0 | 1>; thi: Exam[]; gap: string[] };

export function load(key: string): Store {
  try { const d = JSON.parse(localStorage.getItem(key)!) || {}; return { hoc: d.hoc || {}, thi: d.thi || [], gap: d.gap || [] }; }
  catch { return { hoc: {}, thi: [], gap: [] }; }
}
const save = (key: string, d: Store) => { try { localStorage.setItem(key, JSON.stringify(d)); } catch { /* chế độ riêng tư: bỏ qua */ } };
// Ghi kết quả 1 câu: 1 = đúng, 0 = sai (lần gần nhất)
export function mark(key: string, id: string | number, ok: boolean) { const d = load(key); d.hoc[id] = ok ? 1 : 0; save(key, d); return d; }
export function addExam(key: string, r: Exam) { const d = load(key); d.thi.unshift(r); d.thi = d.thi.slice(0, 20); save(key, d); }
// Câu đã gặp trong các đề thi thử (để đề sau ưu tiên câu chưa gặp)
export const seen = (key: string) => new Set<string | number>(load(key).gap);
export function addSeen(key: string, ids: (string | number)[]) { const d = load(key); d.gap = [...new Set([...d.gap, ...ids])] as string[]; save(key, d); }
export function resetSeen(key: string) { const d = load(key); d.gap = []; save(key, d); }

export function ago(t: number) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return m <= 1 ? 'vừa xong' : `${m} phút trước`;
  const h = Math.round(m / 60); if (h < 24) return `${h} giờ trước`;
  return `${Math.round(h / 24)} ngày trước`;
}

// Thi khi mất mạng: service worker /sw.js chỉ lo phần /thi-bang-lai…
export const offlineOk = () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && 'caches' in window;
export function registerSw() {
  if (!offlineOk()) return null;
  return navigator.serviceWorker.register('/sw.js', { scope: '/thi-bang-lai' }).catch(() => null);
}
