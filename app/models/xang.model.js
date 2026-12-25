// Giá xăng site dùng để tính. data/xang.json do scripts/cap-nhat-xang.js cập nhật mỗi ngày (GitHub Actions).
import data from '../../data/xang.json' with { type: 'json' };

export const ron95 = () => data.ron95;
export const dau = () => data.dau || null; // dầu DO 0,05S-II; null khi chưa đọc được kỳ nào

// Ghi chú ngắn đặt sau giá: "số ví dụ" hoặc "giá vùng 1 từ 03/12/2026"
export function fuelNote(x = data.ron95) {
  if (x.example || !x.effective) return 'số ví dụ';
  const [d] = String(x.effective).split('T');
  return `giá vùng 1 từ ${d.split('-').reverse().join('/')}`;
}

// Kỳ trước (nếu có) và mức chênh: âm là giảm
export function change(x = data.ron95) {
  const p = x.previous;
  if (x.example || !p?.price) return null;
  return { previous: p, diff: x.price - p.price };
}

// Thứ Năm định kỳ tiếp theo (giá xăng điều chỉnh vào thứ Năm hằng tuần): sau ngày áp dụng kỳ hiện tại và từ hôm nay trở đi
export function nextAdjustment(effectiveIso, todayIso) {
  const eff = effectiveIso.slice(0, 10);
  const d = new Date(`${todayIso > eff ? todayIso : eff}T00:00:00Z`);
  const start = todayIso > eff ? 0 : 1;
  for (let i = start; i < start + 8; i++) {
    const t = new Date(d.getTime() + i * 864e5);
    if (t.getUTCDay() === 4 && t.toISOString().slice(0, 10) > eff) return t.toISOString().slice(0, 10);
  }
  return null;
}
