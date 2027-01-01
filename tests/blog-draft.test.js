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
  // Trang con có thật (route) hợp lệ khi truyền paths; trang không có thì vẫn lỗi
  const paths = new Set(['/thi-bang-lai-xe-may/bien-bao']);
  assert.ok(!checkDraft(draft({ extra: ' [biển báo](/thi-bang-lai-xe-may/bien-bao)' }), { keyword: 'vision hay lead', existing, nums, paths }).some((m) => m.includes('link không hợp lệ')));
  has(checkDraft(draft({ extra: ' [chương lạ](/thi-bang-lai-xe-may/khong-co)' }), { keyword: 'vision hay lead', existing, nums, paths }), 'link không hợp lệ');
  has(checkDraft(draft().replace('summary: "Vision hay Lead ', 'summary: "'), { keyword: 'vision hay lead', existing, nums }), 'sapo (summary) phải chứa');
  has(checkDraft(draft().replace('## Giá mua', 'Đoạn mở bài chen giữa sapo và mục đầu.\n\n## Giá mua'), { keyword: 'vision hay lead', existing, nums }), 'trước mục ## đầu tiên');
  has(checkDraft(draft({ title: 'Nên mua xe tay ga nào cho người đi làm phố?' }), { keyword: 'vision hay lead', existing, nums }), 'title phải chứa');
  has(checkDraft(draft({ title: 'Lãi phẳng và lãi giảm dần: gói nào rẻ hơn với vision hay lead?' }), { keyword: 'vision hay lead', existing, nums }), 'quá giống');
  has(checkDraft(draft({ extra: ' Hai xe chênh nhau vài triệu đồng.' }), { keyword: 'vision hay lead', existing, nums }), 'bằng chữ');
  has(checkDraft(draft({ extra: ' Lead là dòng xe phân khối lớn.' }), { keyword: 'vision hay lead', existing, nums }), 'phân khối lớn');
  has(checkDraft(draft().replace(' và [cách chọn xe máy](/chon-xe-may)', ''), { keyword: 'vision hay lead', existing, nums }), 'link nội bộ tới bài blog');
  has(checkDraft(draft({ extra: '\n\n' + Array(60).fill('Câu thêm cho dài bài.').join(' ').repeat(10) }), { keyword: 'vision hay lead', existing, nums }), 'cần 1000–2000');
  has(checkDraft('không có phần đầu', { nums }), 'YAML');
  const noImg = draft().replace(/^anh:\n(  .*\n)+/m, '').replace(/^!\[.*\]\(anh-\d\)\n/gm, '');
  has(checkDraft(noImg, { keyword: 'vision hay lead', existing, nums }), 'thumbnail');
  // Bố cục ảnh (chủ web 18/12): thumbnail không vào bài, ảnh chỉ trong mục ##, mỗi mục 1 ảnh, alt không "Ảnh minh họa"
  has(checkDraft(draft().replace('(anh-3)', '(anh-1)'), { keyword: 'vision hay lead', existing, nums }), 'thumbnail');
  has(checkDraft(draft().replace('![Honda Vision màu trắng trong cửa hàng xe](anh-2)\n', '').replace('## Giá mua', '![Honda Vision màu trắng trong cửa hàng xe](anh-2)\n\n## Giá mua'), { keyword: 'vision hay lead', existing, nums }), 'trước mục ##');
  has(checkDraft(draft({ extra: '\n\n![Honda Vision màu trắng trong cửa hàng xe](anh-2)' }), { keyword: 'vision hay lead', existing, nums }), 'tối đa 1 ảnh');
  has(checkDraft(draft().replace('alt: "Honda Vision màu đỏ đỗ bên lề đường phố"', 'alt: "Ảnh minh họa Honda Vision màu đỏ"'), { keyword: 'vision hay lead', existing, nums }), 'Ảnh minh họa');
  has(checkDraft(draft().replace(/^summary: .*$/m, 'summary: "Vision rẻ hơn: từ {{vision.gia}}, tiền xăng khoảng {{vision.xang30}} mỗi tháng khi đi 30 km mỗi ngày, Lead rộng cốp hơn và êm hơn."'), { keyword: 'vision hay lead', existing, nums }), 'sapo');
  has(checkDraft(draft({ extra: '\n\n![ảnh lạ](anh-3)' }), { keyword: 'vision hay lead', existing, nums }), 'anh-3');
  has(checkDraft(draft({ extra: ' ![x](https://a.com/b.jpg)' }), { keyword: 'vision hay lead', existing, nums }), 'link ảnh ngoài');
  has(checkDraft(draft().replace('alt: "Honda Vision màu đỏ đỗ bên lề đường phố"', 'alt: "xe"'), { keyword: 'vision hay lead', existing, nums }), 'alt dài');
  // Số hiệu văn bản, năm không bị coi là số tự viết; số tiền thì có
  assert.deepEqual(checkDraft(draft({ extra: ' Theo Nghị định 168/2024/NĐ-CP, Điều 7, áp dụng từ năm 2025.' }), { keyword: 'vision hay lead', existing, nums }), []);
  has(checkDraft(draft({ extra: ' Phạt từ 400.000 đồng.' }), { keyword: 'vision hay lead', existing, nums }), 'số tự viết');
  // Ngày, giờ, số hiệu tiêu chuẩn cũng không phải số liệu (bài tin tức hay có)
  assert.deepEqual(checkDraft(draft({ extra: ' Hạn chót 31/12/2026, cấm từ 18h30 đến 21:00 ngày 17/12, theo QCVN 14:2024/BGTVT.' }), { keyword: 'vision hay lead', existing, nums }), []);
  // Số hiệu công văn phải có tên cơ quan; thiếu thì vẫn bị bắt
  assert.deepEqual(checkDraft(draft({ extra: ' Theo Công văn 20931/BTC-CST ký ngày 22/12/2026.' }), { keyword: 'vision hay lead', existing, nums }), []);
  has(checkDraft(draft({ extra: ' Có công văn 20931 xe.' }), { keyword: 'vision hay lead', existing, nums }), 'số tự viết');
  // Số tổng đài chính thức của hãng viết thẳng được; số lạ và số tiền đứng cạnh vẫn bị bắt
  const goi = (extra) => checkDraft(draft({ extra }), { keyword: 'vision hay lead', existing, nums }).filter((m) => m.includes('số tự viết'));
  assert.deepEqual(goi(' Gọi 1800 8001 hoặc 1800 1588.'), []);
  assert.equal(goi(' Gọi 1800 9999.').length, 1);
  assert.equal(goi(' Gọi 1800 80012.').length, 1);
  assert.match(goi(' Gọi 1800 8001, phí 350.000 đ.')[0], /: 350\.000\./);
  // Số hiệu biển báo cũng vậy, nhưng số tiền đứng cạnh vẫn bị bắt
  assert.deepEqual(checkDraft(draft({ extra: ' Gặp biển W.218 hoặc P.117 thì đi chậm.' }), { keyword: 'vision hay lead', existing, nums }), []);
  has(checkDraft(draft({ extra: ' Bỏ qua biển P.117 bị phạt 450.000 đồng.' }), { keyword: 'vision hay lead', existing, nums }), 'số tự viết');
  has(checkDraft(draft({ extra: ' Hạn chót 31/12, hỗ trợ 450.000 xe.' }), { keyword: 'vision hay lead', existing, nums }), 'số tự viết');
});

