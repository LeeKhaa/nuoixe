// Ghi đã duyệt cho bài nháp: bỏ "draft: true", thêm "reviewed: <ngày>". Chạy tự động khi Pull Request bài nháp được merge.
//   node scripts/duyet-bai.js <slug>
import fs from 'node:fs';

export function approve(text, date) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m || !/^draft:\s*true\s*$/m.test(m[1])) return null;
  const front = m[1].replace(/^draft:\s*true\s*$/m, `reviewed: ${date}`);
  return text.replace(m[0], `---\n${front}\n---\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const slug = process.argv[2];
  if (!/^[a-z0-9-]+$/.test(slug || '')) { console.error('Cần slug bài, vd. vision-hay-lead'); process.exit(1); }
  const file = new URL(`../content/blog/${slug}.md`, import.meta.url);
  if (!fs.existsSync(file)) { console.error(`Không có content/blog/${slug}.md`); process.exit(1); }
  const out = approve(fs.readFileSync(file, 'utf8'), new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10));
  if (!out) { console.log(`${slug}: không phải bản nháp, bỏ qua.`); process.exit(0); }
  fs.writeFileSync(file, out);
  console.log(`${slug}: đã ghi ngày duyệt.`);
}
