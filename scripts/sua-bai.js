// Bot thêm đoạn cho bài cũ theo từ khoá Google (giao bot ở Kế hoạch bài): 1 mục ## trả lời đúng ý từ khoá + 1–2 câu hỏi đáp.
// Ghi thẳng vào content/blog/<bài>.md; viet-nhap.yml đẩy lên nhánh nhap/sua-<bài>, chủ web duyệt rồi mới lên web.
//   node --env-file=.dev.vars scripts/sua-bai.js --bai thay-lop-xe-may --tu-khoa "thay lốp xe máy bao nhiêu tiền"
// Giống viet-nhap.js: AI không tự viết số tiền, chỉ dùng ô {{khóa}}; sai thì gửi lỗi cho AI sửa (tối đa 3 lần).
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { parseDocument } from 'yaml';
import { write } from '../app/services/ai.service.js';
import { numbers, CAR_KEYS, GENERAL_KEYS } from '../app/models/blog.numbers.js';
import { auditText } from '../app/models/blog.rules.js';

const MAX_TRIES = 3;
export const WORDS = [80, 350];

export const SYSTEM = `Bạn là biên tập viên của Cẩm Nang Xe Việt (web tính chi phí nuôi xe máy, trả góp ở Việt Nam). Bạn bổ sung cho bài có sẵn để trả lời đúng một từ khoá người dùng tìm trên Google. Viết tiếng Việt tự nhiên, ngắn gọn.
Quy tắc bắt buộc:
1. KHÔNG tự viết số tiền, giá, lít, km/lít, phần trăm. Số liệu chỉ được ghi bằng ô {{khóa}} có trong danh sách. Không biết thì không viết, không bịa.
2. Không lặp lại ý bài đã có; câu đầu của mục trả lời thẳng câu hỏi của từ khoá.
3. Không link ra ngoài, không lời chào, không "Kết luận".
4. Không bịa nguồn, không viết nguồn mơ hồ ("theo chuyên gia"), không giả trải nghiệm ("mình đã đi thử"). Kết luận kèm lý do hoặc điều kiện áp dụng.`;

export function prompt(md, key, nums, yeuCau = '') {
  const general = Object.entries(GENERAL_KEYS).map(([k, d]) => `- {{${k}}} = ${nums[k]} (${d})`).join('\n');
  const cars = [...new Set([...md.matchAll(/\{\{([a-z0-9-]+)\.[a-z0-9]+\}\}/g)].map((m) => m[1]))].filter((c) => nums[`${c}.ten`]);
  const carLines = cars.map((c) => `- ${c}: ${Object.keys(CAR_KEYS).map((k) => `{{${c}.${k}}} = ${nums[`${c}.${k}`]}`).join(' · ')}`).join('\n');
  return `Từ khoá cần trả lời: "${key}"
${yeuCau ? `Yêu cầu của chủ web (bám sát, nhưng vẫn không bịa số): ${yeuCau}\n` : ''}
BÀI HIỆN TẠI:
${md}

KHÓA SỐ DÙNG ĐƯỢC:
${general}
${carLines}

Trả về DUY NHẤT một khối JSON (không giải thích), dạng:
{"heading": "tiêu đề mục ##, chứa ý của từ khoá", "body": "đoạn Markdown ${WORDS[0]}–${WORDS[1]} chữ, có thể có gạch đầu dòng", "faq": [{"q": "câu hỏi", "a": "trả lời 1–3 câu"}]}
faq có 1–2 câu, không trùng câu hỏi đã có trong bài.`;
}

