// Mở từng link bằng Chromium thật (trang hãng chặn curl / nạp giá bằng JS), lưu HTML đã chạy JS.
// Dùng trong workflow "Dò trang hãng xe" (chế độ trình duyệt): node scripts/tai-trang.mjs <thư mục> <link...>
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const [dir, ...urls] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const ten = (u) => u.replace(/^https?:\/\//, '').replace(/[/?=&]+/g, '_').replace(/_$/, '') + '.html';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1366, height: 900 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
for (const u of urls) {
  const pg = await ctx.newPage();
  let dong;
  try {
    const res = await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await pg.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    // trang chặn bot kiểu "đang kiểm tra trình duyệt" thường tự chuyển sau vài giây
    await pg.waitForTimeout(4000);
    const html = await pg.content();
    fs.writeFileSync(path.join(dir, ten(u)), html);
    dong = `${u} → ${res ? res.status() : '?'} ${pg.url()} (${html.length} ký tự, tiêu đề: ${(await pg.title()).slice(0, 60)})`;
  } catch (e) {
    dong = `${u} → lỗi ${e.message.split('\n')[0]}`;
  }
  console.log(dong);
  fs.appendFileSync(path.join(dir, '_ket-qua.txt'), dong + '\n');
  await pg.close();
}
await b.close();
