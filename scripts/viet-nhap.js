// Viết nháp một bài blog bằng AI → content/blog/<slug>.md (draft: true). Người duyệt rồi mới lên web.
//   node --env-file=.dev.vars scripts/viet-nhap.js                 lấy chủ đề đầu tiên chưa viết trong content/chu-de.csv
//   --bo-qua "slug1 slug2": bỏ qua chủ đề đang có nhánh nháp chờ duyệt
//   node scripts/viet-nhap.js --tu-khoa "vision hay lead" --chu-de "…" --chuyen-muc chon-xe --xe "vision lead-125" --cong-cu /chi-phi-nuoi-xe
//   --tieu-de "…": dùng đúng tiêu đề này (lệnh từ bot Zalo); --dang: đạt kiểm tra thì ghi bài đã đăng (không draft)
// Khóa AI: GEMINI_API_KEY / GROQ_API_KEY trong biến môi trường (GitHub Secrets hoặc .dev.vars). Không ghi khóa vào file nào khác.
// AI không được tự viết số: mọi số là ô {{khóa}} do blog.numbers.js tính. Bài phải qua blog.check.js, sai thì gửi lỗi cho AI sửa (tối đa 3 lần).
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { write } from '../app/services/ai.service.js';
import { checkDraft, LIMITS } from '../app/models/blog.check.js';
import { numbers, fill, CAR_KEYS, GENERAL_KEYS } from '../app/models/blog.numbers.js';
import { index, slugify, CATEGORIES } from '../app/models/blog.model.js';
import * as xe from '../app/models/xe.model.js';

const ROOT = new URL('../', import.meta.url);
const CSV = new URL('content/chu-de.csv', ROOT);
const MAX_TRIES = 4;
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // giờ Việt Nam

// CSV đơn giản: dấu phẩy, ô có phẩy thì bọc "…"
export function parseCsv(text) {
  return text.replace(/\s+$/, '').split(/\r?\n/).map((line) => {
    const cells = [];
    let cur = '', quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') quoted = false; else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { cells.push(cur.trim()); cur = ''; } else cur += ch;
    }
    cells.push(cur.trim());
    return cells;
  });
}

// Chủ đề tiếp theo: dòng đầu tiên chưa có bài (content/blog/<slug từ khóa>.md), chưa có nhánh nháp đang chờ duyệt,
// và cột trang_thai để trống (ghi "bo" để bỏ hẳn chủ đề).
export function pickTopic(args, { csv = fs.readFileSync(CSV, 'utf8'), existing = index() } = {}) {
  if (args['tu-khoa']) return { tu_khoa: args['tu-khoa'], tieu_de: args['tieu-de'] || '', chu_de: args['chu-de'] || args['tieu-de'] || args['tu-khoa'], chuyen_muc: args['chuyen-muc'] || 'chon-xe', xe: args.xe || '', cong_cu: args['cong-cu'] || '/chi-phi-nuoi-xe', yeu_cau: args['yeu-cau'] || '' };
  const [head, ...rows] = parseCsv(csv);
  const skip = new Set(String(args['bo-qua'] || '').split(/\s+/).filter(Boolean));
  const done = new Set(existing.map((p) => p.slug));
  const row = rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])))
    .find((t) => t.tu_khoa && !t.trang_thai && !done.has(slugify(t.tu_khoa)) && !skip.has(slugify(t.tu_khoa)));
  if (!row) throw new Error('Hết chủ đề chưa viết trong content/chu-de.csv. Thêm dòng mới rồi chạy lại.');
  return row;
}

