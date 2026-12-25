// Trang mẫu xe /xe/[ma] và danh sách /xe. Mọi con số lấy từ data/xe.json (có nguồn) hoặc tính bằng model.
import { ron95, fuelNote } from '../models/xang.model.js';
import * as xe from '../models/xe.model.js';
import { monthly } from '../models/chiphi.model.js';
import { plan } from '../models/tragop.model.js';
import { formatSo, formatVND, formatTr, formatTrRange } from '../models/so.js';
import { meta, formatDate, TITLE_MAX, fitDesc } from './shared.js';
import { power, torque, trunk } from '../models/sosanh.model.js';
import { rollOn } from '../models/lanbanh.model.js';
import fees from '../../data/phi-lan-banh.json' with { type: 'json' };

const xang = ron95();
const DAYS = 26;
export const DISTANCES = [15, 30, 50];
export const LOAN = { downPct: 30, ratePct: 1.5, months: [12, 24] }; // ví dụ minh họa, ghi rõ trên trang

const fuelMonth = (m, km) => monthly({ kmPerDay: km, daysPerMonth: DAYS, l100: m.fuel.l100, fuelPrice: xang.price });
const host = (url) => new URL(url).hostname.replace(/^www\./, '');
const udc = (m) => m.fuel.method === 'udc';

// Các số liệu riêng của xe (gốc có nguồn, hoặc tính thẳng từ số gốc). Test kiểm mỗi trang ≥ 6 số.
export function facts(m) {
  const list = [
    { label: 'Giá đề xuất thấp nhất', value: formatVND(m.price.min) },
    m.price.max !== m.price.min ? { label: 'Giá đề xuất cao nhất', value: formatVND(m.price.max) } : null,
    { label: 'Mức ăn xăng hãng công bố', value: `${formatSo(m.fuel.l100, 2)} L/100 km` },
    { label: 'Đi được mỗi lít', value: `${formatSo(m.kmPerLitre, 1)} km`, derived: true },
    { label: 'Dung tích bình xăng', value: `${formatSo(m.tank, 1)} lít` },
    { label: 'Một bình đầy đi được', value: `${formatSo(m.tank * m.kmPerLitre)} km`, derived: true },
    m.cc ? { label: 'Dung tích xi lanh', value: `${formatSo(m.cc, 1)} cc` } : null,
    // Thông số trên trang sản phẩm của hãng (thiếu thì bỏ dòng, không đoán)
    m.specs?.power ? { label: 'Công suất tối đa', value: power(m.specs.power) } : null,
    m.specs?.torque ? { label: 'Mô-men xoắn cực đại', value: torque(m.specs.torque) } : null,
    m.specs?.brake ? { label: 'Phanh', value: m.specs.brake.text } : null,
    m.specs?.seatHeight ? { label: 'Chiều cao yên', value: `${formatSo(m.specs.seatHeight)} mm` } : null,
    m.specs?.weight ? { label: m.specs.weight.label, value: `${formatSo(m.specs.weight.kg)} kg` } : null,
    m.specs?.trunk ? { label: 'Cốp dưới yên', value: trunk(m.specs) } : null,
  ];
  return list.filter(Boolean);
}

function peerView(m, p) {
  return {
    name: p.fullName,
    href: `/xe/${p.slug}`,
    meta: `${formatSo(p.fuel.l100, 2)} L/100 km · từ ${formatTr(p.price.min)} tr${p.status === 'ngung-ban' ? ' · ngừng bán' : ''}`,
    compare: `/so-sanh-xe?a=${m.slug}&b=${p.slug}`,
  };
}

