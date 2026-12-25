// Trang ô tô: danh sách /o-to và trang mẫu xe /o-to/[ma]. Mọi giá lấy từ data/o-to.json (có nguồn + ngày tra).
import * as oto from '../models/oto.model.js';
import * as ts from '../models/oto-thongso.model.js';
import * as anh from '../models/oto-anh.model.js';
import { formatGia, formatGiaRange, formatVND } from '../models/so.js';
import { meta, formatDate, TITLE_MAX, fitDesc } from './shared.js';
import { rollOnOto, ratePct } from '../models/lanbanh-oto.model.js';
import fees from '../../data/phi-lan-banh-o-to.json' with { type: 'json' };

const host = (url) => new URL(url).hostname.replace(/^www\./, '');
const sourceView = (s) => ({ name: s.name, url: s.url, host: host(s.url), date: formatDate(s.accessed), kind: oto.KINDS[s.kind], how: s.how || '' });
const versionCount = (m) => (m.versions ? m.versions.length : 0);
// Phiên bản trùng tên mẫu xe (mẫu chỉ có 1 bản) thì không ghi tên bản
const versionName = (m, v) => (v.name === m.name ? 'Giá từ' : v.name);

// Câu ghi nguồn giá của 1 mẫu xe (dùng ở trang xe và chú thích bảng)
function priceFrom(m) {
  const dealers = m.sources.filter((s) => s.kind === 'dai-ly');
  if (!dealers.length) return `${m.label} trên trang chính hãng ${m.brand}`;
  return dealers.length > 1 ? `${m.label} thấp nhất trong các đại lý ${m.brand} đã tra` : `${m.label} trên trang đại lý ${m.brand}`;
}

// ---------- Giá lăn bánh ----------
const AREAS = Object.entries(fees.areas).map(([value, a]) => ({ value, label: a.label }));
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
// Phiên bản để tính lăn bánh: mẫu chỉ có khoảng giá thì lấy giá thấp nhất
const lbVersions = (m) => (m.versions || [{ name: m.min === m.max ? 'Giá từ' : 'Bản thấp nhất', price: m.min }])
  .map((v) => ({ name: versionName(m, v), price: v.price, dien: !!(m.dien || v.dien) }));
// Số chỗ theo bảng thông số (6–9 chỗ: bảo hiểm mức cao hơn); chưa có thông số thì tính dưới 6 chỗ
const choOf = (m) => ((ts.seats(m.slug) || 0) >= 6 ? 'tu6' : 'duoi6');
const lbOpts = (m, v, area) => ({ area, banTai: m.loai === 'ban-tai', dien: v.dien, cho: choOf(m) });
// Nguồn và cách tính từng khoản (khung "Nguồn và cách tính")
export const feeRules = () => ['truocBa', 'bienSo', 'duongBo', 'baoHiem', 'dangKiem'].map((k) => ({
  label: fees[k].label, rule: k === 'truocBa' ? `${fees[k].rule} ${fees[k].dienRule}` : fees[k].rule,
  sources: fees[k].sources.map((x) => ({ name: x.name, url: x.url, date: formatDate(x.accessed) })),
}));
// Bảng lăn bánh mọi phiên bản ở 3 nơi đăng ký
function lbTable(m) {
  return lbVersions(m).map((v) => ({ name: v.name, price: formatVND(v.price), ...Object.fromEntries(AREAS.map((a) => [a.value, formatVND(rollOnOto(v.price, lbOpts(m, v, a.value), fees).total)])) }));
}
const lbNote = (m) => [
  m.loai === 'ban-tai' ? `Bán tải tính trước bạ 60% mức xe con; chưa tính phí đường bộ, đăng kiểm (mức theo khối lượng xe).`
    : choOf(m) === 'tu6' ? `Bảo hiểm tính cho xe 6–9 chỗ (${ts.seats(m.slug)} chỗ theo bảng thông số).`
      : ts.has(m.slug) ? 'Bảo hiểm tính cho xe dưới 6 chỗ.' : 'Bảo hiểm tính cho xe dưới 6 chỗ (xe 6–9 chỗ cao hơn 393.000 đồng chưa VAT).',
  m.dien || m.versions?.some((v) => v.dien) ? 'Xe điện chạy pin: trước bạ 0%.' : '',
].filter(Boolean).join(' ');

