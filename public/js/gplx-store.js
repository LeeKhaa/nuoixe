// Tiến độ học và lịch sử thi thử, lưu trên máy người dùng (localStorage). Không gửi đi đâu.
// Mỗi loại bằng lưu riêng (xe máy A1, A: motomath:gplx; ô tô B: motomath:gplx-b), trang ghi khóa ở data-gx-store
const KEY = document.querySelector('[data-gx-store]')?.dataset.gxStore || 'motomath:gplx';
export function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)) || {}; return { hoc: d.hoc || {}, thi: d.thi || [], gap: d.gap || [] }; } catch { return { hoc: {}, thi: [], gap: [] }; }
}
export function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* chế độ riêng tư: bỏ qua */ } }
// Ghi kết quả 1 câu: 1 = đúng, 0 = sai (lần gần nhất)
export function mark(id, ok) { const d = load(); d.hoc[id] = ok ? 1 : 0; save(d); return d; }
export function addExam(r) { const d = load(); d.thi.unshift(r); d.thi = d.thi.slice(0, 20); save(d); }
export function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return m <= 1 ? 'vừa xong' : `${m} phút trước`;
  const h = Math.round(m / 60); if (h < 24) return `${h} giờ trước`;
  return `${Math.round(h / 24)} ngày trước`;
}
// Câu đã gặp trong các đề thi thử (để đề sau ưu tiên câu chưa gặp)
export function seen() { return new Set(load().gap); }
export function addSeen(ids) { const d = load(); d.gap = [...new Set([...d.gap, ...ids])]; save(d); }
export function resetSeen() { const d = load(); d.gap = []; save(d); }
