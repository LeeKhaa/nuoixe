// Thi bằng lái: xe máy A1, A và ô tô hạng B. Mỗi loại có trang tổng quan, thi thử,
// học theo chương, trang từng câu. Câu hỏi lấy nguyên văn bộ 600 câu của Cục CSGT
// (xem scripts/nguon/tach-bo-600.py).
import { site } from '../config.js';
import DA from '../../data/thi-bang-lai.json' with { type: 'json' };
import DB from '../../data/thi-bang-lai-b.json' with { type: 'json' };
import { ruleFor } from '../models/gplx.model.js';
import { vnToday } from '../models/moc.model.js';
import { meta, formatDate } from './shared.js';

const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
// Mô tả trang ≤ 160 ký tự (Google cắt phần dư), cắt ở ranh giới từ
const clip = (t, n = 160) => (t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…`);
const HOME = '/thi-bang-lai-xe-may'; // mục "Thi bằng lái" trên thanh menu

// Mỗi loại bằng: dữ liệu, đường dẫn, cách gọi, khóa lưu tiến độ trên máy
const KIND_CFG = [
  {
    key: 'xe-may', D: DA, base: HOME, hangs: ['A1', 'A'], store: 'motomath:gplx',
    tab: 'Xe máy', tabSub: 'Hạng A1, A', name: 'xe máy A1, A', short: 'A1, A',
    chapters: [['quy-dinh', 'quy-dinh-chung'], ['bien-bao', 'bien-bao'], ['sa-hinh', 'sa-hinh'], ['ky-thuat', 'ky-thuat-lai-xe'], ['van-hoa', 'van-hoa-giao-thong'], ['liet', 'cau-diem-liet']],
  },
  {
    key: 'o-to', D: DB, base: '/thi-bang-lai-o-to', hangs: ['B'], store: 'motomath:gplx-b',
    tab: 'Ô tô', tabSub: 'Hạng B', name: 'ô tô hạng B', short: 'B',
    chapters: [['quy-dinh', 'quy-dinh-chung'], ['bien-bao', 'bien-bao'], ['sa-hinh', 'sa-hinh'], ['ky-thuat', 'ky-thuat-lai-xe'], ['cau-tao', 'cau-tao-sua-chua'], ['van-hoa', 'van-hoa-giao-thong'], ['liet', 'cau-diem-liet']],
  },
];
const KINDS_NAV = KIND_CFG.map((K) => ({ key: K.key, label: K.tab, sub: K.tabSub, href: K.base, count: K.D.questions.length }));

function makeKind(K) {
  const { D, base: BASE } = K;
  const CHAPTERS = K.chapters.map(([id, slug]) => {
    const g = D.groups.find((x) => x.id === id) || { label: 'Câu điểm liệt', short: 'Điểm liệt' };
    const qs = D.questions.filter((q) => (id === 'liet' ? q.liet : q.group === id));
    return { id, slug, label: g.label, short: g.short, ids: qs.map((q) => q.id), count: qs.length, href: `${BASE}/${slug}` };
  });
  const groupShort = Object.fromEntries(D.groups.map((g) => [g.id, g.short]));
  const byId = Object.fromEntries(D.questions.map((q) => [q.id, q]));
  const questionIds = () => D.questions.map((q) => q.id);
  const total = D.questions.length;

  // Thông tin chung cho view: tên loại bằng, hạng, nút chuyển loại, khóa lưu tiến độ
  const k = () => ({
    name: K.name, short: K.short, base: BASE, store: K.store, total,
    lietCount: D.questions.filter((q) => q.liet).length, car: K.key === 'o-to',
    hangs: K.hangs.map((h, i) => ({ h, on: i === 0 })), multi: K.hangs.length > 1, first: K.hangs[0],
    kinds: KINDS_NAV.map((x) => ({ ...x, on: x.key === K.key })),
  });

  function src() {
    const s = D.sources;
    const doc = (d) => ({ ...d, date: d.effective ? formatDate(d.effective) : '' });
    return { bank: doc(s.bank), cv: doc(s.cv), tt12: doc(s.tt12), tt108: doc(s.tt108), updated: formatDate(D.updated) };
  }

  function rulesView() {
    const today = vnToday();
    const { rule, pending } = ruleFor(D.rules, today);
    const next = D.rules.find((r) => r.from && r.from > today);
    // Quy tắc sắp tới: có số liệu (known) hay mới biết ngày áp dụng
    const dated = (r) => (r ? { ...r, fromDate: formatDate(r.from), known: r.count != null, passN: r.pass ? Object.values(r.pass)[0] : null } : null);
    return {
      now: { ...rule, untilDate: rule.until ? formatDate(rule.until) : '', passList: K.hangs.map((h) => ({ h, n: rule.pass[h] })) },
      next: dated(next), pending: dated(pending),
      structureText: rule.structure.map((s) => `${s.n} ${s.group === 'liet' ? 'điểm liệt' : groupShort[s.group].toLowerCase()}`).join(', '),
    };
  }

  // Câu hỏi để hiện trên trang (ý trả lời đánh số 1..4)
  function card(q, { reveal = false } = {}) {
    return {
      id: q.id, q: q.q, liet: !!q.liet, group: groupShort[q.group], ans: q.ans,
      img: q.img ? { ...q.img, src: `/img/thi-bang-lai/c${q.id}.webp` } : null,
      opts: q.opts.map((text, i) => ({ n: i + 1, text, right: reveal && i + 1 === q.ans })),
      ansText: q.opts[q.ans - 1], href: `${BASE}/cau-${q.id}`,
    };
  }

  // Xe máy A1, A là trang "Thi bằng lái"; ô tô B là trang con của nó
  const crumbs = (...more) => [{ name: 'Thi bằng lái', path: HOME }, ...(BASE === HOME ? [] : [{ name: `Ô tô hạng ${K.short}`, path: BASE }]), ...more];

  function hub() {
    const r = rulesView();
    return {
      view: 'pages/gplx-hub',
      data: {
        ...meta({
          title: `Thi bằng lái ${K.name} ${site.year}: thi thử ${total} câu, học theo chương`,
          description: `Thi thử lý thuyết bằng lái ${K.name} như thi thật: đề ${r.now.count} câu, ${r.now.minutes} phút, có câu điểm liệt. Học ${total} câu theo chương, có đáp án và hình minh họa.`,
          path: BASE, current: HOME, crumbs: crumbs(),
        }),
        k: k(), r, chapters: CHAPTERS, total, src: src(),
      },
    };
  }

  function thiThu() {
    const r = rulesView();
    return {
      view: 'pages/gplx-thi',
      data: {
        ...meta({
          title: `Thi thử bằng lái ${K.name} online như thi thật`,
          description: `Đề ngẫu nhiên ${r.now.count} câu đúng cấu trúc đề thi thật (${r.structureText}), đồng hồ ${r.now.minutes} phút, chấm đạt hay không đạt như thi thật.`,
          path: `${BASE}/thi-thu`, current: HOME, crumbs: crumbs({ name: 'Thi thử', path: `${BASE}/thi-thu` }),
        }),
        k: k(), r, src: src(),
        clientJson: json({ rules: D.rules, questions: D.questions, groups: groupShort, hangs: K.hangs, base: BASE }),
      },
    };
  }

  function chapter(slug) {
    const c = CHAPTERS.find((x) => x.slug === slug);
    return {
      view: 'pages/gplx-chuong',
      data: {
        ...meta({
          title: `${c.short}: ${c.count} câu thi bằng lái ${K.name} có đáp án`,
          description: `${c.count} câu ${c.label.toLowerCase()} trong đề thi bằng lái ${K.name}. Bấm chọn để biết đúng sai ngay.`,
          path: c.href, current: HOME, crumbs: crumbs({ name: c.short, path: c.href }),
        }),
        k: k(), c, chapters: CHAPTERS.map((x) => ({ ...x, on: x.slug === slug })),
        cards: c.ids.map((id) => card(byId[id])), src: src(),
      },
    };
  }

  function cau(id) {
    const q = byId[id];
    const all = questionIds();
    const i = all.indexOf(id);
    const c = card(q, { reveal: true });
    const head = `Câu ${id} thi bằng ${K.short}: `; // tiêu đề ≤ 65 ký tự để Google không cắt
    const ch = CHAPTERS.find((x) => x.id === q.group);
    return {
      view: 'pages/gplx-cau',
      data: {
        ...meta({
          title: head + clip(q.q, 65 - head.length),
          description: clip(`Câu ${id} thi bằng lái ${K.short}: ${q.q} Đáp án đúng: ${q.ans}. ${q.opts[q.ans - 1]}`),
          path: c.href, current: HOME, crumbs: crumbs({ name: `Câu ${id}`, path: c.href }),
        }),
        k: k(), c, chapter: { ...ch, pos: ch.ids.indexOf(id) + 1, cur: id },
        prev: i > 0 ? card(byId[all[i - 1]]) : null,
        next: i < all.length - 1 ? card(byId[all[i + 1]]) : null,
        src: src(),
      },
    };
  }

  return { key: K.key, BASE, CHAPTERS, questionIds, hub, thiThu, chapter, cau };
}

export const KINDS = KIND_CFG.map(makeKind);