test('E-E-A-T: bắt nguồn mơ hồ, giả trải nghiệm, thiếu tên nguồn, số research thiếu ngày', () => {
  const run = (d) => checkDraft(d, { keyword: 'vision hay lead', existing, nums });
  const has = (d, s) => { const errs = run(d); assert.ok(errs.some((e) => e.includes(s)), `${s} ∉ ${errs.join(' | ')}`); };
  for (const x of ['Theo các chuyên gia, nên chọn Vision.', 'Nhiều nghiên cứu cho thấy xe ga tốn xăng hơn.']) has(draft({ extra: ` ${x}` }), 'nguồn mơ hồ');
  for (const x of ['Mình đã chạy thử cả hai xe.', 'Chúng tôi đã khảo sát vài cửa hàng.']) has(draft({ extra: ` ${x}` }), 'tự nhận trải nghiệm');
  has(draft().replace('category:', 'trai_nghiem: "Mình đi Vision."\ncategory:'), 'trai_nghiem');
  has(draft().replaceAll('hãng công bố', 'thông thường'), 'chưa nêu tên nguồn');
  const sl = Object.keys(nums).find((k) => k.startsWith('sl.') && !k.endsWith('.ngay'));
  has(draft({ extra: ` Mức này là {{${sl}}}.` }), 'chưa ghi thời điểm');
  // Câu đúng chuẩn không bị bắt nhầm
  for (const x of [`Mức này là {{${sl}}}, tra ngày {{${sl}.ngay}}.`, 'Báo Hà Tĩnh tháng 8/2025 dẫn các chuyên gia kỹ thuật của hãng.', 'Theo thống kê của Cục CSGT, lỗi này rất phổ biến.', 'Ít ai nhớ xe mình đã chạy bao nhiêu.']) assert.deepEqual(run(draft({ extra: ` ${x}` })), [], x);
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
  assert.match(approve(draft(), '2026-12-07', '2026-12-07T18:43'), /^---\ndate: 2026-12-07T18:43\nreviewed: 2026-12-07\n/);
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
  assert.ok(body.includes('](https://camnangxeviet.com/chi-phi-nuoi-xe'));
  assert.ok(body.includes('Merge pull request'));
});