// Bảng "Xe khác cùng tầm giá": xe đang xem ở dòng đầu để so, chênh giá và tiền xăng (30 km/ngày) so với xe này
export function budgetTable(m, exclude) {
  if (m.status !== 'dang-ban') return null;
  const alts = xe.budgetPeers(m, exclude);
  if (alts.length < 2) return null;
  const base = fuelMonth(m, 30).total;
  const sign = (v, f) => (v === 0 ? 'bằng' : `${v > 0 ? '+' : '−'}${f(Math.abs(v))}`);
  const row = (x, self) => {
    const fuel = fuelMonth(x, 30).total;
    return {
      self, name: x.fullName, href: `/xe/${x.slug}`, type: x.typeLabel,
      price: `${formatTr(x.price.min)} tr`,
      priceDiff: self ? '' : sign(x.price.min - m.price.min, (v) => `${formatTr(v)} tr`),
      fuel: formatVND(fuel) + (udc(x) ? '*' : ''),
      fuelDiff: self ? '' : sign(Math.round((fuel - base) / 1000) * 1000, formatVND),
      cheaperFuel: !self && fuel < base,
      compare: self ? null : `/so-sanh-xe?a=${m.slug}&b=${x.slug}`,
    };
  };
  const prices = [m, ...alts].map((x) => x.price.min);
  return { range: formatTrRange(Math.min(...prices), Math.max(...prices)), udcMix: new Set([m, ...alts].map(udc)).size > 1, rows: [row(m, true), ...alts.map((x) => row(x, false))] };
}

function faq(m, peer) {
  const f30 = fuelMonth(m, 30);
  const list = [
    { q: `${m.name} đi 1 lít xăng được bao nhiêu km?`,
      a: `Khoảng ${formatSo(m.kmPerLitre, 1)} km/lít, theo mức ${formatSo(m.fuel.l100, 2)} L/100 km ${m.brand} công bố${udc(m) ? ' (đo theo cách mới UDC, thường cao hơn cách đo cũ)' : ''}. Thực tế còn tùy cách chạy, tải và đường.` },
    { q: `Đổ đầy bình ${m.name} hết bao nhiêu tiền?`,
      a: `Bình xăng ${formatSo(m.tank, 1)} lít. Với xăng ${formatVND(xang.price)}/lít là khoảng ${formatVND(m.tank * xang.price)}, đi được khoảng ${formatSo(m.tank * m.kmPerLitre)} km.` },
    { q: `Đi làm 30 km/ngày bằng ${m.name} tốn bao nhiêu tiền xăng một tháng?`,
      a: `Đi ${DAYS} ngày là ${formatSo(f30.km)} km, hết ${formatSo(f30.litres, 1)} lít, khoảng ${formatVND(f30.total)} với xăng ${formatVND(xang.price)}/lít. Chưa gồm gửi xe, nhớt, bảo dưỡng.` },
  ];
  if (peer) {
    const warn = xe.fuelWarning(m, peer);
    list.push({ q: `${m.name} và ${peer.name} xe nào tốn xăng hơn?`,
      a: warn ? `${warn} Bạn có thể nhập mức ăn xăng đo thực tế vào công cụ để so.`
        : `Theo số hãng công bố: ${m.name} ${formatSo(m.fuel.l100, 2)} L/100 km, ${peer.name} ${formatSo(peer.fuel.l100, 2)} L/100 km. Đi 30 km/ngày, chênh khoảng ${formatVND(Math.abs(f30.total - fuelMonth(peer, 30).total))} tiền xăng mỗi tháng.` });
  }
  return list;
}

