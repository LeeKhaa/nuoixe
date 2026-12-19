// Vẽ icon SVG có sẵn dạng chuỗi (app/models icons) thành phần tử <svg> thật, không bọc thêm thẻ
const ATTR: Record<string, string> = { 'stroke-width': 'strokeWidth', 'stroke-linecap': 'strokeLinecap', 'stroke-linejoin': 'strokeLinejoin', class: 'className', 'aria-hidden': 'aria-hidden' };

export function Svg({ html }: { html?: string | null }) {
  const m = html?.match(/^<svg([^>]*)>([\s\S]*)<\/svg>$/);
  if (!m) return null;
  const props: Record<string, string> = {};
  for (const [, k, v] of m[1].matchAll(/([\w:-]+)="([^"]*)"/g)) props[ATTR[k] || k] = v;
  return <svg {...props} dangerouslySetInnerHTML={{ __html: m[2] }} />;
}
