// Biểu đồ đường dựng sẵn bằng SVG lúc build (không cần thư viện, không cần JavaScript).
// items: [{ label, value }] theo thời gian cũ → mới. Trả tọa độ để view vẽ.
export function lineChart(items, { w = 640, h = 200, padX = 36, padTop = 34, padBottom = 30, labelAll = 12 } = {}) {
  const n = items.length;
  if (!n) return null;
  const vals = items.map((i) => i.value);
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  const x = (i) => (n === 1 ? w / 2 : padX + (i * (w - 2 * padX)) / (n - 1));
  const y = (v) => (max === min ? (padTop + h - padBottom) / 2 : padTop + ((max - v) * (h - padTop - padBottom)) / span);
  const iMin = vals.indexOf(min), iMax = vals.indexOf(max);
  const points = items.map((it, i) => ({
    ...it,
    cx: +x(i).toFixed(1), cy: +y(it.value).toFixed(1),
    last: i === n - 1,
    // Nhiều kỳ thì chỉ ghi số ở điểm cao nhất, thấp nhất và kỳ hiện tại cho khỏi chồng chữ
    showValue: n <= labelAll || i === iMin || i === iMax || i === n - 1,
    showLabel: n <= labelAll || i === 0 || i === n - 1 || i % Math.ceil(n / 6) === 0,
  }));
  return { w, h, base: h - padBottom + 6, path: points.map((p, i) => `${i ? 'L' : 'M'}${p.cx} ${p.cy}`).join(' '), points };
}