export function detail(slug) {
  const m = xe.bySlug(slug);
  const peers = xe.peers(m);
  const fq = faq(m, peers[0]);
  const loans = LOAN.months.map((months) => {
    const p = plan({ price: m.price.min, downPct: LOAN.downPct, months, ratePct: LOAN.ratePct });
    return { months, monthly: formatVND(p.monthly), interest: `${formatTr(p.interest)} tr` };
  });
  const down = plan({ price: m.price.min, downPct: LOAN.downPct, months: 12, ratePct: 0 }).down;
  const versions = m.versions?.length ? m.versions : null;
  const sources = m.sources.map((s, i, all) => ({ ...s, host: host(s.url), date: formatDate(s.accessed), last: i === all.length - 1 }));

  const nam = xe.updated().slice(0, 4); // năm của bảng giá (ngày cập nhật data/xe.json)
  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'Product', name: m.fullName, brand: { '@type': 'Brand', name: m.brand }, category: `Xe máy ${m.typeLabel.toLowerCase()}`,
      ...(m.status === 'dang-ban' ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'VND', lowPrice: m.price.min, highPrice: m.price.max, offerCount: versions ? versions.length : 1 } } : {}) },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: fq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];

  return {
    view: 'pages/xe',
    data: {
      ...meta({
        // Query thật vào trang xe (GSC 25/12): "<xe> 1 lít xăng đi được bao nhiêu km", "<xe> đổ đầy bình bao nhiêu tiền", "<xe> 2026 giá".
        // Câu "giá lăn bánh" đã có trang /gia-lan-banh/<xe>. Tên xe dài thì rút gọn dần cho vừa TITLE_MAX.
        title: (m.status === 'dang-ban'
          ? [`${m.fullName}: giá ${nam}, 1 lít xăng đi được bao nhiêu km?`, `${m.fullName}: giá ${nam}, 1 lít xăng đi bao nhiêu km?`, `${m.fullName}: giá ${nam}, mức ăn xăng`, `${m.fullName}: giá ${nam}`]
          : [`${m.fullName}: giá, 1 lít xăng đi được bao nhiêu km?`, `${m.fullName}: giá, mức ăn xăng`]).find((t, i, all) => t.length <= TITLE_MAX || i === all.length - 1),
        description: fitDesc(
          `${m.fullName} giá${m.status === 'dang-ban' ? ` ${nam}:` : ''} ${formatTrRange(m.price.min, m.price.max)}. 1 lít xăng đi được bao nhiêu km, đổ đầy bình hết bao nhiêu tiền, nuôi xe mỗi tháng tốn mấy? Tra số hãng công bố.`),
        path: `/xe/${m.slug}`,
        current: '/xe',
        crumbs: [{ name: 'Xe máy', path: '/xe' }, { name: m.name, path: `/xe/${m.slug}` }],
        ld: jsonLd,
      }),
      xe: m,
      subtitle: [m.typeLabel, m.cc ? `${formatSo(m.cc, 1)} cc` : null, m.status === 'ngung-ban' ? `Ngừng bán${m.years ? ` (bán ${m.years})` : ''}` : null].filter(Boolean).join(' · '),
      verifiedBadge: !m.verified,
      dataDate: formatDate(xe.updated()),
      fuelExample: xang.example, fuelNote: fuelNote(),
      fuelPrice: formatVND(xang.price),
      stats: [
        { label: 'Giá đề xuất', value: formatTrRange(m.price.min, m.price.max), note: versions ? `${versions.length} phiên bản` : m.status === 'ngung-ban' ? 'lúc còn bán' : `${m.brand} công bố` },
        { label: 'Ăn xăng (hãng)', value: `${formatSo(m.fuel.l100, 2)} L/100 km`, note: `≈ ${formatSo(m.kmPerLitre, 1)} km/lít` },
        { label: 'Bình xăng', value: `${formatSo(m.tank, 1)} lít`, note: `đi được ≈ ${formatSo(m.tank * m.kmPerLitre)} km` },
        { label: 'Đổ đầy bình', value: formatVND(m.tank * xang.price), note: `xăng ${formatVND(xang.price)}/lít (${fuelNote()})` },
      ],
      fuelRows: DISTANCES.map((km) => {
        const r = fuelMonth(m, km);
        return { label: `Đi ${km} km/ngày`, km: formatSo(r.km), litres: formatSo(r.litres, 1), cost: formatVND(r.total), selected: km === 30 };
      }),
      udc: udc(m),
      versions: versions ? versions.map((v) => ({ name: v.name, price: formatVND(v.price) })) : [{ name: m.price.min === m.price.max ? 'Giá đề xuất' : 'Từ', price: formatVND(m.price.min) + (m.price.min === m.price.max ? '' : ` đến ${formatVND(m.price.max)}`) }],
      priceNote: m.priceNote || '',
      priceFrom: m.official ? { name: m.sources[0].name.replace(/ – .*/, ''), url: m.sources[0].url, date: formatDate(m.sources[0].accessed) } : null,
      stopped: m.status === 'ngung-ban',
      rollon: m.status === 'dang-ban' ? (() => { const v = versions ? versions[0] : { name: '', price: m.price.min }; return { version: v.name ? `bản ${v.name}` : '', kv1: formatVND(rollOn(v.price, 'kv1', fees).total), kv2: formatVND(rollOn(v.price, 'kv2', fees).total), href: `/gia-lan-banh/${m.slug}` }; })() : null,
      loan: { downPct: LOAN.downPct, down: formatVND(down), rate: formatSo(LOAN.ratePct, 1), base: versions ? `Bản ${versions[0].name}` : 'Giá thấp nhất', items: loans },
      links: {
        cost: `/chi-phi-nuoi-xe?xe=${m.slug}`,
        loan: `/tra-gop-xe-may?xe=${m.slug}.0&gia=${m.price.min}`,
        compare: peers[0] ? `/so-sanh-xe?a=${m.slug}&b=${peers[0].slug}` : null,
      },
      peers: peers.map((p) => peerView(m, p)),
      budget: budgetTable(m, peers.map((p) => p.slug)),
      faq: fq,
      sources,
      facts: facts(m).filter((f) => !f.label.startsWith('Giá')),
      specSource: (() => { const x = m.sources.find((y) => y.url === m.specs?.source) || m.sources[0]; return { name: x.name.replace(/ – .*/, ''), url: x.url, date: formatDate(x.accessed) }; })(),
      specNote: m.specs?.note || '',
    },
  };
}

