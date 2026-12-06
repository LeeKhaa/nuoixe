// Ghi đã duyệt cho bài nháp: bỏ "draft: true", thêm "reviewed: <ngày>". Chạy tự động khi Pull Request bài nháp được merge.
//   node scripts/duyet-bai.js <slug>
import fs from 'node:fs';

// now (vd. 2026-12-06T18:43, giờ Việt Nam): lúc duyệt = lúc đăng, ghi vào date để bài mới nhất lên đầu danh sách
export function approve(text, date, now) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m || !/^draft:\s*true\s*$/m.test(m[1])) return null;
  let front = m[1].replace(/^draft:\s*true\s*$/m, `reviewed: ${date}`);
  if (now) front = front.replace(/^date:.*$/m, `date: ${now}`);
  return text.replace(m[0], `---\n${front}\n---\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const slug = process.argv[2];
  if (!/^[a-z0-9-]+$/.test(slug || '')) { console.error('Cần slug bài, vd. vision-hay-lead'); process.exit(1); }
  const file = new URL(`../content/blog/${slug}.md`, import.meta.url);
  if (!fs.existsSync(file)) { console.error(`Không có content/blog/${slug}.md`); process.exit(1); }
  const vn = new Date(Date.now() + 7 * 3600e3).toISOString();
  const out = approve(fs.readFileSync(file, 'utf8'), vn.slice(0, 10), vn.slice(0, 16));
  if (!out) { console.log(`${slug}: không phải bản nháp, bỏ qua.`); process.exit(0); }
  fs.writeFileSync(file, out);
  console.log(`${slug}: đã ghi ngày duyệt.`);
}
