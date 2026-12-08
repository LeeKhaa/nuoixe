import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parse } from 'yaml';
import { text, config } from '../scripts/pages-cms.js';
import { autoDescription, guessCategory, cleanPasted, all } from '../app/models/blog.model.js';

test('.pages.yml khớp scripts/pages-cms.js (chạy npm run cms nếu lệch)', () => {
  assert.equal(fs.readFileSync(new URL('../.pages.yml', import.meta.url), 'utf8'), text());
});

test('.pages.yml: form chỉ có tiêu đề và nội dung (ngày đăng ẩn, tự điền)', () => {
  const blog = parse(text()).content[0];
  assert.equal(blog.path, 'content/blog');
  const shown = blog.fields.filter((f) => !f.hidden).map((f) => f.name);
  assert.deepEqual(shown, ['title', 'body']);
  assert.ok(blog.fields.find((f) => f.name === 'date').hidden);
  assert.ok(config().settings.content.merge);
});

test('bài chỉ có tiêu đề + nội dung: mô tả lấy từ đoạn đầu, chuyên mục tự đoán', () => {
  const md = 'Xăng tăng thì mỗi tháng tốn thêm bao nhiêu? **Câu trả lời** phụ thuộc vào [quãng đường](/chi-phi-nuoi-xe) bạn đi mỗi ngày.\n\n## Mục 1\n\nNội dung.';
  assert.equal(autoDescription(md), 'Xăng tăng thì mỗi tháng tốn thêm bao nhiêu? Câu trả lời phụ thuộc vào quãng đường bạn đi mỗi ngày.');
  const long = autoDescription(`${'chữ '.repeat(80)}\n\n## A`);
  assert.ok(long.length <= 160 && long.endsWith('…'));
  assert.equal(guessCategory('Trả góp xe máy: lãi suất thật'), 'tra-gop');
  assert.equal(guessCategory('Nên mua Vision hay Lead? So sánh 2 xe'), 'chon-xe');
  assert.equal(guessCategory('Tiền xăng đi làm mỗi tháng'), 'chi-phi');
  for (const p of all()) assert.ok(p.description.length >= 80, p.slug);
});

test('bài dán từ AI: bỏ khung ```markdown và dòng # tiêu đề ở đầu', () => {
  assert.equal(cleanPasted('```markdown\n# Tiêu đề\n\nMở bài.\n\n## A\n```'), 'Mở bài.\n\n## A\n');
  assert.equal(cleanPasted('TIÊU ĐỀ: Giá xăng tăng\n\nNỘI DUNG:\nMở bài.\n\n## A'), 'Mở bài.\n\n## A\n');
  assert.equal(cleanPasted('Mở bài.\r\n\r\n## A'), 'Mở bài.\n\n## A\n');
  assert.equal(parse(text()).content[0].fields.find((f) => f.name === 'body').type, 'code');
});

test('/huong-dan-ai.md: có khuôn bài, mọi xe, bài đã có; link trong file đều có trang', async () => {
  const { AI_LINKS, aiBrief } = await import('../app/controllers/blog.controller.js');
  const { routes } = await import('../app/routes.js');
  const paths = new Set(routes.map((r) => r.path));
  for (const h of Object.keys(AI_LINKS)) assert.ok(paths.has(h), h);
  const md = aiBrief();
  assert.match(md, /TIÊU ĐỀ:/);
  assert.match(md, /\[CẦN KIỂM TRA\]/);
  for (const p of all()) assert.ok(md.includes(`/blog/${p.slug}`), p.slug);
  assert.match(fs.readFileSync(new URL('../public/_headers', import.meta.url), 'utf8'), /\/huong-dan-ai\.md\n\s+Content-Type: text\/plain; charset=utf-8\n\s+X-Robots-Tag: noindex/);
});
