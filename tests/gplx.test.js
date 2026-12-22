import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ruleFor, makeExam, grade, rng, verdict, describe } from '../app/models/gplx.model.js';

const D = JSON.parse(fs.readFileSync(new URL('../data/thi-bang-lai.json', import.meta.url), 'utf8'));
const byId = Object.fromEntries(D.questions.map((q) => [q.id, q]));

test('dữ liệu: 250 câu đúng số nhóm theo Công văn 2262, 20 câu điểm liệt, mỗi câu 1 đáp án hợp lệ', () => {
  const n = (g) => D.questions.filter((q) => q.group === g).length;
  assert.deepEqual([n('quy-dinh'), n('van-hoa'), n('ky-thuat'), n('bien-bao'), n('sa-hinh')], [100, 10, 15, 90, 35]);
  assert.deepEqual(D.questions.filter((q) => q.liet).map((q) => q.id), [19, 20, 21, 22, 24, 26, 27, 28, 30, 47, 48, 52, 53, 63, 64, 65, 68, 70, 71, 72]);
  for (const q of D.questions) {
    assert.ok(q.opts.length >= 2 && q.opts.length <= 4, `câu ${q.id}`);
    assert.ok(q.ans >= 1 && q.ans <= q.opts.length, `câu ${q.id}`);
    assert.ok(q.q.length > 5 && q.opts.every((o) => o.length > 0), `câu ${q.id}`);
  }
  // Mỗi câu biển báo, sa hình đều có hình
  assert.ok(D.questions.filter((q) => ['bien-bao', 'sa-hinh'].includes(q.group)).every((q) => q.img));
  // Vài đáp án đối chiếu tay với bản PDF gốc
  assert.equal(byId[1].ans, 2);
  assert.equal(byId[562].ans, 2);
  assert.equal(byId[362].ans, 2);
});

test('quy tắc đề theo ngày: đến 28/02/2027 đề 25 câu; từ 01/03/2027 đề 40 câu chưa có cấu trúc → vẫn thi đề 25 câu, báo chờ', () => {
  const a = ruleFor(D.rules, '2026-12-08');
  assert.equal(a.rule.count, 25); assert.equal(a.rule.minutes, 19); assert.equal(a.pending, null);
  assert.deepEqual(a.rule.pass, { A1: 21, A: 23 });
  const b = ruleFor(D.rules, '2027-03-01');
  assert.equal(b.rule.count, 25); assert.equal(b.pending.count, 40); assert.equal(b.pending.pass.A1, 36);
  assert.equal(ruleFor(D.rules, '2027-02-28', D.questions).rule.id, 'tt12');
});

