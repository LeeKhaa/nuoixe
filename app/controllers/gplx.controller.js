// Thi bằng lái: xe máy A1, A; mô tô B1; ô tô B, C1, C, D1, D2, D, BE, C1E, CE, D1E, D2E, DE. Mỗi loại có trang tổng quan, thi thử,
// học theo chương, trang từng câu. Câu hỏi lấy nguyên văn bộ 600 câu của Cục CSGT
// (xem scripts/nguon/tach-bo-600.py).
import fs from 'node:fs';
import { site } from '../config.js';
import DA from '../../data/thi-bang-lai.json' with { type: 'json' };
import DB from '../../data/thi-bang-lai-b.json' with { type: 'json' };
import DB1 from '../../data/thi-bang-lai-b1.json' with { type: 'json' };
import MEO from '../../data/gplx-meo.json' with { type: 'json' };
import GT from '../../data/gplx-giai-thich.json' with { type: 'json' };
import FEE from '../../data/le-phi-thi-bang-lai.json' with { type: 'json' };
import { ruleFor, forHang, describe, soLieuHang } from '../models/gplx.model.js';
import { vnToday } from '../models/moc.model.js';
import { meta, formatDate, clip, fitDesc, organizationLd } from './shared.js';
import * as blog from '../models/blog.model.js';
import * as cum from '../models/cum.model.js';

const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
// Mô tả trang ≤ 160 ký tự (Google cắt phần dư), cắt ở ranh giới từ
const HOME = '/thi-bang-lai-xe-may'; // trang gốc của các câu trùng (bộ 250 câu xe máy)
export const LANDING = '/thi-bang-lai'; // mục "Thi bằng lái" trên thanh menu: trang chọn hạng bằng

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
    tab: 'Xe máy', tabSub: 'Hạng A1, A', noun: 'xe máy', bankName: 'xe máy', name: 'xe máy A1, A', short: 'A1, A',
    chapters: [['quy-dinh', 'quy-dinh-chung'], ['bien-bao', 'bien-bao'], ['sa-hinh', 'sa-hinh'], ['ky-thuat', 'ky-thuat-lai-xe'], ['van-hoa', 'van-hoa-giao-thong'], ['liet', 'cau-diem-liet']],
  },
  {
    key: 'o-to', D: DB, base: '/thi-bang-lai-o-to', hangs: ['B', 'C1', 'C', 'D1', 'D2', 'D', 'BE', 'C1E', 'CE', 'D1E', 'D2E', 'DE'], store: 'motomath:gplx-b',
    tab: 'Ô tô', tabSub: 'Hạng B, C, D, E', noun: 'ô tô', bankName: 'ô tô', name: 'ô tô hạng B', short: 'B', all: 'ô tô hạng B, C, D, E',
    chapters: [['quy-dinh', 'quy-dinh-chung'], ['bien-bao', 'bien-bao'], ['sa-hinh', 'sa-hinh'], ['ky-thuat', 'ky-thuat-lai-xe'], ['cau-tao', 'cau-tao-sua-chua'], ['van-hoa', 'van-hoa-giao-thong'], ['liet', 'cau-diem-liet']],
  },
  {
    // Mô tô B1: 300 câu chọn từ bộ 600 (Phụ lục II Công văn 2262). Câu nào cũng đã có trang riêng ở xe máy hoặc ô tô,
    // nên loại này không làm trang từng câu: link câu dẫn về trang gốc.
    key: 'b1', D: DB1, base: '/thi-bang-lai-mo-to-b1', hangs: ['B1'], store: 'motomath:gplx-b1', noCau: true,
    tab: 'Mô tô B1', tabSub: 'Hạng B1', noun: 'mô tô', bankName: 'mô tô B1', name: 'mô tô hạng B1', short: 'B1',
    chapters: [['quy-dinh', 'quy-dinh-chung'], ['bien-bao', 'bien-bao'], ['sa-hinh', 'sa-hinh'], ['ky-thuat', 'ky-thuat-lai-xe'], ['cau-tao', 'cau-tao-sua-chua'], ['van-hoa', 'van-hoa-giao-thong'], ['liet', 'cau-diem-liet']],
  },
];
// 250 câu xe máy nằm nguyên văn trong bộ 600 câu ô tô (cùng số câu). Bản gốc là trang xe máy:
// trang ô tô của các câu này đặt canonical về trang xe máy và không đưa vào sitemap.
const SHARED = new Set(DA.questions.map((q) => q.id));
const baseOf = (key) => KIND_CFG.find((x) => x.key === key).base;
const altHref = (id, key) => `${baseOf(key === 'xe-may' ? 'o-to' : 'xe-may')}/cau-${id}`;
// Trang gốc của một câu: xe máy nếu câu thuộc bộ 250, không thì ô tô
const homeHref = (id) => `${baseOf(SHARED.has(id) ? 'xe-may' : 'o-to')}/cau-${id}`;
// Thứ tự trên thanh chọn loại bằng: xe máy, mô tô B1, ô tô
const NAV_ORDER = ['xe-may', 'b1', 'o-to'];
// Trang ôn tập từng hạng: hạng đầu ở trang gốc của loại bằng (giữ địa chỉ cũ), hạng khác thêm /hang-x
export const hangPath = (K, h) => (h === K.hangs[0] ? K.base : `${K.base}/hang-${h.toLowerCase()}`);
// Trang tất cả câu hỏi của một bộ đề: /thi-bang-lai-o-to/600-cau
export const bankPath = (K) => `${K.base}/${K.D.questions.length}-cau`;
// Mọi hạng của mọi loại bằng, theo thứ tự trên thanh chọn: để chuyển nhanh giữa các trang ôn tập
const ALL_HANGS = () => NAV_ORDER.map((key) => KIND_CFG.find((K) => K.key === key)).flatMap((K) => K.hangs.map((h) => ({ h, href: hangPath(K, h) })));
const KINDS_NAV = NAV_ORDER.map((key) => KIND_CFG.find((K) => K.key === key)).map((K) => ({ key: K.key, label: K.tab, sub: K.tabSub, href: K.base, count: K.D.questions.length }));

