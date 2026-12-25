// Trang ô tô: danh sách /o-to và trang mẫu xe /o-to/[ma]. Mọi giá lấy từ data/o-to.json (có nguồn + ngày tra).
import * as oto from '../models/oto.model.js';
import { formatGia, formatGiaRange, formatVND } from '../models/so.js';
import { meta, formatDate, TITLE_MAX, fitDesc } from './shared.js';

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

const card = (x) => ({ name: x.fullName, href: `/o-to/${x.slug}`, price: formatGiaRange(x.min, x.max), versions: versionCount(x) });

export function detail(slug) {
  const m = oto.bySlug(slug);
  if (!m) throw new Error(`Không có xe ${slug}`);
  const nam = oto.updated().slice(0, 4);
  const range = formatGiaRange(m.min, m.max);
  const n = versionCount(m);
  const sameBrand = oto.all().filter((x) => x.brand === m.brand && x.slug !== m.slug).sort((a, b) => a.min - b.min);
  const peers = oto.pricePeers(m);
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
          ['Chưa gồm lệ phí trước bạ, biển số, bảo hiểm.', `So với các mẫu xe khác cùng tầm giá.`]),
        path: `/o-to/${m.slug}`,
        current: '/xe',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }, { name: m.fullName, path: `/o-to/${m.slug}` }],
        ld,
      }),
      name: m.fullName,
      brand: m.brand,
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