test('từ 01/03/2027 (Thông tư 108): A1, A thi đề 40 câu, 27 phút, đạt 36, không điểm liệt; chương chia theo tỉ lệ bộ 250 câu', () => {
  const { rule, pending } = ruleFor(D.rules, '2027-03-01', D.questions);
  assert.equal(pending, null);
  assert.deepEqual([rule.id, rule.count, rule.minutes, rule.pass.A1, rule.pass.A, rule.liet, rule.provisional], ['tt108', 40, 27, 36, 36, false, true]);
  // 100, 10, 15, 90, 35 câu / 250 × 40 = 16; 1,6; 2,4; 14,4; 5,6 → số dư lớn nhất được làm tròn lên
  assert.deepEqual(rule.structure, [{ group: 'quy-dinh', n: 16 }, { group: 'van-hoa', n: 2 }, { group: 'ky-thuat', n: 2 }, { group: 'bien-bao', n: 14 }, { group: 'sa-hinh', n: 6 }]);
  let lietSeen = 0;
  for (let s = 1; s <= 30; s++) {
    const ids = makeExam(D.questions, rule, rng(s));
    assert.equal(new Set(ids).size, 40);
    const cnt = (g) => ids.filter((id) => byId[id].group === g).length;
    assert.deepEqual(['quy-dinh', 'van-hoa', 'ky-thuat', 'bien-bao', 'sa-hinh'].map(cnt), [16, 2, 2, 14, 6]);
    lietSeen += ids.filter((id) => byId[id].liet).length;
  }
  assert.ok(lietSeen > 0, 'câu điểm liệt cũ vẫn được bốc như câu thường');
  // Chấm: sai câu từng là điểm liệt không còn trượt ngay; cần 36/40
  const ids = makeExam(D.questions, rule, rng(3));
  const right = Object.fromEntries(ids.map((id) => [id, byId[id].ans]));
  const wrong4 = { ...right }; for (const id of ids.slice(0, 4)) wrong4[id] = (byId[id].ans % byId[id].opts.length) + 1;
  const g = grade(ids, wrong4, byId, rule, 'A1');
  assert.deepEqual([g.correct, g.passed, g.lietWrong, g.liet], [36, true, false, false]);
  assert.equal(verdict(g), 'Đúng 36/40 câu.');
  delete wrong4[ids[5]];
  assert.equal(grade(ids, wrong4, byId, rule, 'A').passed, false);
  // Chữ trên trang thi thử
  const t = describe(rule, ['A1', 'A'], 'A1', Object.fromEntries(D.groups.map((x) => [x.id, x.short])), 250);
  assert.equal(t.head, 'Đề 40 câu · 27 phút');
  assert.equal(t.info, 'Hạng A1 đạt khi đúng từ 36/40 câu. Hạng A đạt khi đúng từ 36/40 câu. Đề mới không quy định câu điểm liệt.');
  assert.match(t.struct, /^Số câu từng chương của đề mới chưa được công bố\. Đề thi thử tạm bốc 16 /);
  assert.equal(t.since, 'Theo quy định áp dụng từ 01/03/2027');
});

test('từ 01/03/2027: ô tô, mô tô B1 chưa đủ số liệu mọi hạng → vẫn đề cũ, báo chờ', () => {
  for (const f of ['thi-bang-lai-b.json', 'thi-bang-lai-b1.json']) {
    const X = JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
    const { rule, pending } = ruleFor(X.rules, '2027-03-01', X.questions);
    assert.equal(rule.id, 'tt12', f); assert.equal(pending.id, 'tt108', f); assert.equal(rule.liet, true, f);
  }
});

test('dựng lại web ngày đổi quy định: có ngày 01/03/2027 và ngày của mốc quy định', async () => {
  const { switchDates } = await import('../scripts/doi-ngay.js');
  const d = switchDates();
  assert.ok(d.includes('2027-03-01'));
  assert.ok(d.every((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)));
});

test('bốc đề: 25 câu không trùng, đúng 1 câu điểm liệt và đúng số câu mỗi nhóm', () => {
  const { rule } = ruleFor(D.rules, '2026-12-08');
  for (let s = 1; s <= 50; s++) {
    const ids = makeExam(D.questions, rule, rng(s));
    assert.equal(new Set(ids).size, 25);
    const qs = ids.map((id) => byId[id]);
    assert.equal(qs.filter((q) => q.liet).length, 1);
    const cnt = (g) => qs.filter((q) => q.group === g && !q.liet).length;
    assert.deepEqual([cnt('quy-dinh'), cnt('van-hoa'), cnt('ky-thuat'), cnt('bien-bao'), cnt('sa-hinh')], [8, 1, 1, 8, 6]);
  }
});

test('chấm điểm: đủ điểm nhưng sai câu điểm liệt là không đạt; A cần 23', () => {
  const { rule } = ruleFor(D.rules, '2026-12-08');
  const ids = makeExam(D.questions, rule, rng(7));
  const right = Object.fromEntries(ids.map((id) => [id, byId[id].ans]));
  assert.equal(grade(ids, right, byId, rule, 'A1').passed, true);
  const liet = ids.find((id) => byId[id].liet);
  const badLiet = { ...right, [liet]: (byId[liet].ans % byId[liet].opts.length) + 1 };
  const g = grade(ids, badLiet, byId, rule, 'A1');
  assert.equal(g.correct, 24); assert.equal(g.passed, false); assert.equal(g.lietWrong, true);
  assert.match(verdict(g), /sai câu điểm liệt/);
  const others = ids.filter((id) => !byId[id].liet).slice(0, 3);
  const miss3 = { ...right }; for (const id of others) delete miss3[id];
  assert.equal(grade(ids, miss3, byId, rule, 'A1').passed, true); // 22/25 ≥ 21
  assert.equal(grade(ids, miss3, byId, rule, 'A').passed, false); // 22/25 < 23
});