export function prompt(topic, nums, existing) {
  const cars = topic.xe.split(/\s+/).filter(Boolean);
  for (const c of cars) if (!xe.withPage().some((m) => m.slug === c)) throw new Error(`Xe "${c}" không có trong data/xe.json`);
  const carLines = cars.map((c) => `- ${c}: ${Object.keys(CAR_KEYS).map((k) => `{{${c}.${k}}} = ${nums[`${c}.${k}`]}`).join(' · ')}`).join('\n');
  const keyDoc = Object.entries(CAR_KEYS).map(([k, d]) => `  .${k}: ${d}`).join('\n');
  const general = Object.entries(GENERAL_KEYS).map(([k, d]) => `- {{${k}}} = ${nums[k]} (${d})`).join('\n');
  const otherCars = xe.withPage().filter((m) => !cars.includes(m.slug)).map((m) => `${m.slug} (${m.fullName})`).join(', ');
  return `Viết một bài blog cho Cẩm Nang Xe Việt.

Từ khóa chính: "${topic.tu_khoa}"
${topic.tieu_de ? `Tiêu đề bắt buộc (title, giữ nguyên từng chữ): "${topic.tieu_de}"` : `Chủ đề gợi ý: ${topic.chu_de}`}
${topic.yeu_cau ? `Yêu cầu của chủ web (bám sát, nhưng vẫn không bịa số): ${topic.yeu_cau}\n` : ''}Chuyên mục (category): ${topic.chuyen_muc}
Công cụ liên quan (tool): ${topic.cong_cu}
Xe liên quan (cars): ${cars.join(', ') || '(không có)'}

KHÓA SỐ CỦA XE LIÊN QUAN (số hiện tại chỉ để bạn hiểu, KHÔNG chép số, phải ghi {{khóa}}):
${carLines || '(không có)'}
Ý nghĩa các đuôi khóa xe:
${keyDoc}
Xe khác cũng dùng được khóa dạng {{slug.đuôi}}: ${otherCars}

KHÓA SỐ CHUNG:
${general}

Bài đã có (không viết trùng, có thể dẫn link /blog/<slug>):
${existing.map((p) => `- /blog/${p.slug}: ${p.title}`).join('\n')}

Trả về DUY NHẤT nội dung file Markdown, bắt đầu bằng dòng ---, đúng mẫu:
---
title: "…"   (${LIMITS.title[0]}–${LIMITS.title[1]} ký tự, chứa nguyên từ khóa chính)
description: "…"   (${LIMITS.description[0]}–${LIMITS.description[1]} ký tự SAU KHI điền số, nêu lợi ích cụ thể)
category: ${topic.chuyen_muc}
tool: ${topic.cong_cu}
cars: [${cars.join(', ')}]
summary: "…"   (sapo 2–3 câu: nêu điều người đọc băn khoăn, chưa nói đáp án, không ô số, kết bằng lời mời đọc tiếp)
faq:
  - q: "…"
    a: "…"
  (ít nhất ${LIMITS.faq} câu hỏi người dùng hay tìm trên Google)
---
(thân bài ${LIMITS.words[0]}–${LIMITS.words[1]} chữ, nhắm khoảng ${LIMITS.words[0] + 300} chữ: AI hay viết thiếu, dưới ${LIMITS.words[0]} chữ là bị loại)`;
}

export const SYSTEM = `Bạn là biên tập viên của Cẩm Nang Xe Việt, web tính chi phí nuôi xe máy và trả góp ở Việt Nam. Viết tiếng Việt tự nhiên, rõ ràng, như người hiểu xe nói với người mua xe bình thường.
Quy tắc bắt buộc:
1. KHÔNG tự viết bất kỳ con số tiền, giá, lít, km/lít, phần trăm nào. Mọi số liệu phải là ô {{khóa}} có trong danh sách. Chỉ được viết thẳng các giả định đầu vào của ô số: 15, 30, 50 km/ngày, 26 ngày/tháng, trả trước 30%, 12, 24 tháng, 1,5%/tháng, và số nhỏ từ 0 đến 12.
2. Không viết số bằng chữ ("vài triệu", "cả trăm nghìn"). Không gọi xe nào trên site là "phân khối lớn". Không bịa thông tin kỹ thuật, khuyến mãi, chính sách cửa hàng hay số liệu không có trong danh sách. Không biết thì không viết.
3. Thân bài bắt đầu thẳng bằng mục ##, không có đoạn nào trước mục ## đầu; câu đầu dưới mục ## đầu trả lời ngay câu hỏi chính. Dùng ít nhất ${LIMITS.h2} mục ## (có thể thêm ###), có ít nhất một bảng Markdown so sánh bằng ô số khi hợp lý.
4. Trong thân bài có ít nhất 1 link Markdown tới công cụ [${'…'}](/chi-phi-nuoi-xe) hoặc [${'…'}](/tra-gop-xe-may); link trang xe dạng /xe/<slug>. Không có link ra ngoài.
5. Nhắc người đọc số là tham khảo, số hãng công bố, giá xăng thay đổi. Không khuyên vay ở công ty hay cửa hàng cụ thể. Không dùng tiêu đề cấp 1 (#). Không viết lời chào, không viết "Kết luận:" sáo rỗng.
6. Độ tin cậy: nêu nguồn bằng chữ ngay chỗ có số ("theo số hãng công bố", "theo giá Petrolimex"), không link. Chỉ nêu nguồn mà danh sách khóa cho biết, không tự nghĩ ra tên báo, tên người hay ngày. Không viết nguồn mơ hồ ("theo chuyên gia", "nghiên cứu cho thấy"). Không giả trải nghiệm ("mình đã đi thử"), không thêm dòng trai_nghiem.
7. Kết luận chính phải kèm lý do và ít nhất một ngoại lệ (cách đi, đời xe, nơi ở). Bài dùng ô {{sl.…}} thì ghi "tra ngày {{sl.<key>.ngay}}".`;

