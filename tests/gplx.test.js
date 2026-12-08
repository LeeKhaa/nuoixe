import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ruleFor, makeExam, grade, rng, verdict } from '../app/models/gplx.model.js';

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
