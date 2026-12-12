// Bản WebP nhiều cỡ cho ảnh bài blog (N.jpg → N-480.webp, N-800.webp, N-1200.webp) để điện thoại tải ảnh nhẹ hơn.
// Trang dùng <picture>: trình duyệt chọn cỡ vừa màn hình, máy cũ không đọc WebP thì vẫn lấy N.jpg.
//   node scripts/anh-webp.js [slug ...]   không ghi slug: mọi bài có ảnh mà chưa có bản WebP
// Workflow "Ảnh bài viết" (scripts/anh-bai.js) tự tạo bản WebP cho ảnh mới; lệnh này để làm bù ảnh cũ.
// Cần Playwright (Chromium mã hoá WebP qua canvas, không cần thêm thư viện ảnh).
import fs from 'node:fs';
import { createRequire } from 'node:module';

const OUT = new URL('../public/img/blog/', import.meta.url);
export const WEBP_W = [480, 800, 1200];
export const WEBP_Q = 0.78;
// Ảnh nhiều chi tiết (đám đông, lá cây) vẫn có thể quá nặng: hạ dần chất lượng tới khi ≤ 200 KB (mức kiểm tra SEO báo ảnh nặng)
export const WEBP_MAX = 200 * 1024;
const WEBP_STEPS = [0.7, 0.62, 0.55, 0.5];
export const webpName = (file, w) => file.replace(/\.jpe?g$/i, `-${w}.webp`);

// Ghi các bản WebP cạnh tệp jpg, trả về danh sách cỡ đã ghi (ghi vào anh.json → build mới dùng)
export async function makeWebp(page, dir, file) {
  const b64 = fs.readFileSync(new URL(file, dir)).toString('base64');
  const out = await page.evaluate(async ({ b64, widths, q, max, steps }) => {
    const img = new Image();
    img.src = `data:image/jpeg;base64,${b64}`;
    await img.decode();
    return widths.filter((w) => w <= img.naturalWidth).map((w) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = Math.round((img.naturalHeight * w) / img.naturalWidth);
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, 0, 0, c.width, c.height);
      let data = c.toDataURL('image/webp', q).split(',')[1];
      for (const lower of steps) {
        if (data.length * 0.75 <= max) break;
        data = c.toDataURL('image/webp', lower).split(',')[1];
      }
      return [w, data];
    });
  }, { b64, widths: WEBP_W, q: WEBP_Q, max: WEBP_MAX, steps: WEBP_STEPS });
  for (const [w, data] of out) fs.writeFileSync(new URL(webpName(file, w), dir), Buffer.from(data, 'base64'));
  return out.map(([w]) => w);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = process.argv.slice(2);
  const slugs = (want.length ? want : fs.readdirSync(OUT)).filter((s) => fs.existsSync(new URL(`${s}/anh.json`, OUT)));
  const { chromium } = createRequire(import.meta.url)('playwright');
  const b = await chromium.launch();
  const page = await b.newPage();
  for (const slug of slugs) {
    const dir = new URL(`${slug}/`, OUT);
    const man = JSON.parse(fs.readFileSync(new URL('anh.json', dir), 'utf8'));
    let changed = false;
    for (const it of man.items || []) {
      if (!it.file || (!want.length && it.webp?.length)) continue;
      it.webp = await makeWebp(page, dir, it.file);
      changed = true;
      const kb = it.webp.map((w) => `${w}: ${Math.round(fs.statSync(new URL(webpName(it.file, w), dir)).size / 1024)} KB`).join(', ');
      console.log(`${slug}/${it.file} (${Math.round(fs.statSync(new URL(it.file, dir)).size / 1024)} KB) → ${kb}`);
    }
    if (changed) fs.writeFileSync(new URL('anh.json', dir), `${JSON.stringify(man, null, 2)}\n`);
  }
  await b.close();
}