test('số research (so-lieu-blog.json): bắt buộc nguồn, trích dẫn chứa số, ngày tra', async () => {
  const { validateResearched } = await import('../app/models/blog.numbers.js');
  const ok = { key: 'thay-nhot', value: 120000, unit: 'đ', note: 'giá thay nhớt', checked: '2026-12-06', sources: [{ url: 'https://example.vn/a', quote: 'phí thay nhớt 120.000 đồng' }] };
  assert.deepEqual(validateResearched(ok), []);
  const has = (it, s) => assert.ok(validateResearched(it).some((e) => e.includes(s)), s);
  has({ ...ok, sources: [] }, 'ít nhất 1 nguồn');
  has({ ...ok, sources: [{ url: 'http://example.vn', quote: '120.000' }] }, 'https');
  has({ ...ok, sources: [{ url: 'https://example.vn', quote: 'khoảng 100 nghìn' }] }, 'nguyên văn');
  has({ ...ok, checked: 'hôm nay' }, 'checked');
  has({ ...ok, key: 'Thay Nhớt' }, 'key');
  assert.deepEqual(validateResearched({ ...ok, value: 1.5, unit: '%', sources: [{ url: 'https://x.vn', quote: 'lãi 1,5%/tháng' }] }), []);
});

test('kiem-bai: kiểm file theo dòng keyword, liệt kê khóa', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { checkFile, listKeys } = await import('../scripts/kiem-bai.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-'));
  const f = path.join(dir, 'vision-hay-lead.md');
  fs.writeFileSync(f, draft());
  assert.deepEqual(checkFile(f, { nums, existing }), []);
  fs.writeFileSync(f, draft().replace(/^keyword:.*\n/m, ''));
  assert.ok(checkFile(f, { nums, existing }).some((e) => e.includes('keyword')));
  const keys = listKeys(nums);
  assert.match(keys, /\{\{xang\.gia\}\}/);
  assert.match(keys, /Số research/);
});

