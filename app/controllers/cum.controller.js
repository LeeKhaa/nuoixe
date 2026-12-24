// Trang trụ cột của cụm chủ đề: /nuoi-xe-may, /mua-xe-tra-gop, /chon-xe-may, /luat-xe-may.
// Nội dung viết tay ở content/cum/<slug>.md; số liệu điền bằng ô {{khóa}} như bài blog (luôn khớp dữ liệu mới nhất),
// bảng dữ liệu chèn bằng dòng [[tên-bảng]] (sinh từ data/*.json lúc build). Danh sách bài và công cụ tự gom.
import * as cum from '../models/cum.model.js';
import * as blog from '../models/blog.model.js';
import * as xe from '../models/xe.model.js';
import { numbers, fill } from '../models/blog.numbers.js';
import { money } from '../models/mucphat.model.js';
import { cellLabel } from '../models/blog.rules.js';
import { formatSo, formatVND } from '../models/so.js';
import { site } from '../config.js';
import { meta, formatDate, organizationLd } from './shared.js';
import { ICONS, hubIcon } from './blog.controller.js';
import phat from '../../data/phat-xe-may.json' with { type: 'json' };
import khiThai from '../../data/khi-thai.json' with { type: 'json' };

// Tên và mô tả ngắn của trang công cụ (dùng cho thẻ công cụ trên trang trụ cột)
const TOOL_INFO = {
  ...blog.TOOLS,
  '/tim-xe': { title: 'Tìm xe hợp với bạn', desc: 'Lọc xe theo ngân sách, kiểu xe, mức ăn xăng' },
  '/thi-bang-lai-o-to': { title: 'Thi thử bằng lái ô tô', desc: 'Đề hạng B, C, D, E như thi thật, có đáp án' },
};

// Lỗi phạt dùng trong trang luật: khóa {{phat.<khóa>}} → mức phạt của lỗi có tên bắt đầu bằng chuỗi này
const PHAT_KEYS = {
  'khong-bang-125': 'Không có bằng lái (xe đến 125 cc',
  'khong-bang-tren-125': 'Không có bằng lái (xe trên 125 cc',
  'bao-hiem': 'Không có bảo hiểm bắt buộc',
  'dang-ky': 'Không có giấy đăng ký xe',
  'mu-bao-hiem': 'Không đội mũ bảo hiểm',
  'den-do': 'Vượt đèn đỏ',
  'con-1': 'Có nồng độ cồn, chưa quá 0,25',
  'con-3': 'Nồng độ cồn trên 0,4',
  'dien-thoai': 'Cầm điện thoại',
  'nguoc-chieu': 'Đi ngược chiều',
};
const phatItem = (prefix) => {
  const it = phat.items.find((i) => i.name.startsWith(prefix));
  if (!it) throw new Error(`cum.controller: không thấy lỗi phạt "${prefix}" trong data/phat-xe-may.json`);
  return it;
};

// Xe đang bán có trang, nhóm theo kiểu xe; chọn ra xe rẻ nhất, ăn xăng ít nhất, nhẹ nhất
const TYPE_ORDER = ['tay-ga', 'xe-so', 'con-tay'];
function picks() {
  const cars = xe.withPage().filter((m) => m.status === 'dang-ban');
  return TYPE_ORDER.map((type) => {
    const list = cars.filter((m) => m.type === type);
    if (!list.length) return null;
    const by = (f) => [...list].sort((a, b) => f(a) - f(b))[0];
    const withKg = list.filter((m) => m.specs?.weight?.kg);
    return {
      type, label: xe.TYPES[type], count: list.length,
      cheap: by((m) => m.price.min),
      fuel: by((m) => m.fuel.l100),
      light: withKg.length ? [...withKg].sort((a, b) => a.specs.weight.kg - b.specs.weight.kg)[0] : null,
    };
  }).filter(Boolean);
}