// Kiểm phần AI trả (thuần, có test). Trả { add } hoặc { errors }
export function checkAdd(text, md, nums) {
  let d;
  try { d = JSON.parse(String(text).replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '').trim()); } catch { return { errors: ['Không phải JSON hợp lệ.'] }; }
  const errors = [];
  const heading = String(d.heading || '').replace(/^#+\s*/, '').trim();
  const body = String(d.body || '').trim();
  const faq = (Array.isArray(d.faq) ? d.faq : []).map((x) => ({ q: String(x?.q || '').trim(), a: String(x?.a || '').trim() })).filter((x) => x.q && x.a);
  if (heading.length < 10 || heading.length > 90) errors.push('heading dài 10–90 ký tự.');
  const words = body.split(/\s+/).filter(Boolean).length;
  if (words < WORDS[0] || words > WORDS[1]) errors.push(`body ${WORDS[0]}–${WORDS[1]} chữ (đang ${words}).`);
  if (/^#\s|\n#\s/.test(body)) errors.push('body không dùng tiêu đề #.');
  if (!faq.length || faq.length > 2) errors.push('faq có 1–2 câu.');
  const all = [heading, body, ...faq.flatMap((x) => [x.q, x.a])].join('\n');
  for (const [, k] of all.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)) if (!(k in nums)) errors.push(`Ô {{${k}}} không có trong danh sách.`);
  if (/\]\(https?:/.test(all)) errors.push('Không link ra ngoài.');
  if (auditText(all).fixed.n) errors.push(`Có số tiền tự viết (${auditText(all).fixed.sample.join(', ')}): thay bằng ô {{khóa}} hoặc bỏ.`);
  const have = new Set((md.match(/^\s+- q:\s*"?(.*?)"?\s*$/gm) || []).map((l) => l.replace(/^\s+- q:\s*"?|"?\s*$/g, '').toLowerCase()));
  if (faq.some((x) => have.has(x.q.toLowerCase()))) errors.push('Câu hỏi faq trùng câu đã có.');
  return errors.length ? { errors } : { add: { heading, body, faq } };
}

// Chèn mục mới trước mục ## cuối (thường là phần chốt lại), thêm faq vào front matter
export function insert(md, { heading, body, faq }) {
  const m = md.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error('Bài không có front matter.');
  const doc = parseDocument(m[1]);
  const list = doc.get('faq');
  for (const x of faq) {
    const node = doc.createNode({ q: x.q, a: x.a });
    if (list?.items) list.items.push(node); else doc.set('faq', doc.createNode([{ q: x.q, a: x.a }]));
  }
  const text = m[2];
  const section = `## ${heading}\n\n${body}\n\n`;
  const last = text.lastIndexOf('\n## ');
  const out = last > 0 ? `${text.slice(0, last + 1)}${section}${text.slice(last + 1)}` : `${text.trimEnd()}\n\n${section}`;
  return `---\n${String(doc).trimEnd()}\n---\n${out.trimEnd()}\n`;
}

async function main() {
  const { values: a } = parseArgs({ options: { bai: { type: 'string' }, 'tu-khoa': { type: 'string' }, 'yeu-cau': { type: 'string' } } });
  if (!/^[a-z0-9-]+$/.test(a.bai || '') || !a['tu-khoa']) throw new Error('Cần --bai <mã bài> và --tu-khoa "…"');
  const file = new URL(`../content/blog/${a.bai}.md`, import.meta.url);
  if (!fs.existsSync(file)) throw new Error(`Không có content/blog/${a.bai}.md`);
  const md = fs.readFileSync(file, 'utf8');
  const nums = numbers();
  const messages = [{ role: 'user', content: prompt(md, a['tu-khoa'], nums, a['yeu-cau'] || '') }];
  let errors = [];
  for (let i = 1; i <= MAX_TRIES; i++) {
    const out = await write(process.env, { system: SYSTEM, messages });
    const r = checkAdd(out.text, md, nums);
    console.log(`  Lần ${i} (${out.provider}): ${r.errors ? `${r.errors.length} lỗi\n    - ${r.errors.join('\n    - ')}` : 'đạt'}`);
    if (r.add) {
      fs.writeFileSync(file, insert(md, r.add));
      if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `slug=${a.bai}\n`);
      console.log(`Đã thêm mục "${r.add.heading}" và ${r.add.faq.length} câu hỏi đáp vào content/blog/${a.bai}.md`);
      return;
    }
    errors = r.errors;
    messages.push({ role: 'assistant', content: out.text }, { role: 'user', content: `Chưa đạt, sửa rồi trả lại toàn bộ JSON:\n- ${errors.join('\n- ')}` });
  }
  throw new Error(`Sau ${MAX_TRIES} lần vẫn chưa đạt:\n- ${errors.join('\n- ')}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(`Lỗi: ${e.message}`); process.exit(1); });