// ---------- Ô tô hạng B ----------
const DB = JSON.parse(fs.readFileSync(new URL('../data/thi-bang-lai-b.json', import.meta.url), 'utf8'));
const byIdB = Object.fromEntries(DB.questions.map((q) => [q.id, q]));

test('hạng B: đủ 600 câu theo 6 chương của Công văn 2262, 60 câu điểm liệt (Phụ lục 3), trùng đáp án với bộ A1, A', () => {
  const n = (g) => DB.questions.filter((q) => q.group === g).length;
  assert.deepEqual(['quy-dinh', 'van-hoa', 'ky-thuat', 'cau-tao', 'bien-bao', 'sa-hinh'].map(n), [180, 25, 58, 37, 185, 115]);
  assert.deepEqual(DB.questions.map((q) => q.id), Array.from({ length: 600 }, (_, i) => i + 1));
  assert.deepEqual(DB.questions.filter((q) => q.liet).map((q) => q.id), [19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30, 32, 34, 35, 47, 48, 52, 53, 55, 58, 63, 64, 65, 66, 67, 68, 70, 71, 72, 73, 74, 85, 86, 87, 88, 89, 90, 91, 92, 93, 97, 98, 102, 117, 163, 165, 167, 197, 198, 206, 215, 226, 234, 245, 246, 252, 253, 254, 255, 260]);
  for (const q of DB.questions) assert.ok(q.ans >= 1 && q.ans <= q.opts.length && q.opts.length <= 4, `câu ${q.id}`);
  for (const q of D.questions) assert.deepEqual([byIdB[q.id].q, byIdB[q.id].opts, byIdB[q.id].ans], [q.q, q.opts, q.ans], `câu ${q.id}`);
  assert.ok(DB.questions.filter((q) => ['bien-bao', 'sa-hinh'].includes(q.group)).every((q) => q.img));
});

test('hạng B: đến 28/02/2027 đề 30 câu, 20 phút, đạt 27; từ 01/03/2027 đề 50 câu/33 phút/đạt 45 chưa có cấu trúc → vẫn thi đề 30 câu, báo chờ', () => {
  const a = ruleFor(DB.rules, '2026-12-08');
  assert.equal(a.rule.count, 30); assert.equal(a.rule.minutes, 20); assert.equal(a.rule.pass.B, 27); assert.equal(a.pending, null);
  const b = ruleFor(DB.rules, '2027-03-01');
  assert.equal(b.rule.count, 30); assert.equal(b.pending.id, 'tt108');
  assert.deepEqual([b.pending.count, b.pending.minutes, b.pending.pass.B], [50, 33, 45]);
});

