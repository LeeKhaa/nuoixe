// Kiểm một bài blog trước khi đưa người duyệt (dùng cho lệnh /viet-bai của Claude Code, hoặc chạy tay).
//   node scripts/kiem-bai.js content/blog/<slug>.md      kiểm SEO, số, link, trùng bài (từ khóa lấy ở dòng keyword:)
//   node scripts/kiem-bai.js --khoa                      in mọi ô {{khóa}} dùng được kèm giá trị hiện tại
import fs from 'node:fs';
import path from 'node:path';
import { checkDraft } from '../app/models/blog.check.js';
import { numbers, CAR_KEYS, GENERAL_KEYS } from '../app/models/blog.numbers.js';
import { index } from '../app/models/blog.model.js';
import { routes } from '../app/routes.js';

export function listKeys(nums = numbers()) {
  const out = ['# Khóa chung'];
  for (const [k, d] of Object.entries(GENERAL_KEYS)) out.push(`{{${k}}} = ${nums[k]}  (${d})`);
  out.push('', '# Khóa của từng xe: {{<slug>.<đuôi>}}');
  for (const [k, d] of Object.entries(CAR_KEYS)) out.push(`.${k}: ${d}`);
  const cars = [...new Set(Object.keys(nums).filter((k) => k.endsWith('.ten') && !k.startsWith('sl.')).map((k) => k.slice(0, -4)))];
  for (const c of cars) out.push(`- ${c}: ${nums[`${c}.ten`]} · giá ${nums[`${c}.gia`]} · ${nums[`${c}.l100`]} L/100 km`);
  const sl = Object.keys(nums).filter((k) => k.startsWith('sl.') && !k.endsWith('.ngay'));
  out.push('', '# Số research (data/so-lieu-blog.json): {{sl.<key>}}, ngày tra {{sl.<key>.ngay}}');
  out.push(...(sl.length ? sl.map((k) => `{{${k}}} = ${nums[k]} (tra ${nums[`${k}.ngay`]})`) : ['(chưa có)']));
  out.push('', '# Khóa khác (xem app/models/blog.numbers.js)');
  const shown = new Set([...Object.keys(GENERAL_KEYS), ...sl, ...sl.map((k) => `${k}.ngay`)]);
  out.push(...Object.keys(nums).filter((k) => !shown.has(k) && !cars.some((c) => k.startsWith(`${c}.`))).map((k) => `{{${k}}} = ${nums[k]}`));
  return out.join('\n');
}

export function checkFile(file, { nums = numbers(), existing = index() } = {}) {
  const raw = fs.readFileSync(file, 'utf8');
  const slug = path.basename(file, '.md');
  const keyword = (raw.match(/^keyword:\s*"?(.*?)"?\s*$/m) || [])[1] || '';
  const errors = checkDraft(raw, { keyword, nums, existing: existing.filter((p) => p.slug !== slug), paths: new Set(routes.map((r) => r.path)) });
  if (!keyword) errors.unshift('thiếu dòng keyword: "<từ khóa chính>" trong phần đầu');
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv[2];
  if (arg === '--khoa') console.log(listKeys());
  else if (!arg) { console.error('Cách dùng: node scripts/kiem-bai.js content/blog/<slug>.md | --khoa'); process.exit(2); }
  else {
    const errors = checkFile(arg);
    if (errors.length) { console.error(`Chưa đạt (${errors.length} lỗi):\n- ${errors.join('\n- ')}`); process.exit(1); }
    console.log('Đạt: bài qua mọi kiểm tra.');
  }
}