// Vòng viết → kiểm → gửi lỗi cho AI sửa. Trả { md, provider }; không đạt sau MAX_TRIES lần thì ném lỗi.
export async function compose(topic, { nums = numbers(), existing = index(), writeFn = write, env = process.env, log = console.log } = {}) {
  const messages = [{ role: 'user', content: prompt(topic, nums, existing) }];
  let errors = [], provider = '';
  for (let i = 1; i <= MAX_TRIES; i++) {
    const out = await writeFn(env, { system: SYSTEM, messages });
    provider = out.provider;
    if (out.errors?.length) log(`  (dự phòng: ${out.errors.join('; ')})`);
    let text = out.text.replace(/^```(?:markdown|md)?\s*\n/, '').replace(/\n```\s*$/, '').trim();
    // Code tự ghi ngày, đánh dấu nháp và từ khóa, không để AI làm
    const fm = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (fm) {
      let lines = fm[1].split('\n').filter((l) => !/^(date|draft|reviewed|updated|keyword):/.test(l));
      // Tiêu đề do chủ web đặt: code ghi đè, AI không được đổi
      if (topic.tieu_de) lines = [`title: ${JSON.stringify(topic.tieu_de)}`, ...lines.filter((l) => !/^title:/.test(l))];
      text = `---\ndate: ${today()}\ndraft: true\nkeyword: "${topic.tu_khoa.replace(/"/g, '')}"\n${lines.join('\n')}\n---\n${fm[2].trim()}`;
    }
    errors = checkDraft(text + '\n', { keyword: topic.tu_khoa, existing, nums, images: false }); // AI API không chọn ảnh: người duyệt thêm anh: trước khi merge
    log(`  Lần ${i} (${provider}): ${errors.length ? `${errors.length} lỗi\n    - ${errors.join('\n    - ')}` : 'đạt'}`);
    if (!errors.length) return { md: text + '\n', provider };
    // Thiếu chữ: nói rõ cần thêm bao nhiêu, AI hay chỉ thêm vài câu rồi vẫn thiếu
    const short = errors.map((e) => e.match(/bài dài (\d+) chữ/)).find(Boolean);
    const more = short && Number(short[1]) < LIMITS.words[0] ? `\nThân bài đang ${short[1]} chữ: viết thêm ít nhất ${LIMITS.words[0] + 200 - Number(short[1])} chữ bằng 1–2 mục ## mới (ví dụ thực tế, lưu ý, câu hỏi hay gặp), giữ nguyên phần đã đạt.` : '';
    messages.push({ role: 'assistant', content: out.text }, { role: 'user', content: `Bài chưa đạt, sửa các lỗi sau rồi trả lại TOÀN BỘ file:\n- ${errors.join('\n- ')}${more}` });
  }
  throw new Error(`Sau ${MAX_TRIES} lần bài vẫn chưa đạt kiểm tra. Không lưu bài. Lỗi cuối:\n- ${errors.join('\n- ')}`);
}

