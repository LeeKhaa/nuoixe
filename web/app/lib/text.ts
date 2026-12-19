// Bỏ dấu tiếng Việt để tìm: "Đăng ký" → "dang ky"
export const fold = (s: string) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

// Tách chữ thành các đoạn [chữ, có khớp không]. So trên chuỗi bỏ dấu nhưng giữ chữ gốc.
export function splitMatch(text: string, q: string): [string, boolean][] {
  if (!q) return [[text, false]];
  const chars = [...text];
  const folded = chars.map(fold);
  const flat = folded.join('');
  let pos = 0;
  const starts = folded.map((f) => { const p = pos; pos += f.length; return p; });
  const out: [string, boolean][] = [];
  let from = 0;
  let i = flat.indexOf(q);
  while (i >= 0) {
    const a = starts.findIndex((p) => p >= i);
    if (a < 0) break;
    let b = a;
    while (b < chars.length && starts[b] < i + q.length) b++;
    if (a > from) out.push([chars.slice(from, a).join(''), false]);
    out.push([chars.slice(a, b).join(''), true]);
    from = b;
    i = flat.indexOf(q, starts[b] ?? flat.length);
  }
  if (from < chars.length) out.push([chars.slice(from).join(''), false]);
  return out;
}
