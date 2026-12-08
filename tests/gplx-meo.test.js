// Mẹo nhớ và lệ phí thi: không cho phép mẹo sai đáp án hay số tiền lệch nguồn
import { test } from 'node:test';
import assert from 'node:assert/strict';
import MEO from '../data/gplx-meo.json' with { type: 'json' };
import FEE from '../data/le-phi-thi-bang-lai.json' with { type: 'json' };
import DA from '../data/thi-bang-lai.json' with { type: 'json' };
import DB from '../data/thi-bang-lai-b.json' with { type: 'json' };
import { KINDS, lePhi } from '../app/controllers/gplx.controller.js';
import { render } from '../app/core/render.js';

const B = Object.fromEntries(DB.questions.map((q) => [q.id, q]));
const A = Object.fromEntries(DA.questions.map((q) => [q.id, q]));

test('mỗi mẹo nhớ khớp đáp án gốc của từng câu nó dẫn tới', () => {
  const ids = new Set();
  for (const t of MEO.tips) {
    assert.ok(!ids.has(t.id), `trùng id mẹo ${t.id}`); ids.add(t.id);
    assert.ok(t.title && t.text && t.checks.length, t.id);
    for (const c of t.checks) {
      const q = B[c.id];
      assert.ok(q, `${t.id}: không có câu ${c.id}`);
      assert.equal(q.opts[q.ans - 1], c.ans, `${t.id}: câu ${c.id} đáp án khác mẹo`);
      if (c.q) assert.ok(q.q.includes(c.q), `${t.id}: câu ${c.id} không nói "${c.q}"`);
      // Bộ xe máy dùng cùng số câu của bộ 600 câu
      if (A[c.id]) assert.equal(A[c.id].opts[A[c.id].ans - 1], c.ans, `${t.id}: câu ${c.id} (A1, A) khác đáp án`);
    }
  }
});

test('trang mẹo nhớ chỉ dẫn tới câu có trong bộ đề của loại bằng đó', () => {
  for (const K of KINDS) {
    const { data } = K.meoNho();
    assert.ok(data.tips.length >= 5, K.key);
    const ids = new Set(K.questionIds());
    for (const t of data.tips) for (const r of t.refs) assert.ok(ids.has(r.id), `${K.key}: câu ${r.id}`);
  }
});

test('ôn tập và luyện sa hình: đủ câu cho trình duyệt, đúng chế độ', async () => {
  for (const K of KINDS) {
    const sa = K.onTap('sa-hinh');
    const d = JSON.parse(sa.data.clientJson);
    assert.equal(d.mode, 'sa-hinh');
    assert.equal(d.questions.length, K.questionIds().length);
    assert.ok(d.questions.some((q) => q.group === 'sa-hinh'));
    assert.match(sa.data.pageTitle, /sa hình/);
    const html = ((r) => render(r.view, r.data))(K.onTap('sai'));
    assert.match(html, /gplx-on-tap\.js/);
    assert.match(html, /data-v="sai" aria-pressed="true"/);
  }
});

test('lệ phí thi: tổng tiền cộng đúng từ bảng mức thu', async () => {
  const { data } = lePhi();
  const sum = (it) => it.filter((x) => !x.dropped).reduce((a, x) => a + x.vnd, 0);
  assert.equal(sum(FEE.moto.items) + FEE.license.vnd, 245000);
  assert.equal(sum(FEE.oto.items) + FEE.license.vnd, 645000);
  assert.match(data.motoTotal, /245\.000/);
  assert.match(data.otoTotal, /645\.000/);
  const html = ((r) => render(r.view, r.data))(lePhi());
  assert.match(html, /Thông tư 154\/2025\/TT-BTC/);
});
