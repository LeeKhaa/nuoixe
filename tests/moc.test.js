import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, relevant, articleText, quoteHasDate, check, merge, corroborated, sameMilestone, parseJson } from '../scripts/cap-nhat-moc.js';
import * as moc from '../app/models/moc.model.js';

const TODAY = '2026-12-06';

test('mốc: đọc RSS và lọc tin có xe + quy định', () => {
  const xml = `<rss><channel><item><title><![CDATA[Từ 1/1/2027 tăng lệ phí biển số xe máy]]></title><link>https://vnexpress.net/a-1.html</link><description>Thông tư mới quy định lệ phí</description></item>
  <item><title>Honda ra mắt xe mới</title><link>https://vnexpress.net/b.html</link><description>giá từ 30 triệu</description></item></channel></rss>`;
  const items = parseFeed(xml);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Từ 1/1/2027 tăng lệ phí biển số xe máy');
  assert.deepEqual(items.map(relevant), [true, false]);
  assert.match(articleText('<script>x</script><p>Đoạn văn đủ dài để được giữ lại trong bài báo này.</p><p>ngắn</p>'), /^Đoạn văn đủ dài/);
});

test('mốc: câu trích phải chứa đúng ngày hiệu lực', () => {
  assert.ok(quoteHasDate('Quy định có hiệu lực từ ngày 1/7/2027.', '2027-07-01'));
  assert.ok(quoteHasDate('áp dụng từ ngày 01-07-2027', '2027-07-01'));
  assert.ok(quoteHasDate('kể từ ngày 1 tháng 7 năm 2027', '2027-07-01'));
  assert.ok(quoteHasDate('Từ năm 2028, xe không đạt chuẩn bị cấm', '2028-01-01'));
  assert.ok(!quoteHasDate('áp dụng từ 1/8/2027', '2027-07-01'));
  assert.ok(!quoteHasDate('từ ngày 11/7/2027', '2027-07-01'));
  assert.ok(!quoteHasDate('từ năm 2028', '2028-07-01'));
});

test('mốc: kết quả AI phải bám bài báo', () => {
  const text = 'Bộ Tài chính ban hành thông tư. Thông tư có hiệu lực từ ngày 1/7/2027, lệ phí biển số xe máy tăng.';
  const ok = { relevant: true, date: '2027-07-01', title: 'Tăng lệ phí biển số xe máy', desc: 'Lệ phí biển số xe máy tăng theo thông tư mới.', quote: 'Thông tư có hiệu lực từ ngày 1/7/2027, lệ phí biển số xe máy tăng.' };
  assert.deepEqual(check(ok, text, TODAY), []);
  assert.match(check({ ...ok, quote: 'Thông tư có hiệu lực từ ngày 1/7/2027.' }, text, TODAY).join(), /nguyên văn/);
  assert.match(check({ ...ok, date: '2027-08-01' }, text, TODAY).join(), /không chứa ngày/);
  assert.match(check({ ...ok, date: '2040-01-01' }, text, TODAY).join(), /quá xa/);
  assert.match(check({ relevant: false }, text, TODAY).join(), /không phải/);
  assert.deepEqual(parseJson('```json\n{"relevant": false}\n```'), { relevant: false });
});

test('mốc: chỉ đăng khi có 2 báo khác nhau hoặc nguồn .gov.vn; gộp nguồn vào mốc đã có', () => {
  const data = { items: [{ date: '2026-06-01', title: 'Xăng E10 bán trên toàn quốc', desc: 'x', sources: [{ name: 'VOH', url: 'https://voh.com.vn/a' }], reviewed: TODAY }] };
  const cand = { pending: [], seen: [], blocked: [] };
  const f = { date: '2027-07-01', title: 'Tăng lệ phí biển số xe máy', desc: 'd', quote: 'q' };
  assert.equal(merge({ ...f, url: 'https://vnexpress.net/1.html' }, data, cand, TODAY).published.length, 0);
  assert.equal(merge({ ...f, url: 'https://vnexpress.net/2.html' }, data, cand, TODAY).published.length, 0, 'cùng báo không tính là 2 nguồn');
  assert.equal(cand.pending.length, 1);
  const r = merge({ ...f, title: 'Lệ phí biển số xe máy tăng từ 1/7', url: 'https://tuoitre.vn/3.htm' }, data, cand, TODAY);
  assert.equal(r.published.length, 1);
  assert.equal(cand.pending.length, 0);
  const item = data.items.find((m) => m.auto);
  assert.deepEqual(item.sources.map((s) => s.name), ['VnExpress', 'Tuổi Trẻ']);
  assert.deepEqual(moc.validate(data), []);
  merge({ date: '2026-06-01', title: 'Xăng E10 chính thức bán trên toàn quốc', desc: 'x', quote: 'q', url: 'https://dantri.com.vn/e10.htm' }, data, cand, TODAY);
  assert.equal(data.items[0].sources.length, 2, 'thêm nguồn cho mốc đã có');
  assert.ok(corroborated([{ url: 'https://moit.gov.vn/x' }]));
  assert.ok(!sameMilestone({ date: '2027-07-01', title: 'Tăng lệ phí biển số' }, { date: '2027-07-02', title: 'Tăng lệ phí biển số' }));
});

test('mốc: mốc tự đăng chỉ 1 báo thì không hợp lệ; trang chủ chỉ hiện mốc gần', () => {
  const one = { date: '2027-07-01', title: 'a', desc: 'b', sources: [{ name: 'x', url: 'https://vnexpress.net/1' }], auto: true, checked: TODAY };
  assert.match(moc.validate({ items: [one] }).join(), /2 báo/);
  const old = { ...one, date: '2025-01-01' };
  assert.deepEqual(moc.list(TODAY, { items: [old, one] }).map((m) => m.date), ['2027-07-01']);
});