// ---------- Ảnh (xoay 360° nếu nguồn có) ----------
export function imageView(slug) {
  const a = anh.bySlug(slug);
  if (!a) return null;
  return { src: { name: a.src.name, url: a.src.url, date: formatDate(a.src.accessed) }, version: a.version || '', colors: a.colors };
}

// ---------- Thông số kỹ thuật ----------
const cell = (v) => (v === true ? { text: 'Có', kind: 'yes' } : v === false ? { text: 'Không', kind: 'no' } : v == null || v === '' ? { text: '–', kind: 'none' } : { text: v, kind: 'text' });
const OPEN = ['Động cơ/hộp số', 'Kích thước/trọng lượng'];
// Thông số chính đầu trang: giá trị khác nhau giữa các bản thì ghi nối "/"
function specFacts(slug) {
  // Nguồn ghi lẫn "1.497" và "1,497": so theo chữ số
  const uniq = (xs) => xs.filter((x, i) => xs.findIndex((y) => y.replace(/[.,\s]/g, '') === x.replace(/[.,\s]/g, '')) === i);
  // Nhiều hơn 3 giá trị thì ghi 3 cái đầu + "…" (chi tiết ở bảng dưới)
  const list = (v) => (v.length > 3 ? [...v.slice(0, 3), '…'] : v).join(' / ') || null;
  const j = (k) => list(uniq(ts.distinct(slug, k)));
  // "113/6.300" (mã lực / vòng tua), "408 hp (300 kW)" → số đầu; nhiều bản thì ghi thấp nhất–cao nhất
  const num = (x) => Number((String(x).match(/^\s*([\d.,]+)/)?.[1] || '').replace(/\./g, '').replace(',', '.'));
  const span = (n, unit) => {
    if (!n.length) return null;
    const lo = Math.min(...n), hi = Math.max(...n), f = (x) => x.toLocaleString('vi-VN');
    return `${lo === hi ? f(lo) : `${f(lo)}–${f(hi)}`} ${unit}`;
  };
  const peak = (k, unit) => span(ts.distinct(slug, k).map(num).filter((x) => x > 0), unit);
  // Công suất: bỏ dòng công suất sạc; nguồn ghi kW ("130 kW…", nhãn "(kW)") thì giữ kW, không đổi ra mã lực
  const power = () => {
    const rows = ts.rowsOf(slug, (l) => l.startsWith('Công suất') && !/sạc|trọng lượng/i.test(l));
    const kw = ([l, v]) => /^\s*[\d.,]+\s*kW/i.test(String(v)) || (/^Công suất[^(]*\(\s*kW/i.test(l) && !/^\s*[\d.,]+\s*(hp|mã lực|ps)/i.test(String(v)));
    const all = rows.filter((r) => num(r[1]) > 0);
    if (all.length && all.every(kw)) return span(all.map((r) => num(r[1])), 'kW');
    return span(all.filter((r) => !kw(r)).map((r) => num(r[1])), 'mã lực');
  };
  const cc = j('Dung tích (cc)');
  const engine = [ts.pick(slug, 'Kiểu động cơ'), cc ? `${cc} cc` : null].filter(Boolean).join(', ');
  return [
    { label: 'Động cơ', value: engine || null },
    { label: 'Công suất', value: power() },
    { label: 'Mô-men xoắn', value: peak('Mô-men xoắn', 'Nm') },
    { label: 'Hộp số', value: j('Hộp số') },
    { label: 'Dẫn động', value: j('Hệ dẫn động') },
    { label: 'Nhiên liệu', value: j('Loại năng lượng') || (ts.pick(slug, 'Loại pin') ? 'Điện' : null) },
    { label: 'Tầm hoạt động', value: j('Tầm hoạt động') ? `${j('Tầm hoạt động')} km` : null },
    { label: 'Số chỗ', value: j('Số chỗ') },
    { label: 'Dài x rộng x cao', value: ts.pick(slug, 'Kích thước dài x rộng') ? `${ts.pick(slug, 'Kích thước dài x rộng')} mm` : null },
  ].filter((f) => f.value);
}
// Khối thông số kỹ thuật trang xe (null: nguồn chưa có mẫu này)
export function specView(slug) {
  const m = ts.bySlug(slug);
  if (!m) return null;
  const t = ts.table(slug);
  return {
    title: m.title,
    type: m.type,
    origin: m.origin,
    url: m.url,
    date: formatDate(m.accessed),
    sourceName: m.source?.name || ts.source().name,
    versions: t.versions,
    facts: specFacts(slug),
    groups: t.groups.map((g) => ({ name: g.name, open: OPEN.includes(g.name), rows: g.rows.map((r) => ({ label: r.label, cells: r.values.map(cell) })) })),
  };
}

const card = (x) => ({ name: x.fullName, href: `/o-to/${x.slug}`, price: formatGiaRange(x.min, x.max), versions: versionCount(x) });

export function detail(slug) {
  const m = oto.bySlug(slug);
  if (!m) throw new Error(`Không có xe ${slug}`);
  const nam = oto.updated().slice(0, 4);
  const range = formatGiaRange(m.min, m.max);
  const n = versionCount(m);
  const sameBrand = oto.all().filter((x) => x.brand === m.brand && x.slug !== m.slug).sort((a, b) => a.min - b.min);
  const peers = oto.pricePeers(m);
  const lb = m.lanBanh ? null : rollOnOto(lbVersions(m)[0].price, lbOpts(m, lbVersions(m)[0], 'ha-noi'), fees);
  const ld = [{
    '@context': 'https://schema.org', '@type': 'Product', name: m.fullName, brand: { '@type': 'Brand', name: m.brand }, category: 'Ô tô',
    offers: { '@type': 'AggregateOffer', priceCurrency: 'VND', lowPrice: m.min, highPrice: m.max, offerCount: n || 1 },
  }];
  return {
    view: 'pages/oto',
    data: {
      ...meta({
        title: [`${m.fullName}: giá ${nam}, các phiên bản`, `${m.fullName}: giá ${nam}`, `Giá ${m.fullName}`].find((t, i, all) => t.length <= TITLE_MAX || i === all.length - 1),
        description: fitDesc(`Giá ${m.fullName} ${nam}: ${range}${n > 1 ? `, ${n} phiên bản` : ''}. ${priceFrom(m)}, tra ngày ${formatDate(m.sources[0].accessed)}.`,
          [lb ? `Lăn bánh ở Hà Nội từ ${formatGia(lb.total)}.` : 'Chưa gồm lệ phí trước bạ, biển số, bảo hiểm.', `So với các mẫu xe khác cùng tầm giá.`]),
        path: `/o-to/${m.slug}`,
        current: '/xe',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }, { name: m.fullName, path: `/o-to/${m.slug}` }],
        ld,
      }),
      name: m.fullName,
      slug: m.slug,
      brand: m.brand,
      priceRange: range,
      subtitle: [n > 1 ? `${n} phiên bản` : null, m.dealer ? 'Giá từ trang đại lý' : 'Giá từ trang chính hãng'].filter(Boolean).join(' · '),
      stats: [
        { label: n > 1 ? 'Bản rẻ nhất' : m.max !== m.min ? 'Thấp nhất' : m.label, value: formatGia(m.min), note: n > 1 ? m.versions[0].name : m.label },
        m.max !== m.min ? { label: n > 1 ? 'Bản đắt nhất' : 'Cao nhất', value: formatGia(m.max), note: n > 1 ? m.versions[n - 1].name : m.label } : null,
        { label: 'Số phiên bản', value: n ? String(n) : '–', note: n ? 'theo trang nguồn' : 'trang nguồn không ghi từng bản' },
        { label: 'Nguồn giá', value: m.dealer ? 'Đại lý' : 'Chính hãng', note: m.sources.map((s) => host(s.url)).join(', ') },
      ].filter(Boolean),
      label: m.label,
      versions: m.versions ? m.versions.map((v) => ({ name: versionName(m, v), price: formatVND(v.price), short: formatGia(v.price),
        from: m.sources.length > 1 ? host(m.sources.find((s) => s.i === (v.src ?? m.src ?? 0)).url) : '' }))
        : [{ name: m.min === m.max ? 'Giá từ' : 'Khoảng giá', price: m.min === m.max ? formatVND(m.min) : `${formatVND(m.min)} – ${formatVND(m.max)}`, short: range, from: '' }],
      multiSource: m.sources.length > 1 && !!m.versions,
      priceFrom: priceFrom(m),
      note: m.note,
      dataDate: formatDate(oto.updated()),
      sources: m.sources.map(sourceView),
      sameBrand: sameBrand.map(card),
      peers: peers.map((x) => ({ ...card(x), brand: x.brand })),
      listHref: `/o-to?hang=${encodeURIComponent(m.brand)}`,
      lanBanh: m.lanBanh ? { skip: m.lanBanh } : { areas: AREAS, rows: lbTable(m), note: lbNote(m), href: `/gia-lan-banh-o-to?xe=${m.slug}` },
      specs: specView(m.slug),
      images: imageView(m.slug),
      compareHref: `/so-sanh-o-to?a=${m.slug}&b=${(peers[0] || sameBrand[0] || m).slug}`,
    },
  };
}