test('hạng B bốc đề: 30 câu, 1 điểm liệt, 8/1/1/1/9/9 theo nhóm (không tính câu liệt)', () => {
  const { rule } = ruleFor(DB.rules, '2026-12-08');
  for (let s = 1; s <= 50; s++) {
    const ids = makeExam(DB.questions, rule, rng(s));
    assert.equal(new Set(ids).size, 30);
    const qs = ids.map((id) => byIdB[id]);
    assert.equal(qs.filter((q) => q.liet).length, 1);
    const cnt = (g) => qs.filter((q) => !q.liet && q.group === g).length;
    assert.deepEqual(['quy-dinh', 'van-hoa', 'ky-thuat', 'cau-tao', 'bien-bao', 'sa-hinh'].map(cnt), [8, 1, 1, 1, 9, 9]);
  }
  const ids = makeExam(DB.questions, rule, rng(7));
  const all = Object.fromEntries(ids.map((id) => [id, byIdB[id].ans]));
  assert.equal(grade(ids, all, byIdB, rule, 'B').passed, true);
  const lietId = ids.find((id) => byIdB[id].liet);
  const notLiet = ids.filter((id) => id !== lietId);
  // Sai 3 câu thường: đúng 27 → đạt; sai 4 → trượt; sai riêng câu liệt → trượt
  const wrong = (list) => ({ ...all, ...Object.fromEntries(list.map((id) => [id, byIdB[id].ans === 1 ? 2 : 1])) });
  assert.equal(grade(ids, wrong(notLiet.slice(0, 3)), byIdB, rule, 'B').passed, true);
  assert.equal(grade(ids, wrong(notLiet.slice(0, 4)), byIdB, rule, 'B').passed, false);
  assert.equal(grade(ids, wrong([lietId]), byIdB, rule, 'B').lietWrong, true);
  assert.equal(grade(ids, wrong([lietId]), byIdB, rule, 'B').passed, false);
});

test('mọi hạng ô tô: số câu, phút, điểm đạt, cấu trúc đề theo Thông tư 12/2025 và Công văn 2262', async () => {
  const { forHang } = await import('../app/models/gplx.model.js');
  const { rule } = ruleFor(DB.rules, '2026-12-08');
  const want = { B: [30, 20, 27, [8, 1, 1, 1, 9, 9]], C1: [35, 22, 32, [10, 1, 2, 1, 10, 10]], C: [40, 24, 36, [10, 1, 2, 1, 14, 11]] };
  for (const h of ['D1', 'D2', 'D', 'BE', 'C1E', 'CE', 'D1E', 'D2E', 'DE']) want[h] = [45, 26, 41, [10, 1, 2, 1, 16, 14]];
  for (const [h, [count, minutes, pass, parts]] of Object.entries(want)) {
    const r = forHang(rule, h);
    assert.deepEqual([r.count, r.minutes, r.pass[h]], [count, minutes, pass], h);
    const ids = makeExam(DB.questions, r, rng(7));
    assert.equal(new Set(ids).size, count, h);
    const qs = ids.map((id) => byIdB[id]);
    assert.equal(qs.filter((q) => q.liet).length, 1, h);
    const n = (g) => qs.filter((q) => !q.liet && q.group === g).length;
    assert.deepEqual(['quy-dinh', 'van-hoa', 'ky-thuat', 'cau-tao', 'bien-bao', 'sa-hinh'].map(n), parts, h);
  }
});

test('mô tô B1: 300 câu của Phụ lục II, 30 câu điểm liệt, đề 25 câu/19 phút/đạt 23, không có trang câu riêng', async () => {
  const D1 = JSON.parse(fs.readFileSync(new URL('../data/thi-bang-lai-b1.json', import.meta.url)));
  assert.equal(D1.questions.length, 300);
  assert.equal(D1.questions.filter((q) => q.liet).length, 30);
  const byB = Object.fromEntries(DB.questions.map((q) => [q.id, q]));
  for (const q of D1.questions) { assert.equal(q.q, byB[q.id].q); assert.equal(q.ans, byB[q.id].ans); if (q.liet) assert.ok(byB[q.id].liet, q.id); }
  const { rule } = ruleFor(D1.rules, '2026-12-08');
  assert.deepEqual([rule.count, rule.minutes, rule.pass.B1], [25, 19, 23]);
  for (let s = 1; s <= 30; s++) {
    const ids = makeExam(D1.questions, rule, rng(s));
    assert.equal(new Set(ids).size, 25);
    const qs = ids.map((id) => byB[id]);
    assert.equal(qs.filter((q) => D1.questions.find((x) => x.id === q.id).liet).length, 1);
    assert.equal(qs.filter((q) => ['ky-thuat', 'cau-tao'].includes(q.group) && !D1.questions.find((x) => x.id === q.id).liet).length, 1);
  }
  const { KINDS } = await import('../app/controllers/gplx.controller.js');
  const b1 = KINDS.find((k) => k.key === 'b1');
  assert.equal(b1.questionIds().length, 0);
  const ch = b1.chapter('bien-bao').data.cards;
  assert.ok(ch.every((c) => /^\/thi-bang-lai-(xe-may|o-to)\/cau-\d+$/.test(c.href)));
});

