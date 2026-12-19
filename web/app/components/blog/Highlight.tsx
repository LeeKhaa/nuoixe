import { splitMatch } from '../../lib/text';

// Tô chữ khớp với từ tìm (đã bỏ dấu)
export function Highlight({ text, q }: { text: string; q: string }) {
  return <>{splitMatch(text, q).map(([t, on], i) => (on ? <mark key={i}>{t}</mark> : t))}</>;
}