test('bài đăng: kiểm tra tiêu đề, mô tả, link, xe trước khi build (báo lỗi tiếng Việt)', async () => {
  const { checkPost } = await import('../app/models/blog.check.js');
  const blog = await import('../app/models/blog.model.js');
  const { routes } = await import('../app/routes.js');
  const paths = new Set(routes.map((r) => r.path));
  for (const p of blog.all()) assert.deepEqual(checkPost(p, { paths }), [], p.slug);
  const ok = { title: 'Tiêu đề bài viết đủ dài để đạt', description: 'x'.repeat(120), html: '<h2 id="a">A</h2><p><a href="/chi-phi-nuoi-xe?xe=vision">a</a> <a href="https://www.petrolimex.com.vn/">b</a></p>', cars: ['vision'] };
  assert.deepEqual(checkPost(ok, { paths }), []);
  const has = (post, s) => assert.ok(checkPost({ ...ok, ...post }, { paths }).some((m) => m.includes(s)), s);
  has({ title: 'Ngắn' }, 'Tiêu đề dài');
  has({ description: 'ngắn' }, 'Mô tả dài');
  has({ html: '<h1>A</h1><h2>B</h2>' }, 'cấp 1');
  has({ html: '<p>không mục</p>' }, 'ít nhất 1 mục');
  has({ html: '<h2>A</h2><a href="/khong-co">x</a>' }, 'không có trên web');
  has({ html: '<h2>A</h2><a href="www.abc.com">x</a>' }, 'không hợp lệ');
  has({ cars: ['xe-bay'] }, 'không có trong danh sách xe');
});

test('checkPost: chặn bài còn chữ [CẦN KIỂM TRA]', async () => {
  const { checkPost } = await import('../app/models/blog.check.js');
  const post = { title: 'Giá xăng tăng thì tốn thêm bao nhiêu', description: 'x'.repeat(100), html: '<h2>A</h2><p>Giá 20.000 đ [CẦN KIỂM TRA]</p>' };
  assert.ok(checkPost(post, { paths: new Set(['/']) }).some((e) => e.includes('CẦN KIỂM TRA')));
});

test('ô số ô tô trong bài: cùng giá, cùng cách tính lăn bánh với trang /o-to', async () => {
  const oto = await import('../app/models/oto.model.js');
  const { lbFrom } = await import('../app/controllers/oto-view.js');
  const { formatVND } = await import('../app/models/so.js');
  const n = numbers();
  for (const [k, slug] of [['morning', 'kia-morning'], ['i10', 'hyundai-grand-i10-hatchback']]) {
    const m = oto.bySlug(slug);
    assert.equal(n[`oto.${k}.lb-hn`], formatVND(lbFrom(m)), slug);
    assert.match(n[`oto.${k}.gia`], /^[\d.,]+ triệu đồng$/);
  }
});

test('ô số tất toán sớm: lãi khỏi trả trừ phí, trả càng muộn lợi càng ít', async () => {
  const { plan } = await import('../app/models/tragop.model.js');
  const { formatVND } = await import('../app/models/so.js');
  const { bySlug } = await import('../app/models/xe.model.js');
  const n = numbers();
  const p = plan({ price: bySlug('air-blade-160').price.min, downPct: 30, months: 24, ratePct: 1.5 });
  const phi = Math.round((p.loan * 5) / 100);
  const loi = (m) => p.interest - p.schedule.slice(0, m).reduce((t, r) => t + r.interest, 0) - phi;
  assert.equal(n['som.phi'], formatVND(phi));
  const so = (v) => Number(v.replace(/\D/g, ''));
  for (const m of [6, 12]) assert.ok(Math.abs(so(n[`som${m}.loi`]) - loi(m)) <= 2, `sau ${m} tháng`); // lịch trả nợ làm tròn từng tháng
  assert.ok(loi(6) > loi(12));
  // Lãi phẳng: 1 triệu × 1,5% × 12 tháng
  assert.equal(n['tt.phang-moi-trieu12'], formatVND(180000));
});
