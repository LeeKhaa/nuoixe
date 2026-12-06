// Bảng so chi phí mỗi tháng của nhiều xe (mỗi xe 1 cột), đã định dạng sẵn.
// Dùng chung cho HTML dựng lúc build và JavaScript trên trình duyệt để hai bên luôn giống nhau.
import { rankMany } from './chiphi.model.js';
import { formatVND, formatSo } from './so.js';

const NONE = '–';
const item = (r, key) => r.items.find((x) => x.key === key)?.cost || 0;
const LINES = [
  { key: 'xang', label: 'Xăng', get: (r) => item(r, 'xang') },
  { key: 'nhot', label: 'Thay nhớt', get: (r) => item(r, 'nhot') },
  { key: 'bao-duong', label: 'Bảo dưỡng khác', get: (r) => item(r, 'bao-duong') },
  { key: 'bao-hiem', label: 'Bảo hiểm', get: (r) => item(r, 'bao-hiem') },
  { key: 'gui-rua', label: 'Gửi xe + rửa xe', get: (r) => item(r, 'gui-xe') + item(r, 'rua-xe') },
];

// results[i]: kết quả monthly() của xe i, hoặc null nếu ô của xe đó đang lỗi. names[i]: tên xe.
export function costTable(results, names) {
  const many = results.length > 1;
  const { cheapest, diffs } = rankMany(results);
  const best = (i) => many && cheapest === i;
  const cells = (fn) => results.map((r, i) => ({ text: r ? fn(r, i) : NONE, best: best(i) }));
  const max = Math.max(0, ...results.map((r) => (r ? r.total : 0)));
  // Luôn đủ hàng (khoản để trống ghi –) để bảng không nhảy khi gõ
  const rows = LINES.map((l) => ({ key: l.key, label: l.label, cells: cells((r) => (l.get(r) ? formatVND(l.get(r)) : NONE)) }));
  rows.push({ key: 'total', label: 'Tổng mỗi tháng', total: true,
    cells: results.map((r, i) => ({ text: r ? formatVND(r.total) : NONE, best: best(i), share: r && max ? `${((r.total / max) * 100).toFixed(1)}%` : '0%' })) });
  if (many) {
    rows.push({ key: 'diff', label: 'Đắt hơn xe rẻ nhất', diff: true,
      cells: cells((r, i) => (i === cheapest ? '—' : Math.round(diffs[i]) === 0 ? 'Bằng nhau' : `+${formatVND(diffs[i])}/tháng`)) });
  }
  rows.push({ key: 'year', label: 'Tổng mỗi năm', cells: cells((r) => formatVND(r.yearly)) });
  rows.push({ key: 'litres', label: 'Xăng mỗi tháng', muted: true, cells: cells((r) => `${formatSo(r.litres, 1)} lít`) });
  rows.push({ key: 'perKm', label: 'Mỗi km', muted: true, cells: cells((r) => (r.perKm ? formatVND(r.perKm) : NONE)) });
  return {
    head: names.map((name, i) => ({ name, best: best(i), tag: best(i) ? 'Rẻ nhất' : '' })),
    rows,
  };
}
