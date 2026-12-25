// Biểu đồ đường dựng sẵn bằng SVG lúc build (không cần thư viện, không cần JavaScript).
// labels: nhãn từng kỳ, cũ → mới. series: [{ id, name, values }], values cùng thứ tự với labels, null = chưa có số (đường ngắt ở đó).
// Các đường dùng chung một thang giá. Trả tọa độ để view vẽ.
export function lineChart(labels, series, { w = 640, h = 200, padX = 36, padTop = 34, padBottom = 30, labelAll = 12 } = {}) {
  const n = labels.length;
  const all = series.flatMap((s) => s.values.filter((v) => v != null));
  if (!all.length) return null;
  const min = Math.min(...all), max = Math.max(...all);
  const x = (i) => +(n === 1 ? w / 2 : padX + (i * (w - 2 * padX)) / (n - 1)).toFixed(1);
  const y = (v) => +(max === min ? (padTop + h - padBottom) / 2 : padTop + ((max - v) * (h - padTop - padBottom)) / (max - min)).toFixed(1);
  const line = ({ id, name, values }) => {
    const has = values.filter((v) => v != null);
    const iMin = values.indexOf(Math.min(...has)), iMax = values.indexOf(Math.max(...has)), iLast = values.findLastIndex((v) => v != null);
    // Nhiều kỳ thì chỉ ghi số ở điểm cao nhất, thấp nhất và kỳ mới nhất (điểm sát kỳ mới nhất bỏ số) cho khỏi chồng chữ
    const ghi = (i) => n <= labelAll || i === iLast || ((i === iMin || i === iMax) && i !== iLast - 1);
    const points = values.map((v, i) => (v == null ? null : { i, value: v, label: labels[i], cx: x(i), cy: y(v), last: i === iLast, showValue: ghi(i) })).filter(Boolean);
    return { id, name, points, path: points.map((p, k) => `${k && points[k - 1].i === p.i - 1 ? 'L' : 'M'}${p.cx} ${p.cy}`).join(' ') };
  };
  return {
    w, h, base: h - padBottom + 6,
    lines: series.filter((s) => s.values.some((v) => v != null)).map(line),
    labels: labels.map((text, i) => ({ text, x: x(i) })).filter((_, i) => n <= labelAll || i === n - 1 || (i % Math.ceil(n / 6) === 0 && i !== n - 2)),
  };
}
