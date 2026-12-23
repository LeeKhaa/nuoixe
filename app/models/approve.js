// Không import gì: duyet-bai.yml chạy script này mà không cài thư viện (npm ci).
// Bài nháp được duyệt: bỏ "draft: true", thêm "reviewed: <ngày>" (scripts/duyet-bai.js, nút Duyệt của việc giao bot)
// now (vd. 2026-12-06T18:43, giờ Việt Nam): lúc duyệt = lúc đăng, ghi vào date để bài mới nhất lên đầu danh sách
export function approve(text, date, now) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m || !/^draft:\s*true\s*$/m.test(m[1])) return null;
  let front = m[1].replace(/^draft:\s*true\s*$/m, `reviewed: ${date}`);
  if (now) front = front.replace(/^date:.*$/m, `date: ${now}`);
  return text.replace(m[0], `---\n${front}\n---\n`);
}