// Danh sách xe: sắp theo mức ăn xăng (ít nhất trước). Lọc/sắp lại bằng JS trên trình duyệt.
export function list() {
  const cars = xe.withPage().sort((a, b) => a.fuel.l100 - b.fuel.l100);
  const types = Object.entries(xe.TYPES).map(([value, label]) => ({ value, label, count: cars.filter((c) => c.type === value).length })).filter((t) => t.count);
  const brands = [...new Set(cars.map((c) => c.brand))].map((value) => ({ value, count: cars.filter((c) => c.brand === value).length }));
  const priceHost = (c) => host(c.sources[0].url);
  const officialHosts = [...new Set(cars.filter((c) => c.official).map(priceHost))];
  const otherHosts = [...new Set(cars.filter((c) => !c.official).map(priceHost))];
  return {
    view: 'pages/xe-list',
    data: {
      ...meta({
        title: 'Danh sách xe',
        description: `Bảng giá niêm yết theo trang hãng, mức ăn xăng, dung tích bình xăng của ${cars.length} mẫu xe máy ${brands.map((b) => b.value).join(', ')}. Lọc theo loại xe và hãng.`,
        path: '/xe',
        current: '/xe',
        crumbs: [{ name: 'Xe máy', path: '/xe' }],
      }),
      count: cars.length,
      types, brands,
      hasUdc: cars.some(udc),
      officialHosts: officialHosts.join(', '), otherHosts: otherHosts.join(', '),
      dataDate: formatDate(xe.updated()),
      cars: cars.map((c) => ({
        slug: c.slug, name: c.fullName, brand: c.brand, type: c.type, typeLabel: c.typeLabel,
        stopped: c.status === 'ngung-ban',
        price: formatTrRange(c.price.min, c.price.max).replace(' tr', ''),
        priceMin: c.price.min,
        l100: formatSo(c.fuel.l100, 2) + (udc(c) ? '*' : ''),
        l100Raw: c.fuel.l100,
        tank: formatSo(c.tank, 1),
        versions: (c.versions?.length || 0) > 1 ? c.versions.length : null,
      })),
    },
  };
}