// Bảng mọi hạng bằng (dùng để đối chiếu trong test): số câu, phút, điểm đạt theo quy định đang áp dụng (Thông tư 12/2025, Công văn 2262)
export function allHangs(today = vnToday()) {
  return NAV_ORDER.map((key) => KIND_CFG.find((K) => K.key === key)).map((K) => {
    const { rule } = ruleFor(K.D.rules, today, K.D.questions);
    return {
      key: K.key, label: K.key === 'o-to' ? 'Ô tô' : K.key === 'b1' ? 'Mô tô' : 'Xe máy', bank: K.D.questions.length, href: K.base,
      rows: K.hangs.map((h) => { const x = forHang(ruleFor(K.D.rules, today, K.D.questions, h).rule, h); return { h, count: x.count, minutes: x.minutes, pass: x.pass[h], href: `${K.base}/thi-thu?hang=${h}` }; }),
      until: rule.until ? formatDate(rule.until) : '',
    };
  });
}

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
  const dupOf = (id) => (K.noCau ? homeHref(id) : !isMain && SHARED.has(id) ? altHref(id, K.key) : null);
  // Link tới trang câu: loại không có trang từng câu (B1) dẫn về trang gốc
  const cauHref = (id) => (K.noCau ? homeHref(id) : `${BASE}/cau-${id}`);
  const RELATED = relatedMap(D.questions);

  // Thông tin chung cho view: tên loại bằng, hạng, nút chuyển loại, khóa lưu tiến độ
  const k = () => ({
    name: K.name, short: K.short, base: BASE, store: K.store, total,
    lietCount: D.questions.filter((q) => q.liet).length, car: K.key === 'o-to',
    hangs: K.hangs.map((h, i) => ({ h, on: i === 0 })), multi: K.hangs.length > 1, first: K.hangs[0], all: K.all || K.name,
    hangList: K.hangs.join(', '), bank: K.bankName,
    kinds: KINDS_NAV.map((x) => ({ ...x, on: x.key === K.key })),
  });

  function src() {
    const s = D.sources;
    const doc = (d) => ({ ...d, date: d.effective ? formatDate(d.effective) : '' });
    return { bank: doc(s.bank), cv: doc(s.cv), tt12: doc(s.tt12), tt108: doc(s.tt108), updated: formatDate(D.updated) };
  }

  // Trang tổng hợp câu hỏi (YMYL): ghi rõ đơn vị biên soạn, ngày cập nhật và văn bản gốc của bộ đề
  const pageLd = (name, path) => ({
    '@context': 'https://schema.org', '@type': 'WebPage', name, url: site.url + path, inLanguage: 'vi',
    isPartOf: { '@id': `${site.url}/#website` }, author: organizationLd(), publisher: organizationLd(),
    dateModified: D.updated, citation: { '@type': 'CreativeWork', name: D.sources.bank.name, url: D.sources.bank.url, author: { '@type': 'GovernmentOrganization', name: D.sources.bank.by } },
  });

  function rulesView() {
    const today = vnToday();
    const { rule } = ruleFor(D.rules, today, D.questions);
    const dau = ruleFor(D.rules, today, D.questions, K.hangs[0]); // hạng đầu: hạng trang thi thử mở sẵn
    const next = D.rules.find((r) => r.from && r.from > today);
    // Quy tắc sắp tới: có số liệu (known) hay mới biết ngày áp dụng; switches: thi thử tự chuyển sang quy tắc đó đúng ngày
    const dated = (r) => (r ? { ...r, fromDate: formatDate(r.from), known: r.count != null, passN: r.pass ? Object.values(r.pass)[0] : null } : null);
    const d = describe(dau.rule, K.hangs, K.hangs[0], groupShort, total, dau.pending);
    return {
      now: { ...rule, untilDate: rule.until ? formatDate(rule.until) : '', passList: K.hangs.map((h) => ({ h, n: rule.pass[h], count: forHang(rule, h).count })) },
      // Nhiều hạng khác số câu (ô tô): bảng từng hạng
      table: K.hangs.length > 2 ? K.hangs.map((h) => { const x = forHang(rule, h); return { h, count: x.count, minutes: x.minutes, pass: x.pass[h], href: `${BASE}/thi-thu?hang=${h}` }; }) : null,
      next: next && { ...dated(next), switches: ruleFor(D.rules, next.from, D.questions).rule.id === next.id }, pending: dated(dau.pending),
      // Ô tô: số câu, phút khác nhau theo hạng → ghi khoảng; số liệu từ 01/03/2027 mới có của hạng B
      range: K.hangs.length > 2 ? (() => { const xs = K.hangs.map((h) => forHang(rule, h)); const span = (f) => { const v = xs.map(f); return Math.min(...v) === Math.max(...v) ? `${v[0]}` : `${Math.min(...v)}–${Math.max(...v)}`; }; return { count: span((x) => x.count), minutes: span((x) => x.minutes) }; })() : null,
      nextHang: K.hangs.length > 2 && next?.pass ? Object.keys(next.pass).join(', ') : '',
      // Chữ mô tả đề của hạng đầu, đúng như gplx-thi.js ghi lại khi mở trang
      text: d, structureText: d.parts, provisional: !!rule.provisional,
    };
  }

  // Câu hỏi để hiện trên trang (ý trả lời đánh số 1..4)
  function card(q, { reveal = false } = {}) {
    return {
      id: q.id, q: q.q, liet: !!q.liet, group: groupShort[q.group], ans: q.ans,
      img: q.img ? { ...q.img, src: `/img/thi-bang-lai/c${q.id}.webp` } : null,
      opts: q.opts.map((text, i) => ({ n: i + 1, text, right: reveal && i + 1 === q.ans })),
      ansText: q.opts[q.ans - 1], href: cauHref(q.id),
    };
  }

  // Xe máy A1, A là trang "Thi bằng lái"; ô tô B là trang con của nó
  const crumbs = (...more) => [{ name: 'Thi bằng lái', path: LANDING }, { name: K.tab, path: BASE }, ...more];

  // Trang ôn tập một hạng: thông tin đề của hạng, học theo chương, tiến độ, thi thử. Danh sách đủ câu ở trang bộ đề.
  function hub(h = K.hangs[0]) {
    const r = rulesView();
    const { rule, pending } = ruleFor(D.rules, vnToday(), D.questions, h);
    const x = forHang(rule, h);
    const path = hangPath(K, h);
    const nx = r.next && { ...r.next, switches: ruleFor(D.rules, r.next.from, D.questions, h).rule.id === r.next.id };
    // Quy định sắp áp dụng: có số liệu cho hạng này thì ghi rõ, không thì chỉ báo ngày đổi
    const moi = soLieuHang(nx, h);
    const nextNote = !nx ? '' : moi
      ? `Từ ${nx.fromDate}: đề ${moi.count} câu, ${moi.minutes} phút, đúng từ ${moi.pass}/${moi.count} câu${nx.switches ? ', không quy định câu điểm liệt. Thi thử trên web tự chuyển sang đề mới từ ngày này.' : '.'}`
      : `Từ ${nx.fromDate} đề thi đổi theo quy định mới; số liệu hạng ${h} sẽ cập nhật khi đã đối chiếu văn bản.`;
    const first = h === K.hangs[0];
    return {
      view: 'pages/gplx-hub',
      data: {
        ...meta({
          title: `Thi bằng lái ${K.noun} ${K.noun === 'xe máy' ? '' : 'hạng '}${h} ${site.year}: ôn ${total} câu, thi thử`,
          description: fitDesc(`Ôn thi lý thuyết bằng lái hạng ${h}: đề ${x.count} câu, ${x.minutes} phút, đúng từ ${x.pass[h]}/${x.count} câu${rule.liet ? ', có câu điểm liệt' : ''}. Học ${total} câu theo chương, thi thử như thật.`, ['Xem đáp án từng câu ngay.']),
          path, current: LANDING, crumbs: first ? crumbs() : crumbs({ name: `Hạng ${h}`, path }),
          ld: [pageLd(`Thi bằng lái ${K.noun} hạng ${h}`, path)],
        }),
        toolOnly: !first, // hạng phụ: noindex, follow (cùng bộ câu với hạng đầu)
        k: k(), h, x: { count: x.count, minutes: x.minutes, pass: x.pass[h] }, liet: !!rule.liet,
        scope: LOAI[h], until: r.now.untilDate, law: (D.sources[rule.id] || D.sources.tt12).name, provisional: !!rule.provisional, nextNote, pending: pending && { fromDate: formatDate(pending.from), moi: soLieuHang(pending, h) }, car: K.key === 'o-to',
        chapters: CHAPTERS, total, bank: bankPath(K), src: src(), extra: moreLinks(),
        others: ALL_HANGS().filter((o) => o.h !== h), sameBank: K.hangs.length > 1 ? K.hangs.filter((o) => o !== h).join(', ') : '',
        luatHub: cum.bySlug('luat-xe-may') && { href: cum.bySlug('luat-xe-may').path, title: cum.bySlug('luat-xe-may').h1 },
      },
    };
  }

  // Tất cả câu của bộ đề, chia theo chương; tìm, lọc, bật đáp án chạy trên máy (gplx-bo.js)
  function bank() {
    const path = bankPath(K);
    const groups = K.chapters.filter(([id]) => id !== 'liet').map(([id, slug]) => {
      const c = CHAPTERS.find((y) => y.id === id);
      return { slug, label: c.label, count: c.count, rows: c.ids.map((qid) => { const q = byId[qid]; return { id: q.id, q: q.q, ans: q.ans, ansText: q.opts[q.ans - 1], liet: !!q.liet, img: !!q.img, href: cauHref(q.id) }; }) };
    });
    return {
      view: 'pages/gplx-bo',
      data: {
        ...meta({
          title: `${total} câu hỏi thi bằng lái ${K.bankName} có đáp án`,
          description: [
            `Đủ ${total} câu hỏi thi lý thuyết bằng lái ${K.bankName} (hạng ${K.hangs.join(', ')}) chia theo chương, có đáp án. Tìm câu theo chữ hoặc số câu, lọc câu điểm liệt, câu có hình.`,
            `Đủ ${total} câu hỏi thi lý thuyết bằng lái ${K.bankName}, ${K.hangs.length} hạng, chia theo chương, có đáp án. Tìm câu theo chữ hoặc số câu, lọc câu điểm liệt, câu có hình.`,
          ].find((t) => [...t].length <= 160) || clip(`Đủ ${total} câu hỏi thi lý thuyết bằng lái ${K.bankName} chia theo chương, có đáp án. Tìm câu theo chữ hoặc số câu, lọc câu điểm liệt, câu có hình.`),
          path, current: LANDING, crumbs: crumbs({ name: `${total} câu`, path }),
          ld: [pageLd(`${total} câu hỏi thi bằng lái ${K.bankName} có đáp án`, path)],
        }),
        k: k(), total, groups, lietCount: D.questions.filter((q) => q.liet).length,
        hangs: K.hangs.map((h) => ({ h, href: hangPath(K, h) })), first: K.hangs[0], firstHref: BASE, src: src(),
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
          title: `Thi thử bằng lái ${K.all || K.name} online như thi thật`,
          description: r.table
            ? `Chọn hạng B, C1, C, D1, D2, D, BE, C1E, CE, D1E, D2E, DE: đề ngẫu nhiên đúng số câu, cấu trúc và đồng hồ của hạng đó, chấm đạt hay không đạt như thi thật.`
            : r.provisional
              ? `Đề ngẫu nhiên ${r.now.count} câu theo quy định mới, đồng hồ ${r.now.minutes} phút, đạt khi đúng từ ${Object.values(r.now.pass)[0]}/${r.now.count} câu, chấm đạt hay không đạt như thi thật.`
              : fitDesc(`Thi thử bằng lái ${K.all || K.name}: đề ngẫu nhiên ${r.now.count} câu đúng cấu trúc đề thật${r.now.liet ? ', có câu điểm liệt' : ''}, đồng hồ ${r.now.minutes} phút, chấm đạt hay không đạt như thi thật.`, ['Thi được cả khi mất mạng.']),
          path: `${BASE}/thi-thu`, current: LANDING, crumbs: crumbs({ name: 'Thi thử', path: `${BASE}/thi-thu` }),
        }),
        k: k(), r, src: src(), off: offline(),
        clientJson: json({ rules: D.rules, questions: D.questions, groups: groupShort, hangs: K.hangs, base: BASE, ...(K.noCau ? { hrefs: Object.fromEntries(D.questions.map((q) => [q.id, cauHref(q.id)])) } : {}) }),
      },
    };
  }

  function chapter(slug) {
    const c = CHAPTERS.find((x) => x.slug === slug);
    return {
      view: 'pages/gplx-chuong',
      data: {
        ...meta({
          // ≤ 60 ký tự: tên chương dài (Văn hóa giao thông, Cấu tạo, sửa chữa) thì bỏ đuôi "có đáp án"
          title: [`${c.short}: ${c.count} câu thi bằng lái ${K.name} có đáp án`, `${c.short}: ${c.count} câu thi bằng lái ${K.name}`].find((t) => t.length <= 60) || `${c.short}: ${c.count} câu thi bằng lái ${K.name}`,
          description: fitDesc(`${c.count} câu ${c.label.toLowerCase().replace(/^câu /, '')} trong đề thi bằng lái ${K.name}. Bấm chọn để biết đúng sai ngay.`, [
            'Có đáp án, lưu câu đã làm trên máy để ôn lại câu sai.', `Học tiếp các chương khác trong bộ ${total} câu.`,
          ]),
          path: c.href, current: LANDING, crumbs: crumbs({ name: c.short, path: c.href }),
          ld: [pageLd(`${c.short}: ${c.count} câu thi bằng lái ${K.name}`, c.href)],
        }),
        k: k(), c, chapters: CHAPTERS.map((x) => ({ ...x, on: x.slug === slug })),
        cards: c.ids.map((id) => card(byId[id])), src: src(),
        // Bài blog có link tới chương này: link ngược từ chương về bài (cụm Thi bằng lái)
        chapPosts: blog.all().filter((p) => p.html.includes(`href="${c.href}"`)).slice(0, 3).map(blog.card),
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
          description: fitDesc(`Câu ${id} thi bằng lái ${K.short}: ${q.q} Đáp án đúng: ${q.ans}. ${q.opts[q.ans - 1]}`, [
            `Chương ${ch.short.toLowerCase()}.`, explain(q) && 'Có giải thích đáp án.', RELATED[id].length && 'Kèm câu hỏi liên quan để ôn cùng.', `Ôn đủ ${total} câu và thi thử miễn phí.`,
          ]),
          path: c.href, current: LANDING, crumbs: crumbs({ name: `Câu ${id}`, path: c.href }),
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
    return MEO.tips.map((t) => ({ ...t, refs: t.checks.filter((c) => byId[c.id]).map((c) => ({ id: c.id, href: cauHref(c.id) })) }))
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
          path: `${BASE}/meo-nho`, current: LANDING, crumbs: crumbs({ name: 'Mẹo nhớ', path: `${BASE}/meo-nho` }),
          ld: [pageLd(`${list.length} mẹo nhớ thi bằng lái ${K.short}`, `${BASE}/meo-nho`)],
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
          path, current: LANDING, crumbs: crumbs({ name, path }),
        }),
        // Trang ôn tập chỉ có khung (câu hỏi do JS lấy theo tiến độ trên máy), trùng ý định với trang chương Sa hình → không index, vẫn theo link.
        toolOnly: true,
        k: k(), h1: isSa ? `Luyện sa hình: ${sa.count} câu` : 'Ôn câu sai và câu chưa học',
        modes: MODES.map((m) => ({ ...m, on: m.v === mode })), src: src(),
        clientJson: json({ mode, base: BASE, ...(K.noCau ? { hrefs: Object.fromEntries(D.questions.map((q) => [q.id, cauHref(q.id)])) } : {}), questions: D.questions.map(({ id, group, q, opts, ans, liet, img }) => ({ id, group, q, opts, ans, liet, img })), groups: groupShort }),
      },
    };
  }

  return { key: K.key, BASE, K, CHAPTERS, bank, bankIds: questionIds, questionIds: () => (K.noCau ? [] : questionIds()), dupOf, hub, thiThu, chapter, cau, meoNho, onTap };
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
        path: '/le-phi-thi-bang-lai', current: LANDING,
        crumbs: [{ name: 'Thi bằng lái', path: LANDING }, { name: 'Lệ phí thi', path: '/le-phi-thi-bang-lai' }],
      }),
      moto: { ...FEE.moto, items: FEE.moto.items.map(row) }, oto: { ...FEE.oto, items: FEE.oto.items.map(row) },
      license: row(FEE.license), motoTotal: vnd(motoTotal), otoTotal: vnd(otoTotal), noRefund: FEE.noRefund,
      fs: { ...s, signedDate: formatDate(s.signed), effectiveDate: formatDate(s.effective) },
      tt108: { ...tt108, date: formatDate(tt108.effective) }, updated: formatDate(FEE.updated),
      kinds: KIND_CFG.map((K) => ({ label: `Thi thử ${K.tab.toLowerCase()} ${K.tabSub.replace('Hạng ', 'hạng ')}`, href: `${K.base}/thi-thu` })),
    },
  };
}