// Danh sách ô tô: sắp theo giá thấp nhất. Lọc hãng, tầm giá bằng JS trên trình duyệt.
export function list() {
  const cars = oto.all().sort((a, b) => a.min - b.min);
  const brands = oto.brands().map((b) => ({ value: b.name, count: cars.filter((c) => c.brand === b.name).length })).sort((a, b) => a.value.localeCompare(b.value, 'vi'));
  const bands = oto.BANDS.map((b) => ({ value: b.value, label: b.label, count: cars.filter((c) => oto.bandOf(c.min) === b.value).length })).filter((b) => b.count);
  const officialBrands = oto.brands().filter((b) => b.sources.every((s) => s.kind === 'chinh-hang')).map((b) => b.name);
  const dealerBrands = oto.brands().filter((b) => b.sources.some((s) => s.kind === 'dai-ly')).map((b) => b.name);
  const nam = oto.updated().slice(0, 4);
  return {
    view: 'pages/oto-list',
    data: {
      ...meta({
        title: `Giá xe ô tô ${nam}: ${brands.length} hãng, ${cars.length} mẫu xe`,
        description: fitDesc(`Bảng giá xe ô tô ${nam} của ${brands.length} hãng: ${brands.slice(0, 6).map((b) => b.value).join(', ')}… Mỗi mẫu xe có giá từng phiên bản, link nguồn và ngày tra.`,
          ['Lọc theo hãng và tầm giá.']),
        path: '/o-to',
        current: '/xe',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }],
      }),
      count: cars.length,
      brands, bands,
      officialBrands: officialBrands.join(', '),
      dealerBrands: dealerBrands.join(', '),
      dataDate: formatDate(oto.updated()),
      cars: cars.map((c) => ({
        slug: c.slug, name: c.fullName, brand: c.brand, band: oto.bandOf(c.min),
        price: formatGiaRange(c.min, c.max), priceMin: c.min,
        versions: versionCount(c), dealer: c.dealer,
      })),
    },
  };
}