// Ô số riêng của trang trụ cột (ngoài các ô của blog)
export function hubNumbers() {
  const n = { ...numbers(), nam: String(site.year) };
  for (const p of picks()) {
    n[`top.${p.type}.re`] = p.cheap.fullName;
    n[`top.${p.type}.re-gia`] = formatVND(p.cheap.price.min);
    n[`top.${p.type}.it-xang`] = p.fuel.fullName;
    n[`top.${p.type}.it-xang-l100`] = `${formatSo(p.fuel.fuel.l100, 2)} L/100 km`;
  }
  for (const [k, prefix] of Object.entries(PHAT_KEYS)) {
    const it = phatItem(prefix);
    n[`phat.${k}`] = money(it);
    n[`phat.${k}.diem`] = it.points ? `${it.points} điểm` : 'không trừ điểm';
  }
  n['phat.nghi-dinh'] = phat.decree.name;
  n['phat.sua-doi'] = phat.amend?.name || '';
  for (const [g, v] of Object.entries(khiThai.start)) n[`khithai.${g}`] = formatDate(v.date);
  n['khithai.quyet-dinh'] = khiThai.decision.name;
  n['khithai.gia-han'] = `${khiThai.graceMonths} tháng`;
  return n;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Từ 3 cột: điện thoại xếp mỗi hàng thành thẻ, ô ghi tên cột (data-l)
const table = (head, rows, numCols = []) => {
  const cards = head.length >= 3;
  const lab = (i) => (cards && i ? ` data-l="${cellLabel(head[i])}"` : '');
  return `<div class="table-wrap"><table class="dt${cards ? ' t-cards' : ''}"><thead><tr>${head.map((h, i) => `<th${numCols.includes(i) ? ' class="is-num"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${numCols.includes(i) ? ' class="is-num"' : ''}${lab(i)}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
};
const carLink = (m) => `<a href="/xe/${m.slug}">${esc(m.fullName)}</a>`;

// Bảng dữ liệu chèn vào nội dung bằng dòng [[tên]]
const BLOCKS = {
  // Chọn nhanh theo kiểu xe
  'chon-xe': () => table(
    ['Kiểu xe', 'Rẻ nhất', 'Ăn xăng ít nhất', 'Nhẹ nhất (hãng công bố)'],
    picks().map((p) => [
      `<b>${p.label}</b><br><small>${p.count} mẫu</small>`,
      `${carLink(p.cheap)}<br><small>từ ${formatVND(p.cheap.price.min)}</small>`,
      `${carLink(p.fuel)}<br><small>${formatSo(p.fuel.fuel.l100, 2)} L/100 km</small>`,
      p.light ? `${carLink(p.light)}<br><small>${p.light.specs.weight.kg} kg</small>` : '–',
    ]),
  ),
  // Xe đang bán theo khoảng giá đề xuất
  'ngan-sach': () => {
    const cars = xe.withPage().filter((m) => m.status === 'dang-ban');
    const bands = [[0, 25e6, 'Dưới 25 triệu'], [25e6, 35e6, '25–35 triệu'], [35e6, 50e6, '35–50 triệu'], [50e6, 70e6, '50–70 triệu'], [70e6, Infinity, 'Trên 70 triệu']];
    const COLS = '<colgroup><col><col class="dt-c1"><col class="dt-c2"></colgroup>';
    const group = ([lo, hi, label]) => {
      const list = cars.filter((m) => m.price.min >= lo && m.price.min < hi).sort((a, b) => a.price.min - b.price.min);
      if (!list.length) return { n: 0, html: '' };
      return { n: list.length, html: `<tbody><tr class="dt-grp"><th scope="colgroup" colspan="3">${label}</th></tr>${list.map((m) => `<tr><th scope="row">${carLink(m)}</th><td class="is-num">${formatVND(m.price.min)}</td><td class="is-num">${formatSo(m.fuel.l100, 2)}</td></tr>`).join('')}</tbody>` };
    };
    const head = '<thead><tr><th scope="col">Mẫu xe</th><th scope="col" class="is-num">Giá đề xuất từ</th><th scope="col" class="is-num">L/100 km</th></tr></thead>';
    // Xe trên 50 triệu gập lại cho bảng ngắn; mở ra vẫn chia 50–70 triệu và trên 70 triệu
    const low = bands.filter((b) => b[1] <= 50e6).map(group);
    const high = bands.filter((b) => b[0] >= 50e6).map(group);
    const nHigh = high.reduce((s, g) => s + g.n, 0);
    const tbl = (body, h = head) => `<div class="table-wrap"><table class="dt dt--fixed">${COLS}${h}${body}</table></div>`;
    return tbl(low.map((g) => g.html).join(''))
      + (nHigh ? `<details class="dt-more"><summary>Trên 50 triệu <span>${nHigh} mẫu</span></summary>${tbl(high.map((g) => g.html).join(''))}</details>` : '');
  },
  // Tiền xăng mỗi tháng của xe phổ biến
  'tien-xang': () => {
    const n = numbers();
    const slugs = ['wave-alpha-110', 'future-125-fi', 'vision', 'janus-125', 'lead-125', 'air-blade-160', 'winner-x', 'exciter-155-vva', 'sh-mode-125'];
    return table(['Xe', 'Ăn xăng', '15 km/ngày', '30 km/ngày', '50 km/ngày'],
      slugs.filter((s) => xe.hasPage(xe.bySlug(s))).map((s) => [carLink(xe.bySlug(s)), `${n[`${s}.l100`]} L/100 km`, n[`${s}.xang15`], n[`${s}.xang30`], n[`${s}.xang50`]]), [1, 2, 3, 4]);
  },
  // Trả trước bao nhiêu: các mức với Air Blade 160
  'tra-truoc': () => {
    const n = numbers();
    return table(['Trả trước', 'Số tiền trả trước', 'Góp 12 tháng', 'Tổng lãi 12 tháng', 'Góp 24 tháng', 'Tổng lãi 24 tháng'],
      [0, 20, 30, 40, 50].map((p) => [`${p}%`, n[`tt${p}.tra-truoc`], `${n[`tt${p}.gop12`]}/tháng`, n[`tt${p}.lai12`], `${n[`tt${p}.gop24`]}/tháng`, n[`tt${p}.lai24`]]), [1, 2, 3, 4, 5]);
  },
  // Mức phạt lỗi xe máy hay gặp
  phat: () => table(['Lỗi', 'Mức phạt', 'Trừ điểm bằng lái'],
    Object.values(PHAT_KEYS).map(phatItem).map((i) => [esc(i.name), money(i), i.points ? `${i.points} điểm` : '–']), [1, 2]),
  // Lộ trình kiểm định khí thải
  'khi-thai': () => {
    const label = { 'hn-hcm': 'Hà Nội, TP.HCM', 'tp-tw': 'Hải Phòng, Huế, Đà Nẵng, Cần Thơ', tinh: 'Các tỉnh còn lại' };
    return table(['Nơi xe đăng ký', 'Bắt đầu áp dụng', 'Ghi chú'], Object.entries(khiThai.start).map(([g, v]) => [
      label[g] || g, formatDate(v.date), v.earlier ? 'Địa phương có thể áp dụng sớm hơn' : '–',
    ]), [1]);
  },
};
function placeBlocks(html) {
  return html.replace(/<p>\[\[([a-z-]+)\]\]<\/p>/g, (_, k) => {
    if (!BLOCKS[k]) throw new Error(`content/cum: không có bảng [[${k}]]. Có: ${Object.keys(BLOCKS).join(', ')}`);
    return BLOCKS[k]();
  });
}

// Đoạn mở đầu (trước mục h2 đầu tiên) đứng trên phần Trả lời nhanh
function splitIntro(html) {
  const i = html.indexOf('<h2');
  return i > 0 ? { intro: html.slice(0, i), html: html.slice(i) } : { intro: '', html };
}

export function hub(slug) {
  const h = cum.bySlug(slug);
  const nums = hubNumbers();
  const file = `content/cum/${slug}.md`;
  const f = (t) => fill(String(t), nums, file);
  const { html, toc } = blog.renderMarkdown(f(h.body));
  const posts = blog.all().filter((p) => p.hub.slug === slug).sort((a, b) => b.updated.localeCompare(a.updated)).map(blog.card);
  const tools = h.tools.map((href) => ({ href, ...TOOL_INFO[href] }));
  for (const t of tools) if (!t.title) throw new Error(`${file}: công cụ ${t.href} chưa có tên trong TOOL_INFO`);
  const related = (h.related || []).map((href) => ({ href, ...(TOOL_INFO[href] || {}) }));
  // Tên trang đích của link "Đọc thêm": đọc cho trình đọc màn hình và máy tìm kiếm (chữ hiện vẫn ngắn)
  const linkTitle = (l) => blog.all().find((p) => `/blog/${p.slug}` === l)?.title || TOOL_INFO[l]?.title || '';
  const hoi = h.hoi.map((q) => ({ q: f(q.q), a: f(q.a), link: q.link, to: linkTitle(q.link) }));
  const url = `${site.url}${h.path}`;
  const description = f(h.description);
  const ld = [{
    '@context': 'https://schema.org', '@type': 'CollectionPage', '@id': `${url}#trang`, url, name: f(h.h1), description, inLanguage: 'vi',
    isPartOf: { '@type': 'WebSite', '@id': `${site.url}/#website`, url: `${site.url}/`, name: site.name },
    publisher: organizationLd(),
    dateModified: [xe.updated(), ...posts.map((p) => p.date)].sort().at(-1),
    mainEntity: {
      '@type': 'ItemList', name: `Công cụ và bài viết: ${f(h.short)}`,
      itemListElement: [...tools.map((t) => ({ name: t.title, url: site.url + t.href })), ...posts.map((p) => ({ name: p.title, url: site.url + p.href }))]
        .map((it, i) => ({ '@type': 'ListItem', position: i + 1, ...it })),
    },
  }];
  if (hoi.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: hoi.map((q) => ({ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: q.a } })) });
  return {
    view: 'pages/cum',
    data: {
      ...meta({ title: f(h.title), description, path: h.path, current: h.path, crumbs: [{ name: h.short, path: h.path }], ld }),
      icons: ICONS,
      hub: { h1: f(h.h1), lead: f(h.lead), short: h.short, icon: hubIcon(slug) },
      hoi, tools, related, posts, ...splitIntro(placeBlocks(html)), toc,
      others: cum.all().filter((x) => x.slug !== slug).map((x) => ({ href: x.path, label: x.h1 || x.short, lead: x.lead, icon: hubIcon(x.slug) })),
      updated: formatDate([xe.updated(), ...posts.map((p) => p.date.slice(0, 10))].sort().at(-1)),
    },
  };
}
