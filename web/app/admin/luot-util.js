// Hàm thuần cho màn Lượt dùng (không phụ thuộc trang, test chạy được bằng node)
// Tên đếm → đường dẫn trang (chi-phi-nuoi-xe → /chi-phi-nuoi-xe, gia-lan-banh.xe → /gia-lan-banh/[xe])
export const pathOf = (name) => (name === 'trang-chu' ? '/' : `/${name.replace(/\./g, '/')}`);
// Gợi ý trang đích cho link lỗi: trang có nhiều chữ trùng nhất trong đường dẫn
export function suggest(path, paths) {
  const words = (s) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1));
  const want = words(path);
  let best = null, score = 0;
  for (const p of paths) {
    const w = words(p);
    let s = 0;
    for (const x of want) if (w.has(x)) s++;
    if (s > score || (s === score && s > 0 && p.length < best.length)) { best = p; score = s; }
  }
  return score ? best : '/';
}