async function main() {
  const { values: args } = parseArgs({ options: { 'tu-khoa': { type: 'string' }, 'chu-de': { type: 'string' }, 'chuyen-muc': { type: 'string' }, xe: { type: 'string' }, 'cong-cu': { type: 'string' }, 'pr-body': { type: 'string' }, 'bo-qua': { type: 'string' }, 'tieu-de': { type: 'string' }, 'yeu-cau': { type: 'string' }, dang: { type: 'boolean' } } });
  const topic = pickTopic(args);
  if (!CATEGORIES[topic.chuyen_muc]) throw new Error(`chuyen_muc phải là ${Object.keys(CATEGORIES).join(', ')}`);
  const nums = numbers();
  const existing = index();
  const slug = slugify(topic.tu_khoa);
  if (existing.some((p) => p.slug === slug)) throw new Error(`Đã có bài /blog/${slug}. Đổi từ khóa hoặc xóa bài cũ.`);
  console.log(`Viết nháp: "${topic.tu_khoa}" → content/blog/${slug}.md`);
  const { md, provider } = await compose(topic, { nums, existing });
  fs.writeFileSync(new URL(`content/blog/${slug}.md`, ROOT), args.dang ? publish(md) : md);
  if (args['pr-body']) fs.writeFileSync(args['pr-body'], prBody(md, slug, topic, provider, nums));
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `slug=${slug}\ntitle=${fill(md.match(/^title:\s*"?(.*?)"?\s*$/m)[1], nums)}\n`);
  console.log(`Đã lưu content/blog/${slug}.md (${args.dang ? 'đăng luôn' : 'nháp'}).`);
}

// Đăng luôn (lệnh từ bot Zalo): bỏ draft, ngày đăng kèm giờ Việt Nam để xếp trên cùng blog
export function publish(md, now = new Date()) {
  const vn = new Date(now.getTime() + 7 * 3600e3).toISOString();
  return md.replace(/^draft: true\n/m, '').replace(/^date: .*$/m, `date: ${vn.slice(0, 16)}\nreviewed: ${vn.slice(0, 10)}`);
}

// Nội dung Pull Request: hướng dẫn duyệt + bản đọc thử đã điền số
export function prBody(md, slug, topic, provider, nums) {
  const [, front, body] = md.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const filled = fill(body, nums).replace(/\]\(\//g, '](https://camnangxeviet.com/');
  const get = (k) => fill((front.match(new RegExp(`^${k}:\\s*"?(.*?)"?\\s*$`, 'm')) || [])[1] || '', nums);
  return `## Bài nháp chờ duyệt: ${get('title')}

Từ khóa: **${topic.tu_khoa}** · Chuyên mục: ${topic.chuyen_muc} · AI soạn: ${provider} · File: \`content/blog/${slug}.md\`

Bài đã qua kiểm tra tự động: độ dài, tiêu đề/mô tả chuẩn SEO, từ khóa, ≥ 3 số lấy từ công cụ (không có số AI tự viết), link nội bộ, không trùng bài cũ.

### Cách duyệt
1. Đọc bản đọc thử bên dưới (số đã điền sẵn). Nếu Cloudflare có gắn link xem trước ở Pull Request này, mở link đó thêm \`/blog/${slug}\` để xem trên giao diện thật.
2. Kiểm tra: đúng thực tế không, văn có tự nhiên không, có câu nào nói quá hay bịa không.
3. Muốn sửa: tab **Files changed** → \`…\` → **Edit file**, sửa chữ (giữ nguyên các ô \`{{…}}\`) → **Commit changes**.
4. Đạt: bấm **Merge pull request**. Hệ thống tự ghi ngày duyệt và đưa bài lên web sau khoảng 1–2 phút.
5. Không dùng: bấm **Close pull request**.

---

**Mô tả (description):** ${get('description')}

**Tóm tắt:** ${get('summary')}

${filled}
`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(`Lỗi: ${e.message}`); process.exit(1); });
}
