// Thi bằng lái xe máy A1, A: trang tổng quan, thi thử, học theo chương, trang từng câu.
// Câu hỏi lấy nguyên văn bộ 600 câu của Cục CSGT (xem scripts/nguon/tach-bo-600.py).
import D from '../../data/thi-bang-lai.json' with { type: 'json' };
import { ruleFor } from '../models/gplx.model.js';
import { vnToday } from '../models/moc.model.js';
import { meta, formatDate } from './shared.js';

export const BASE = '/thi-bang-lai-xe-may';
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
// Chương học: 5 nhóm của Công văn 2262 + nhóm câu điểm liệt
export const CHAPTERS = [
  { id: 'quy-dinh', slug: 'quy-dinh-chung' },
  { id: 'bien-bao', slug: 'bien-bao' },
  { id: 'sa-hinh', slug: 'sa-hinh' },
  { id: 'ky-thuat', slug: 'ky-thuat-lai-xe' },
  { id: 'van-hoa', slug: 'van-hoa-giao-thong' },
  { id: 'liet', slug: 'cau-diem-liet' },
].map((c) => {
  const g = D.groups.find((x) => x.id === c.id) || { label: 'Câu điểm liệt', short: 'Điểm liệt' };
  const qs = D.questions.filter((q) => (c.id === 'liet' ? q.liet : q.group === c.id));
  return { ...c, label: g.label, short: g.short, ids: qs.map((q) => q.id), count: qs.length, href: `${BASE}/${c.slug}` };
});
const groupShort = Object.fromEntries(D.groups.map((g) => [g.id, g.short]));
const byId = Object.fromEntries(D.questions.map((q) => [q.id, q]));
export const questionIds = () => D.questions.map((q) => q.id);

function src() {
  const s = D.sources;
  const doc = (d) => ({ ...d, date: d.effective ? formatDate(d.effective) : '' });
  return { bank: doc(s.bank), cv: doc(s.cv), tt12: doc(s.tt12), tt108: doc(s.tt108), updated: formatDate(D.updated) };
}

function rulesView() {
  const today = vnToday();
  const { rule, pending } = ruleFor(D.rules, today);
  const next = D.rules.find((r) => r.from && r.from > today);
  return {
    now: { ...rule, untilDate: rule.until ? formatDate(rule.until) : '', passA1: rule.pass.A1, passA: rule.pass.A },
    next: next ? { ...next, fromDate: formatDate(next.from) } : null,
    pending: pending ? { ...pending, fromDate: formatDate(pending.from) } : null,
    structureText: rule.structure.map((s) => `${s.n} ${s.group === 'liet' ? 'điểm liệt' : groupShort[s.group].toLowerCase()}`).join(', '),
  };
}

// Câu hỏi để hiện trên trang (ý trả lời đánh số 1..4)
export function card(q, { reveal = false } = {}) {
  return {
    id: q.id, q: q.q, liet: !!q.liet, group: groupShort[q.group], ans: q.ans,
    img: q.img ? { ...q.img, src: `/img/thi-bang-lai/c${q.id}.webp` } : null,
    opts: q.opts.map((text, i) => ({ n: i + 1, text, right: reveal && i + 1 === q.ans })),
    ansText: q.opts[q.ans - 1], href: `${BASE}/cau-${q.id}`,
  };
}

export function hub() {
  const r = rulesView();
  return {
    view: 'pages/gplx-hub',
    data: {
      ...meta({
        title: 'Thi bằng lái xe máy A1, A 2026: thi thử 250 câu, học theo chương',
        description: `Thi thử lý thuyết bằng lái xe máy A1, A như thi thật: đề ${r.now.count} câu, ${r.now.minutes} phút, có câu điểm liệt. Học ${D.questions.length} câu theo chương, câu hỏi và đáp án lấy nguyên văn bộ 600 câu của Cục Cảnh sát giao thông.`,
        path: BASE, current: BASE,
        crumbs: [{ name: 'Thi bằng lái', path: BASE }],
      }),
      r, chapters: CHAPTERS, total: D.questions.length, src: src(),
    },
  };
}

export function thiThu() {
  const r = rulesView();
  return {
    view: 'pages/gplx-thi',
    data: {
      ...meta({
        title: 'Thi thử bằng lái xe máy A1, A online như thi thật',
        description: `Đề ngẫu nhiên ${r.now.count} câu đúng cấu trúc đề thi thật (${r.structureText}), đồng hồ ${r.now.minutes} phút, chấm đạt hay không đạt theo Thông tư 12/2025/TT-BCA.`,
        path: `${BASE}/thi-thu`, current: BASE,
        crumbs: [{ name: 'Thi bằng lái', path: BASE }, { name: 'Thi thử', path: `${BASE}/thi-thu` }],
      }),
      r, src: src(),
      clientJson: json({ rules: D.rules, questions: D.questions, groups: groupShort }),
    },
  };
}

export function chapter(slug) {
  const c = CHAPTERS.find((x) => x.slug === slug);
  return {
    view: 'pages/gplx-chuong',
    data: {
      ...meta({
        title: `${c.label}: ${c.count} câu thi bằng lái xe máy A1, A có đáp án`,
        description: `${c.count} câu ${c.label.toLowerCase()} trong đề thi bằng lái A1, A. Bấm chọn để biết đúng sai ngay. Câu hỏi, hình, đáp án lấy nguyên văn bộ 600 câu của Cục Cảnh sát giao thông.`,
        path: c.href, current: BASE,
        crumbs: [{ name: 'Thi bằng lái', path: BASE }, { name: c.short, path: c.href }],
      }),
      c, chapters: CHAPTERS.map((x) => ({ ...x, on: x.slug === slug })),
      cards: c.ids.map((id) => card(byId[id])), src: src(),
    },
  };
}

export function cau(id) {
  const q = byId[id];
  const all = questionIds();
  const k = all.indexOf(id);
  const c = card(q, { reveal: true });
  const short = q.q.length > 70 ? `${q.q.slice(0, 68).replace(/\s+\S*$/, '')}…` : q.q;
  return {
    view: 'pages/gplx-cau',
    data: {
      ...meta({
        title: `Câu ${id}: ${short} – đáp án thi bằng lái A1`,
        description: `${q.q} Đáp án đúng: ${q.ans}. ${q.opts[q.ans - 1]} (câu ${id} bộ 600 câu hỏi sát hạch lái xe, dùng cho hạng A1, A).`.slice(0, 300),
        path: c.href, current: BASE,
        crumbs: [{ name: 'Thi bằng lái', path: BASE }, { name: `Câu ${id}`, path: c.href }],
      }),
      c, chapter: (() => { const ch = CHAPTERS.find((x) => x.id === q.group); return { ...ch, pos: ch.ids.indexOf(id) + 1, cur: id }; })(),
      prev: k > 0 ? card(byId[all[k - 1]]) : null,
      next: k < all.length - 1 ? card(byId[all[k + 1]]) : null,
      src: src(),
    },
  };
}
