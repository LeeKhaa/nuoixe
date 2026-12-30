// Giải thích từng câu thi bằng lái: đúng số câu, không rỗng (hiện trên trang: tests/build.test.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import GT from '../data/gplx-giai-thich.json' with { type: 'json' };
import DA from '../data/thi-bang-lai.json' with { type: 'json' };
import DB from '../data/thi-bang-lai-b.json' with { type: 'json' };
import { KINDS } from '../app/controllers/gplx.controller.js';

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

// Số điều theo văn bản hợp nhất 55/VBHN-VPQH của Luật Trật tự, an toàn giao thông đường bộ
const DIEU = {
  2: 'giải thích từ ngữ', 9: 'hành vi bị nghiêm cấm', 11: 'hiệu lệnh|chấp hành', 12: 'tốc độ và khoảng cách', 13: 'làn đường',
  14: 'vượt', 15: 'chuyển hướng xe', 16: 'lùi xe', 17: 'tránh xe đi ngược chiều', 18: 'dừng xe, đỗ xe', 19: 'mở cửa xe',
  20: 'sử dụng đèn', 21: 'còi', 22: 'nơi giao nhau', 23: 'phà', 24: 'đường sắt', 25: 'cao tốc', 26: 'hầm', 27: 'ưu tiên',
  29: 'xe kéo xe', 33: 'mô tô, xe gắn máy', 35: 'điều kiện phương tiện', 53: 'siêu trường', 56: 'điều kiện người điều khiển',
  57: '^giấy phép lái xe', 58: 'điểm của giấy phép', 59: 'tuổi, sức khỏe', 62: 'thu hồi giấy phép', 80: 'hiện trường tai nạn',
};

test('căn cứ Luật TTATGTĐB: số điều khớp tên điều', () => {
  let n = 0;
  for (const [id, { l = '' }] of Object.entries(GT.items)) {
    if (!/^Điều \d.*Luật TTATGTĐB/.test(l)) continue;
    n++;
    const so = [...l.matchAll(/Điều (\d+)/g)].map((m) => m[1]);
    for (const d of so) assert.ok(DIEU[d], `câu ${id}: Điều ${d} chưa có trong bảng tên điều`);
    const ten = l.match(/\((.+)\)/)?.[1];
    if (ten) assert.match(ten, new RegExp(DIEU[so[0]]), `câu ${id}: ${l}`);
  }
  assert.ok(n > 200);
});

test('trang câu hỏi hiện giải thích, căn cứ và câu liên quan cùng chương', async () => {
  for (const K of KINDS) {
    const { data } = K.cau(303);
    assert.equal(data.gt.ans, 2);
    assert.match(data.gt.law, /QCVN 41/);
    assert.equal(data.related.length, 4);
    const ids = new Set(K.CHAPTERS.find((c) => c.id === 'bien-bao').ids);
    for (const r of data.related) assert.ok(ids.has(r.id) && r.id !== 303, `${K.key}: câu ${r.id}`);
  }
  // Câu có mẹo nhớ thì hiện mẹo
  assert.ok(KINDS[1].cau(161).data.tips.length >= 1);
});

test('câu trùng giữa bộ xe máy và ô tô: trang ô tô canonical về trang xe máy, không vào sitemap', async () => {
  const { routes } = await import('../app/routes.js');
  const [A, B] = KINDS;
  const dup = B.cau(303).data;
  assert.match(dup.canonical, /\/thi-bang-lai-xe-may\/cau-303$/);
  assert.equal(dup.shared.href, '/thi-bang-lai-xe-may/cau-303');
  const main = A.cau(303).data;
  assert.match(main.canonical, /\/thi-bang-lai-xe-may\/cau-303$/);
  assert.equal(main.shared.href, '/thi-bang-lai-o-to/cau-303');
  // Câu chỉ có ở bộ ô tô: canonical về chính nó, không có liên kết chéo
  const own = B.cau(599).data;
  assert.match(own.canonical, /\/thi-bang-lai-o-to\/cau-599$/);
  assert.equal(own.shared, null);
  const skip = routes.filter((r) => r.nositemap).map((r) => r.path);
  assert.equal(skip.length, 250);
  assert.ok(skip.every((p) => p.startsWith('/thi-bang-lai-o-to/cau-')));
});