test('thi lại ưu tiên câu chưa gặp: gặp hết bộ câu sau số đề ít nhất có thể, đề vẫn đúng cấu trúc', () => {
  const D1 = JSON.parse(fs.readFileSync(new URL('../data/thi-bang-lai-b1.json', import.meta.url)));
  for (const [bank, hang] of [[D, 'A1'], [DB, 'B'], [D1, 'B1']]) {
    const { rule } = ruleFor(bank.rules, '2026-12-13');
    // Số đề tối thiểu: chương cần nhiều lượt nhất (số câu của chương / số câu chương đó trong một đề)
    const groupOf = (s) => bank.questions.filter((q) => (s.group === 'liet' ? q.liet : [].concat(s.group).includes(q.group) && !q.liet));
    const need = Math.max(...rule.structure.map((s) => Math.ceil(groupOf(s).length / s.n)));
    const seen = new Set(); let n = 0; const r = rng(3);
    while (seen.size < bank.questions.length && n < 1000) {
      const ids = makeExam(bank.questions, rule, r, seen);
      assert.equal(new Set(ids).size, rule.count, `${hang}: đề đủ ${rule.count} câu khác nhau`);
      assert.equal(ids.filter((id) => bank.questions.find((q) => q.id === id).liet).length, 1, `${hang}: đúng 1 câu điểm liệt`);
      ids.forEach((id) => seen.add(id)); n++;
    }
    assert.equal(n, need, `${hang}: gặp hết ${bank.questions.length} câu sau ${need} đề`);
  }
  // Đã gặp hết: vẫn bốc đủ đề như thường
  const { rule } = ruleFor(D.rules, '2026-12-13');
  assert.equal(makeExam(D.questions, rule, rng(1), new Set(D.questions.map((q) => q.id))).length, rule.count);
});

test('trang chương: liệt kê bài blog có link tới chương đó (link ngược), không lấy bài không link', async () => {
  const { KINDS } = await import('../app/controllers/gplx.controller.js');
  const blog = await import('../app/models/blog.model.js');
  const a = KINDS.find((k) => k.key === 'xe-may');
  for (const c of ['bien-bao', 'sa-hinh']) {
    const d = a.chapter(c).data;
    const linked = blog.all().filter((p) => p.html.includes(`href="${d.c.href}"`)).map((p) => `/blog/${p.slug}`);
    assert.ok(d.chapPosts.length <= 3);
    assert.ok(d.chapPosts.every((p) => linked.includes(p.href)), c);
  }
});

test('ô tô từ 01/03/2027: hạng B đổi đề mới (đủ số liệu), hạng khác giữ đề cũ', async () => {
  const { ruleFor, forHang } = await import('../app/models/gplx.model.js');
  const B = JSON.parse(fs.readFileSync(new URL('../data/thi-bang-lai-b.json', import.meta.url), 'utf8'));
  const b = forHang(ruleFor(B.rules, '2027-03-01', B.questions, 'B').rule, 'B');
  assert.equal(b.count, 50); assert.equal(b.minutes, 33); assert.equal(b.pass.B, 45); assert.ok(b.provisional);
  assert.equal(b.structure.reduce((s, x) => s + x.n, 0), 50);
  for (const h of ['C1', 'D', 'CE']) assert.equal(ruleFor(B.rules, '2027-03-01', B.questions, h).rule.id, 'tt12', h);
  // trước ngày đổi: hạng B vẫn đề cũ
  assert.equal(ruleFor(B.rules, '2027-02-28', B.questions, 'B').rule.id, 'tt12');
});
