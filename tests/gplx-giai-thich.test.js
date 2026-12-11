// Giải thích từng câu thi bằng lái: đúng số câu, không rỗng, hiện trên trang câu hỏi
import { test } from 'node:test';
import assert from 'node:assert/strict';
import GT from '../data/gplx-giai-thich.json' with { type: 'json' };
import DA from '../data/thi-bang-lai.json' with { type: 'json' };
import DB from '../data/thi-bang-lai-b.json' with { type: 'json' };
import { KINDS } from '../app/controllers/gplx.controller.js';
import { render } from '../app/core/render.js';

const B = Object.fromEntries(DB.questions.map((q) => [q.id, q]));

test('mỗi giải thích gắn với một câu có thật trong bộ 600 câu, nội dung đủ dài', () => {
  for (const [id, e] of Object.entries(GT.items)) {
    assert.ok(B[id], `không có câu ${id}`);
    assert.ok(e.g && e.g.length >= 60 && e.g.length <= 700, `câu ${id}: độ dài ${e.g?.length}`);
    if (e.l) assert.ok(e.l.length < 120, `câu ${id}: căn cứ quá dài`);
  }
  // Đợt 1: gần đủ 250 câu xe máy A1, A
  const a = DA.questions.filter((q) => GT.items[q.id]).length;
  assert.ok(a >= 240, `mới có ${a} câu xe máy`);
});

test('trang câu hỏi hiện giải thích, căn cứ và câu liên quan cùng chương', async () => {
  for (const K of KINDS) {
    const { view, data } = K.cau(303);
    assert.equal(data.gt.ans, 2);
    assert.match(data.gt.law, /QCVN 41/);
    assert.equal(data.related.length, 4);
    const ids = new Set(K.CHAPTERS.find((c) => c.id === 'bien-bao').ids);
    for (const r of data.related) assert.ok(ids.has(r.id) && r.id !== 303, `${K.key}: câu ${r.id}`);
    const html = await render(view, data);
    assert.match(html, /Vì sao đáp án 2 đúng\?/);
    assert.match(html, /Câu hỏi liên quan/);
  }
  // Câu có mẹo nhớ thì hiện mẹo
  assert.ok(KINDS[1].cau(161).data.tips.length >= 1);
});
