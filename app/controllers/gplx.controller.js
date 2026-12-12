// Thi bằng lái: xe máy A1, A và ô tô hạng B. Mỗi loại có trang tổng quan, thi thử,
// học theo chương, trang từng câu. Câu hỏi lấy nguyên văn bộ 600 câu của Cục CSGT
// (xem scripts/nguon/tach-bo-600.py).
import fs from 'node:fs';
import { site } from '../config.js';
import DA from '../../data/thi-bang-lai.json' with { type: 'json' };
import DB from '../../data/thi-bang-lai-b.json' with { type: 'json' };
import MEO from '../../data/gplx-meo.json' with { type: 'json' };
import GT from '../../data/gplx-giai-thich.json' with { type: 'json' };
import FEE from '../../data/le-phi-thi-bang-lai.json' with { type: 'json' };
import { ruleFor } from '../models/gplx.model.js';
import { vnToday } from '../models/moc.model.js';
import { meta, formatDate } from './shared.js';
import * as blog from '../models/blog.model.js';
import * as cum from '../models/cum.model.js';

const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
// Mô tả trang ≤ 160 ký tự (Google cắt phần dư), cắt ở ranh giới từ
const clip = (t, n = 160) => (t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…`);
const HOME = '/thi-bang-lai-xe-may'; // mục "Thi bằng lái" trên thanh menu

// Câu liên quan: cùng chương, nhiều từ chung nhất trong câu hỏi và đáp án đúng (bỏ từ quá phổ biến).
// Tính một lần cho mỗi bộ đề; chỉ dùng để gợi ý đọc tiếp và liên kết nội bộ.
const STOP = new Set('là của và các có được không phải khi trong nào dưới đây đi như thế nào đúng người xe giao thông đường bộ tham gia điều khiển phương tiện biển này những hay hoặc với cho theo trên để thì một hai ba ý câu hiệu quy tắc'.split(' '));
const words = (t) => new Set(t.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)));
function relatedMap(questions) {
  const bag = questions.map((q) => ({ q, w: words(`${q.q} ${q.opts[q.ans - 1]}`) }));
  const out = {};
  for (const a of bag) {
    out[a.q.id] = bag
      .filter((b) => b.q.id !== a.q.id && b.q.group === a.q.group)
      .map((b) => ({ id: b.q.id, s: [...a.w].filter((x) => b.w.has(x)).length - Math.abs(a.q.id - b.q.id) / 1000 }))
      .sort((x, y) => y.s - x.s).slice(0, 4).map((x) => x.id);
  }
  return out;
}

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
// 250 câu xe máy nằm nguyên văn trong bộ 600 câu ô tô (cùng số câu). Bản gốc là trang xe máy:
// trang ô tô của các câu này đặt canonical về trang xe máy và không đưa vào sitemap.
const SHARED = new Set(DA.questions.map((q) => q.id));
const altHref = (id, key) => `${KIND_CFG.find((x) => x.key !== key).base}/cau-${id}`;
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
  const isMain = BASE === HOME;
  // Câu này có trang gốc ở loại bằng khác (trùng nội dung) → canonical về đó
  const dupOf = (id) => (!isMain && SHARED.has(id) ? altHref(id, K.key) : null);
  const RELATED = relatedMap(D.questions);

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
        k: k(), r, chapters: CHAPTERS, total, src: src(), extra: moreLinks(),
        // Cụm "Thi bằng lái": bài blog có `cum: thi-bang-lai` + link sang cẩm nang luật xe
        hubPosts: blog.all().filter((p) => p.hub.slug === 'thi-bang-lai').map(blog.card),
        luatHub: cum.bySlug('luat-xe-may') && { href: cum.bySlug('luat-xe-may').path, title: cum.bySlug('luat-xe-may').h1 },
      },
    };
  }

  // Ôn tập và tra cứu thêm (trang tổng quan)
  function moreLinks() {
    const sa = CHAPTERS.find((c) => c.id === 'sa-hinh');
    return [
      { href: `${BASE}/on-tap`, label: 'Ôn câu làm sai', sub: 'Và câu chưa học', wrong: true },
      { href: `${BASE}/luyen-sa-hinh`, label: 'Luyện sa hình', sub: `${sa.count} câu, xáo ngẫu nhiên` },
      { href: `${BASE}/meo-nho`, label: 'Mẹo nhớ', sub: `${tips().length} mẹo khớp đáp án` },
      { href: '/le-phi-thi-bang-lai', label: 'Lệ phí thi', sub: 'Phí sát hạch, cấp bằng' },
    ];
  }

  // Hình câu hỏi cần lưu để thi khi mất mạng: số hình và dung lượng (đọc từ public/img/thi-bang-lai)
  function offline() {
    const ids = D.questions.filter((q) => q.img).map((q) => q.id);
    const bytes = ids.reduce((a, id) => { try { return a + fs.statSync(new URL(`../../public/img/thi-bang-lai/c${id}.webp`, import.meta.url)).size; } catch { return a; } }, 0);
    return { images: ids.length, mb: (Math.max(bytes, 1e5) / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) };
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
        k: k(), r, src: src(), off: offline(),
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

  // Giải thích riêng của câu (data/gplx-giai-thich.json); chưa có thì trang không hiện mục này
  function explain(q) {
    const e = GT.items[q.id];
    if (!e) return null;
    return { text: e.g, law: e.l || '', ans: q.ans };
  }

  function cau(id) {
    const q = byId[id];
    const all = questionIds();
    const i = all.indexOf(id);
    const c = card(q, { reveal: true });
    const head = `Câu ${id} thi bằng ${K.short}: `; // tiêu đề ≤ 60 ký tự để Google không cắt
    const ch = CHAPTERS.find((x) => x.id === q.group);
    return {
      view: 'pages/gplx-cau',
      data: {
        ...meta({
          title: head + clip(q.q, 60 - head.length),
          description: clip(`Câu ${id} thi bằng lái ${K.short}: ${q.q} Đáp án đúng: ${q.ans}. ${q.opts[q.ans - 1]}`),
          path: c.href, current: HOME, crumbs: crumbs({ name: `Câu ${id}`, path: c.href }),
          canonical: dupOf(id) || undefined,
        }),
        // Câu dùng chung hai bộ đề: dẫn qua lại giữa trang xe máy và trang ô tô
        shared: SHARED.has(id) ? { href: altHref(id, K.key), name: isMain ? 'ô tô hạng B (600 câu)' : 'xe máy A1, A (250 câu)' } : null,
        k: k(), c, chapter: { ...ch, pos: ch.ids.indexOf(id) + 1, cur: id },
        gt: explain(q), related: RELATED[id].map((rid) => ({ id: rid, q: clip(byId[rid].q, 110), href: `${BASE}/cau-${rid}` })),
        tips: MEO.tips.filter((t) => t.checks.some((x) => x.id === id)).map((t) => ({ title: t.title, text: t.text })),
        prev: i > 0 ? card(byId[all[i - 1]]) : null,
        next: i < all.length - 1 ? card(byId[all[i + 1]]) : null,
        src: src(),
      },
    };
  }

  // Mẹo nhớ: chỉ mẹo có câu trong bộ đề của loại bằng này; mỗi mẹo dẫn tới câu gốc
  function tips() {
    return MEO.tips.map((t) => ({ ...t, refs: t.checks.filter((c) => byId[c.id]).map((c) => ({ id: c.id, href: `${BASE}/cau-${c.id}` })) }))
      .filter((t) => t.refs.length);
  }

  function meoNho() {
    const list = tips();
    return {
      view: 'pages/gplx-meo',
      data: {
        ...meta({
          title: `${list.length} mẹo nhớ thi bằng lái ${K.short} khớp đáp án`,
          description: `Mẹo nhớ nhanh khi thi lý thuyết bằng lái ${K.name}: khoảng cách, tốc độ, độ tuổi, xe ưu tiên... Mỗi mẹo dẫn tới câu hỏi gốc để đối chiếu đáp án.`,
          path: `${BASE}/meo-nho`, current: HOME, crumbs: crumbs({ name: 'Mẹo nhớ', path: `${BASE}/meo-nho` }),
        }),
        k: k(), tips: list, src: src(),
      },
    };
  }

  // Ôn tập từng câu: câu làm sai, câu chưa làm, sa hình, điểm liệt (lấy tiến độ trên máy người dùng)
  const MODES = [
    { v: 'sai', label: 'Câu làm sai' }, { v: 'chua-lam', label: 'Câu chưa làm' },
    { v: 'sa-hinh', label: 'Sa hình' }, { v: 'liet', label: 'Điểm liệt' },
  ];
  function onTap(mode = 'sai') {
    const sa = CHAPTERS.find((c) => c.id === 'sa-hinh');
    const isSa = mode === 'sa-hinh';
    const path = isSa ? `${BASE}/luyen-sa-hinh` : `${BASE}/on-tap`;
    const name = isSa ? 'Luyện sa hình' : 'Ôn tập';
    return {
      view: 'pages/gplx-on-tap',
      data: {
        ...meta({
          title: isSa ? `Luyện ${sa.count} câu sa hình thi bằng lái ${K.short}` : `Ôn câu làm sai, câu chưa học thi bằng lái ${K.short}`,
          description: isSa
            ? `Luyện ${sa.count} câu sa hình (tình huống giao thông có hình) trong bộ đề thi bằng lái ${K.name}: làm từng câu, biết đúng sai ngay, thứ tự ngẫu nhiên.`
            : `Ôn lại câu đã làm sai và câu chưa học trong ${total} câu thi bằng lái ${K.name}. Tiến độ lưu trên máy của bạn, không cần đăng ký.`,
          path, current: HOME, crumbs: crumbs({ name, path }),
        }),
        // Trang ôn tập chỉ có khung (câu hỏi do JS lấy theo tiến độ trên máy), trùng ý định với trang chương Sa hình → không index, vẫn theo link.
        toolOnly: true,
        k: k(), h1: isSa ? `Luyện sa hình: ${sa.count} câu` : 'Ôn câu sai và câu chưa học',
        modes: MODES.map((m) => ({ ...m, on: m.v === mode })), src: src(),
        clientJson: json({ mode, base: BASE, questions: D.questions.map(({ id, group, q, opts, ans, liet, img }) => ({ id, group, q, opts, ans, liet, img })), groups: groupShort }),
      },
    };
  }

  return { key: K.key, BASE, CHAPTERS, questionIds, dupOf, hub, thiThu, chapter, cau, meoNho, onTap };
}

export const KINDS = KIND_CFG.map(makeKind);

// Lệ phí thi bằng lái: phí sát hạch + lệ phí cấp bằng (Thông tư 154/2025/TT-BTC)
const vnd = (n) => `${n.toLocaleString('vi-VN')} đ`;
export function lePhi() {
  const row = (x) => ({ ...x, money: vnd(x.vnd) });
  const sum = (items) => items.filter((x) => !x.dropped).reduce((a, x) => a + x.vnd, 0);
  const motoTotal = sum(FEE.moto.items) + FEE.license.vnd;
  const otoTotal = sum(FEE.oto.items) + FEE.license.vnd;
  const s = FEE.source;
  const tt108 = DB.sources.tt108;
  return {
    view: 'pages/le-phi-thi',
    data: {
      ...meta({
        title: `Lệ phí thi bằng lái xe máy, ô tô ${site.year}`,
        description: `Thi bằng lái xe máy A1, A hết ${vnd(motoTotal)}, ô tô hạng B hết ${vnd(otoTotal)} gồm phí sát hạch và lệ phí cấp bằng, theo ${s.name}.`,
        path: '/le-phi-thi-bang-lai', current: HOME,
        crumbs: [{ name: 'Thi bằng lái', path: HOME }, { name: 'Lệ phí thi', path: '/le-phi-thi-bang-lai' }],
      }),
      moto: { ...FEE.moto, items: FEE.moto.items.map(row) }, oto: { ...FEE.oto, items: FEE.oto.items.map(row) },
      license: row(FEE.license), motoTotal: vnd(motoTotal), otoTotal: vnd(otoTotal), noRefund: FEE.noRefund,
      fs: { ...s, signedDate: formatDate(s.signed), effectiveDate: formatDate(s.effective) },
      tt108: { ...tt108, date: formatDate(tt108.effective) }, updated: formatDate(FEE.updated),
      kinds: KIND_CFG.map((K) => ({ label: `Thi thử ${K.tab.toLowerCase()} ${K.tabSub.replace('Hạng ', 'hạng ')}`, href: `${K.base}/thi-thu` })),
    },
  };
}
