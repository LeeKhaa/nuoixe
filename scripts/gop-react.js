// Gộp bản React vào dist/: dựng web/ (react-router build) rồi chép trang đã chuyển, /assets, tệp .data đè lên bản cũ.
// React nhúng dữ liệu riêng cho từng trang trong <script>: CSP khai theo từng trang (build.js → addCsp).
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = path.join(ROOT, 'web/build/client');
// Tệp của bản cũ giữ nguyên (public/ chép chung; _headers có CSP do build.js thêm)
const SKIP = new Set(['_headers', '_redirects', '__spa-fallback.html', 'sw.js']);
// v: mã ?v của /css, /js (build.js → assetVersion), React gắn sẵn vào link
export function gopReact(dist, { v, dung = true } = {}) {
  if (dung) execSync('npx react-router build', { cwd: path.join(ROOT, 'web'), stdio: 'inherit', env: { ...process.env, VITE_ASSET_V: v } });
  const files = fs.readdirSync(OUT, { recursive: true }).filter((f) => fs.statSync(path.join(OUT, f)).isFile());
  const isPublic = (f) => fs.existsSync(path.join(ROOT, 'public', f));
  let pages = 0;
  for (const f of files) {
    if (SKIP.has(f) || isPublic(f)) continue;
    const to = path.join(dist, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(OUT, f), to);
    if (f.endsWith('.html')) pages++;
  }
  // Trang 404: Cloudflare trả dist/404.html cho đường dẫn không có (not_found_handling)
  fs.renameSync(path.join(dist, '404/index.html'), path.join(dist, '404.html'));
  fs.rmSync(path.join(dist, '404'), { recursive: true, force: true });
  fs.rmSync(path.join(dist, '404.data'), { force: true });
  return pages;
}
