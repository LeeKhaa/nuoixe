import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDraft } from '../app/models/blog.check.js';
import { numbers } from '../app/models/blog.numbers.js';
import { compose, parseCsv, prompt, pickTopic, prBody } from '../scripts/viet-nhap.js';
import { approve } from '../scripts/duyet-bai.js';
import { draft } from './fixtures/nhap-mau.js';

const nums = numbers();
const existing = [{ slug: 'lai-phang-va-lai-giam-dan', title: 'Lãi phẳng và lãi giảm dần: gói nào rẻ hơn?' }];
test('bài nháp đạt chuẩn qua kiểm tra', () => {
  assert.deepEqual(checkDraft(draft(), { keyword: 'vision hay lead', existing, nums }), []);
});

test('bắt số AI tự viết, khóa lạ, link ngoài, thiếu từ khóa, trùng bài', () => {
  const has = (errs, s) => assert.ok(errs.some((e) => e.includes(s)), `${s} ∉ ${errs.join(' | ')}`);
  has(checkDraft(draft({ extra: ' Giá thật khoảng 350.000 đ.' }), { keyword: 'vision hay lead', existing, nums }), 'số tự viết');
  has(checkDraft(draft({ extra: ' {{vision.gia-ao}}' }), { keyword: 'vision hay lead', existing, nums }), 'không tồn tại');
  has(checkDraft(draft({ extra: ' [nguồn](https://vi.wikipedia.org)' }), { keyword: 'vision hay lead', existing, nums }), 'link không hợp lệ');
  has(checkDraft(draft({ extra: ' [xe lạ](/xe/xe-bay)' }), { keyword: 'vision hay lead', existing, nums }), 'link không hợp lệ');
  has(checkDraft(draft({ title: 'Nên mua xe tay ga nào cho người đi làm phố?' }), { keyword: 'vision hay lead', existing, nums }), 'title phải chứa');
  has(checkDraft(draft({ title: 'Lãi phẳng và lãi giảm dần: gói nào rẻ hơn với vision hay lead?' }), { keyword: 'vision hay lead', existing, nums }), 'quá giống');
  has(checkDraft(draft({ extra: ' Hai xe chênh nhau vài triệu đồng.' }), { keyword: 'vision hay lead', existing, nums }), 'bằng chữ');
  has(checkDraft(draft({ extra: ' Lead là dòng xe phân khối lớn.' }), { keyword: 'vision hay lead', existing, nums }), 'phân khối lớn');
  has(checkDraft('không có phần đầu', { nums }), 'YAML');
});

test('viết nháp: AI sai thì được báo lỗi để sửa, code tự gắn nháp + ngày', async () => {
  const topic = { tu_khoa: 'vision hay lead', chu_de: 'Vision hay Lead', chuyen_muc: 'chon-xe', xe: 'vision lead-125', cong_cu: '/chi-phi-nuoi-xe' };
  const strip = (s) => s.replace(/^date:.*\ndraft:.*\nkeyword:.*\n/m, '');
  const replies = [draft({ extra: ' Tiết kiệm 99.000 đ.' }), '```markdown\n' + strip(draft()).replace('---\n', '---\ndraft: false\n') + '\n```'];
  const seen = [];
  const writeFn = async (env, { messages }) => { seen.push(messages.map((m) => m.content).join('\n')); return { text: replies.shift(), provider: 'gia', errors: [] }; };
  const { md } = await compose(topic, { nums, existing, writeFn, log: () => {} });
  assert.match(md, /^---\ndate: \d{4}-\d{2}-\d{2}\ndraft: true\nkeyword: "vision hay lead"\n/);
  assert.ok(!md.includes('draft: false'));
  assert.ok(seen[1].includes('99.000'), 'lần 2 gửi lại lỗi cho AI');
  await assert.rejects(compose(topic, { nums, existing, log: () => {}, writeFn: async () => ({ text: 'bài hỏng', provider: 'gia', errors: [] }) }), /chưa đạt/);
  assert.ok(prompt(topic, nums, existing).includes('{{vision.xang30}}'));
  assert.throws(() => prompt({ ...topic, xe: 'xe-bay' }, nums, existing), /không có/);
});

test('đọc danh sách chủ đề CSV (ô có dấu phẩy)', () => {
  assert.deepEqual(parseCsv('a,b,c\nx,"có, phẩy",\n'), [['a', 'b', 'c'], ['x', 'có, phẩy', '']]);
});

test('merge bài nháp → ghi ngày duyệt, bỏ draft', () => {
  const out = approve(draft(), '2026-12-07');
  assert.match(out, /^---\ndate: 2026-12-06\nreviewed: 2026-12-07\n/);
  assert.ok(!out.includes('draft: true'));
  assert.equal(approve(out, '2026-12-08'), null); // đã duyệt rồi thì bỏ qua
});

test('chọn chủ đề: bỏ chủ đề đã có bài, đang chờ duyệt hoặc đánh dấu bỏ', () => {
  const csv = 'tu_khoa,chu_de,chuyen_muc,xe,cong_cu,trang_thai\nlai phang va lai giam dan,a,tra-gop,,/tra-gop-xe-may,\nvision hay lead,b,chon-xe,vision,/chi-phi-nuoi-xe,\nxe so,c,chon-xe,,/chi-phi-nuoi-xe,bo\nwinner x,d,chon-xe,winner-x,/chi-phi-nuoi-xe,\n';
  assert.equal(pickTopic({}, { csv, existing }).tu_khoa, 'vision hay lead');
  assert.equal(pickTopic({ 'bo-qua': 'vision-hay-lead' }, { csv, existing }).tu_khoa, 'winner x');
  assert.throws(() => pickTopic({ 'bo-qua': 'vision-hay-lead winner-x' }, { csv, existing }), /Hết chủ đề/);
  assert.equal(pickTopic({ 'tu-khoa': 'sh mode' }, { csv, existing }).chuyen_muc, 'chon-xe');
});

test('nội dung Pull Request: bản đọc thử đã điền số, link tuyệt đối', () => {
  const body = prBody(draft(), 'vision-hay-lead', { tu_khoa: 'vision hay lead', chuyen_muc: 'chon-xe' }, 'gemini', nums);
  assert.ok(!/\{\{[\w.-]+\}\}/.test(body), 'còn ô số chưa điền');
  assert.ok(body.includes(nums['vision.xang30']));
  assert.ok(body.includes('](https://nuoixe.dieuphoixe.workers.dev/chi-phi-nuoi-xe'));
  assert.ok(body.includes('Merge pull request'));
});