// /gia-lan-banh-o-to: chọn mẫu, phiên bản, nơi đăng ký → giá lăn bánh. Số dựng sẵn cho mẫu mặc định, trình duyệt tính lại.
export const LB_DEFAULT = { xe: 'toyota-vios', area: 'ha-noi' };
export function lanBanh() {
  const cars = oto.all().filter((m) => !m.lanBanh);
  const brands = [...new Set(cars.map((m) => m.brand))].sort((a, b) => a.localeCompare(b, 'vi'));
  const d = LB_DEFAULT, m0 = oto.bySlug(d.xe);
  const r0 = rollOnOto(lbVersions(m0)[0].price, lbOpts(m0, lbVersions(m0)[0], d.area), fees);
  const skipped = oto.all().filter((m) => m.lanBanh).map((m) => `${m.fullName} (${m.lanBanh})`);
  return {
    view: 'pages/gia-lan-banh-o-to',
    data: {
      ...meta({
        title: 'Giá lăn bánh ô tô: trước bạ, biển số, phí đường bộ',
        description: fitDesc(`Tính giá lăn bánh ô tô ${cars.length} mẫu xe, ${brands.length} hãng: giá niêm yết + trước bạ (Hà Nội 12%, nơi khác 10%, xe điện 0%) + biển số + phí đường bộ + bảo hiểm.`, ['Mỗi khoản có nguồn và ngày tra.']),
        path: '/gia-lan-banh-o-to',
        current: '/gia-lan-banh',
        crumbs: [{ name: 'Giá lăn bánh', path: '/gia-lan-banh' }, { name: 'Ô tô', path: '/gia-lan-banh-o-to' }],
      }),
      groups: brands.map((b) => ({ brand: b, cars: cars.filter((c) => c.brand === b).sort((x, y) => x.min - y.min).map((c) => ({ slug: c.slug, label: c.name })) })),
      def: d,
      defTotal: formatVND(r0.total),
      areas: AREAS,
      rates: fees.truocBa.rates.map((r) => ({ value: r, label: ratePct(r) })),
      feeRules: feeRules(),
      note: fees.note,
      skipped: skipped.join(', '),
      dataDate: formatDate(fees.updated),
      clientJson: json({ fees, cars: Object.fromEntries(cars.map((c) => [c.slug, { name: c.fullName, banTai: c.loai === 'ban-tai', cho: choOf(c), versions: lbVersions(c) }])) }),
    },
  };
}

