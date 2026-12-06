// Giá xăng site dùng để tính. data/xang.json do scripts/cap-nhat-xang.js cập nhật mỗi ngày (GitHub Actions).
import data from '../../data/xang.json' with { type: 'json' };

export const ron95 = () => data.ron95;

// Ghi chú ngắn đặt sau giá: "số ví dụ" hoặc "giá Petrolimex vùng 1 từ 03/12/2026"
export function fuelNote(x = data.ron95) {
  if (x.example || !x.effective) return 'số ví dụ';
  const [d] = String(x.effective).split('T');
  return `giá ${x.source?.name || 'Petrolimex'} vùng 1 từ ${d.split('-').reverse().join('/')}`;
}
