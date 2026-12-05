// Sinh CSS biến (tokens.css) từ design/tokens.json — một nguồn duy nhất cho màu, chữ, khoảng cách.
// Build gọi tokensCss() và ghi ra dist/css/tokens.css. Chạy riêng: node scripts/tokens.js > tokens.css
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = new URL('../design/tokens.json', import.meta.url);
const FAMILIES = ['spacing', 'radius', 'layout', 'breakpoint', 'zIndex', 'transition'];

export function tokensCss(t = JSON.parse(fs.readFileSync(FILE, 'utf8'))) {
  const themes = t.color.themes.map((th) => th.id);
  const first = themes[0];
  const val = (v, th) => (typeof v === 'string' ? v : v[th] ?? v[first]);
  const color = (v) => (v.startsWith('{') ? `var(--${v.slice(1, -1)})` : v);
  const block = (th) => [
    ...t.color.tokens.map((k) => `  --${k.name}: ${color(val(k.value, th))};`),
    ...(t.shadow?.tokens || []).map((k) => `  --${k.name}: ${val(k.value, th)};`),
  ].join('\n');
  let css = `/* ${t.name} — sinh tự động từ design/tokens.json, đừng sửa tay */\n`;
  css += `:root, [data-theme="${first}"] {\n${block(first)}\n}\n`;
  for (const th of themes.slice(1)) css += `[data-theme="${th}"] {\n${block(th)}\n}\n`;
  const rest = FAMILIES.flatMap((f) => (t[f]?.tokens || []).map((k) => `  --${k.name}: ${k.value};`));
  for (const [key, stack] of Object.entries(t.type.families)) rest.push(`  --font-${key}: ${stack};`);
  css += `:root {\n${rest.join('\n')}\n}\n`;
  for (const g of t.type.groups) {
    for (const s of g.styles) {
      css += `.${s.name} { font-family: var(--font-${s.family || g.family}); font-size: ${s.fontSize}; line-height: ${s.lineHeight}; font-weight: ${s.fontWeight};${s.letterSpacing ? ` letter-spacing: ${s.letterSpacing};` : ''} }\n`;
    }
  }
  return css;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(tokensCss());