// ---------- So sánh 2 ô tô (/so-sanh-o-to) ----------
// Trang dựng sẵn cặp mặc định; đổi xe thì trình duyệt tải dữ liệu trang /o-to/<mã> (tệp .data dựng sẵn).
export const SS_DEFAULT = { a: 'toyota-vios', b: 'honda-city' };
export function soSanh() {
  const cars = oto.all();
  const brands = [...new Set(cars.map((m) => m.brand))].sort((a, b) => a.localeCompare(b, 'vi'));
  const withSpecs = cars.filter((m) => ts.has(m.slug)).length;
  return {
    view: 'pages/so-sanh-o-to',
    data: {
      ...meta({
        title: 'So sánh 2 ô tô: giá, lăn bánh, thông số',
        description: fitDesc(`So sánh 2 mẫu ô tô trong ${cars.length} mẫu, ${brands.length} hãng: giá niêm yết, giá lăn bánh ở Hà Nội, TP.HCM, động cơ, kích thước, trang bị an toàn từng phiên bản.`, ['Chép link để gửi người khác.']),
        path: '/so-sanh-o-to',
        current: '/so-sanh-xe',
        crumbs: [{ name: 'So sánh xe', path: '/so-sanh-xe' }, { name: 'Ô tô', path: '/so-sanh-o-to' }],
      }),
      groups: brands.map((b) => ({ brand: b, cars: cars.filter((c) => c.brand === b).sort((x, y) => x.min - y.min).map((c) => ({ slug: c.slug, label: c.name })) })),
      def: SS_DEFAULT,
      a: detail(SS_DEFAULT.a).data,
      b: detail(SS_DEFAULT.b).data,
      withSpecs,
      total: cars.length,
      specSource: ts.source(),
    },
  };
}