// Trang chọn hạng bằng /thi-bang-lai: các hạng chia theo nhóm xe, mỗi hạng có số câu, phút, điểm đạt và link thi thử.
// Loại xe từng hạng được lái: tóm tắt khoản 1 Điều 57 Luật Trật tự, an toàn giao thông đường bộ 36/2024/QH15
// (đã đối chiếu nguyên văn). Số chỗ không kể chỗ người lái; khối lượng là khối lượng toàn bộ theo thiết kế.
const LOAI = {
  A1: 'Mô tô hai bánh đến 125 cm³ hoặc động cơ điện đến 11 kW', A: 'Mô tô hai bánh trên 125 cm³ hoặc động cơ điện trên 11 kW', B1: 'Mô tô ba bánh',
  B: 'Ô tô chở người đến 8 chỗ (không kể lái xe), ô tô tải đến 3.500 kg', C1: 'Ô tô tải trên 3.500 kg đến 7.500 kg', C: 'Ô tô tải trên 7.500 kg',
  D1: 'Ô tô chở người trên 8 đến 16 chỗ', D2: 'Ô tô chở người (kể cả xe buýt) trên 16 đến 29 chỗ', D: 'Ô tô chở người trên 29 chỗ, xe giường nằm',
  BE: 'Xe hạng B kéo rơ moóc trên 750 kg', C1E: 'Xe hạng C1 kéo rơ moóc trên 750 kg', CE: 'Xe hạng C kéo rơ moóc trên 750 kg, xe đầu kéo kéo sơ mi rơ moóc',
  D1E: 'Xe hạng D1 kéo rơ moóc trên 750 kg', D2E: 'Xe hạng D2 kéo rơ moóc trên 750 kg', DE: 'Xe hạng D kéo rơ moóc trên 750 kg, ô tô chở khách nối toa',
};
const NHOM = [
  { id: 'xe-may', name: 'Xe máy, mô tô', hangs: ['A1', 'A', 'B1'] },
  { id: 'o-to-con', name: 'Ô tô con', hangs: ['B'] },
  { id: 'xe-tai', name: 'Xe tải', hangs: ['C1', 'C'] },
  { id: 'xe-khach', name: 'Xe khách', hangs: ['D1', 'D2', 'D'] },
  { id: 'keo-ro-mooc', name: 'Kéo rơ moóc', hangs: ['BE', 'C1E', 'CE', 'D1E', 'D2E', 'DE'] },
];
export function chung() {
  const today = vnToday();
  const info = {};
  for (const K of KIND_CFG) {
    for (const h of K.hangs) { const x = forHang(ruleFor(K.D.rules, today, K.D.questions, h).rule, h); info[h] = { h, count: x.count, minutes: x.minutes, pass: x.pass[h], desc: LOAI[h], href: `${K.base}/thi-thu?hang=${h}`, study: hangPath(K, h) }; }
  }
  const groups = NHOM.map((g) => ({ ...g, list: g.hangs.join(', '), cards: g.hangs.map((h) => info[h]) }));
  const next = DB.rules.find((r) => r.from && r.from > today);
  // Câu điểm liệt theo quy định đang áp dụng của từng loại bằng; đề sắp đổi mà thi thử tự chuyển đúng ngày
  const lietOf = (K) => !!ruleFor(K.D.rules, today, K.D.questions).rule.liet;
  const KS = NAV_ORDER.map((key) => KIND_CFG.find((K) => K.key === key));
  const noLiet = KS.filter((K) => !lietOf(K)).flatMap((K) => K.hangs);
  const coLiet = KS.filter(lietOf).flatMap((K) => K.hangs);
  const soon = KS.flatMap((K) => {
    const nx = K.D.rules.find((r) => r.from && r.from > today);
    // Hạng nào đã đủ số liệu đề mới thì thi thử chuyển đúng ngày (ô tô: mới có hạng B)
    const hs = nx ? K.hangs.filter((h) => ruleFor(K.D.rules, nx.from, K.D.questions, h).rule.id === nx.id) : [];
    const con = nx ? K.hangs.filter((h) => !hs.includes(h) && soLieuHang(nx, h)) : []; // đã công bố số liệu, thi thử chưa đổi
    const khac = con.map((h) => { const m = soLieuHang(nx, h); return `Hạng ${h}: ${m.count} câu, ${m.minutes} phút, đúng từ ${m.pass}/${m.count} câu.`; });
    if (!hs.length) return khac;
    return [`Hạng ${hs.join(', ')}: ${nx.count} câu, ${nx.minutes} phút, đúng từ ${nx.pass[hs[0]]}/${nx.count} câu, không quy định câu điểm liệt. Thi thử tự chuyển sang đề mới từ ngày này.`, ...khac];
  });
  return {
    view: 'pages/gplx-chung',
    data: {
      ...meta({
        title: 'Thi thử bằng lái xe các hạng A1, A, B1, B, C, D, E',
        description: 'Thi thử lý thuyết bằng lái 15 hạng: xe máy A1, A, mô tô B1, ô tô B, xe tải C1, C, xe khách D1, D2, D và kéo rơ moóc. Đề như thi thật, có đáp án.',
        path: LANDING, current: LANDING, crumbs: [{ name: 'Thi bằng lái', path: LANDING }],
      }),
      groups, next: next ? formatDate(next.from) : '', law: DB.sources.tt108.name, soon,
      liet: { all: !noLiet.length, none: !coLiet.length, co: coLiet.join(', '), khong: noLiet.join(', ') },
    },
  };
}
