// Trang ô tô: danh sách /o-to, trang hãng /o-to/hang/<hãng>, theo nhu cầu /o-to/loai/<nhóm>, trang mẫu xe /o-to/<mã>.
// Mọi giá lấy từ data/o-to.json (có nguồn + ngày tra). Công cụ (lăn bánh, so sánh, trả góp…): oto-congcu.controller.js.
import * as oto from '../models/oto.model.js';
import * as loc from '../models/oto-loc.model.js';
import { formatGia, formatGiaRange } from '../models/so.js';
import { site } from '../config.js';
import { meta, formatDate, TITLE_MAX, fitDesc } from './shared.js';
import * as v from './oto-view.js';

const YEAR = () => oto.updated().slice(0, 4);
const brandHref = (name) => `/o-to/hang/${oto.brandSlug(name)}`;
// Hãng chặn máy chủ thì giá lấy ở đại lý ủy quyền: trang phải ghi rõ
const dealerNote = (m) => {
  const n = m.sources.filter((s) => s.kind === 'dai-ly').length;
  if (!n) return null;
  return n > 1 ? `Giá thấp nhất trong ${n} đại lý ${m.brand} đã tra.` : `Giá đại lý ${m.brand} công bố.`;
};
const byPrice = (a, b) => a.min - b.min;
const fitTitle = (list) => list.find((t) => t.length <= TITLE_MAX) || list.at(-1);

export function detail(slug) {
  const m = oto.bySlug(slug);
  if (!m) throw new Error(`Không có xe ${slug}`);
  const nam = YEAR(), n = v.versionCount(m), range = formatGiaRange(m.min, m.max), lb = v.lbFrom(m);
  const specs = v.specView(m), images = v.imageView(slug), seats = loc.seatsOf(m);
  const fact = (l) => specs?.facts.find((f) => f.label === l)?.value;
  const power = fact('Công suất');
  const peers = oto.pricePeers(m);
  const sameBrand = oto.all().filter((x) => x.brand === m.brand && x.slug !== m.slug).sort(byPrice);
  const path = `/o-to/${m.slug}`;
  const ld = [{
    '@context': 'https://schema.org', '@type': ['Product', 'Car'], name: m.fullName, url: site.url + path, category: 'Ô tô',
    brand: { '@type': 'Brand', name: m.brand }, model: m.name,
    ...(images ? { image: site.url + images.colors[0].img } : {}),
    ...(v.bodyLabel(m) ? { bodyType: v.bodyLabel(m) } : {}),
    fuelType: v.fuelLabel(m),
    ...(seats ? { vehicleSeatingCapacity: seats.max } : {}),
    offers: { '@type': 'AggregateOffer', priceCurrency: 'VND', lowPrice: m.min, highPrice: m.max, offerCount: n || 1 },
  }];
  return {
    view: 'pages/oto',
    data: {
      ...meta({
        css: v.CSS,
        title: fitTitle([`Giá xe ${m.fullName} ${nam}: lăn bánh, thông số`, `Giá xe ${m.fullName} ${nam}, lăn bánh`, `Giá xe ${m.fullName} ${nam}`, `Giá ${m.fullName}`]),
        description: fitDesc(`Giá xe ${m.fullName} ${nam}: ${range}${n > 1 ? `, ${n} phiên bản` : ''}.${lb ? ` Lăn bánh ở Hà Nội từ ${formatGia(lb)}.` : ''}`, [
          [v.bodyLabel(m), v.seatsLabel(m), power].filter(Boolean).length ? `${[v.bodyLabel(m), v.seatsLabel(m), power && `công suất ${power}`].filter(Boolean).join(', ')}.` : null,
          'Ảnh, thông số từng phiên bản, xe cùng tầm giá.', 'Ảnh và thông số từng phiên bản.', `Tra ngày ${formatDate(m.sources[0].accessed)}.`,
        ]),
        path,
        current: '/xe',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }, { name: m.brand, path: brandHref(m.brand) }, { name: m.fullName, path }],
        ld,
      }),
      name: m.fullName,
      slug: m.slug,
      brand: m.brand,
      brandHref: brandHref(m.brand),
      tags: [v.bodyLabel(m), v.fuelLabel(m), v.seatsLabel(m), n > 1 ? `${n} phiên bản` : null].filter(Boolean),
      price: { label: m.min === m.max ? 'Giá niêm yết' : 'Giá niêm yết từ', value: formatGia(m.min), range: m.max > m.min ? range : null },
      priceRange: range,
      lb: lb ? formatGia(lb) : null,
      lbSkip: m.lanBanh || null,
      areas: m.lanBanh ? [] : v.AREAS,
      rows: v.priceRows(m),
      note: dealerNote(m),
      moreNote: [m.note, v.lbNote(m)].filter(Boolean).join(' '),
      sources: m.sources.map(v.sourceView),
      specs,
      num: v.numbers(m),
      specSource: v.specSource(m.slug),
      images,
      peers: peers.map(v.card),
      pairs: v.pairsOf(m.slug),
      sameBrand: sameBrand.slice(0, 8).map(v.card),
      sameBrandCount: sameBrand.length + 1,
      links: {
        lanBanh: m.lanBanh ? null : `/gia-lan-banh-o-to?xe=${m.slug}`,
        traGop: `/tra-gop-o-to?xe=${m.slug}`,
        chiPhi: m.lanBanh || m.loai === 'ban-tai' ? null : `/chi-phi-nuoi-o-to?xe=${m.slug}`,
        soSanh: `/so-sanh-o-to?a=${m.slug}&b=${(peers[0] || sameBrand[0] || m).slug}`,
      },
    },
  };
}

// Dữ liệu lọc của một mẫu (trang danh sách): mã kiểu dáng, nhiên liệu, số chỗ nhiều nhất, tầm giá
const filterView = (m) => ({ ...v.card(m), min: m.min, band: oto.bandOf(m.min), kieu: loc.bodyOf(m), fuels: loc.fuelsOf(m), maxSeats: loc.seatsOf(m)?.max || 0 });
const brandLinks = () => oto.brands().map((b) => ({ name: b.name, href: brandHref(b.name), count: oto.all().filter((m) => m.brand === b.name).length }))
  .sort((a, b) => a.name.localeCompare(b.name, 'vi'));

// /o-to: mọi mẫu, sắp theo giá thấp nhất. Lọc, tìm bằng JS trên trình duyệt.
export function list() {
  const cars = oto.all().sort(byPrice).map(filterView);
  const brands = brandLinks();
  const options = (all, key) => Object.entries(all).map(([value, label]) => ({ value, label })).filter((o) => cars.some((c) => (Array.isArray(c[key]) ? c[key].includes(o.value) : c[key] === o.value)));
  return {
    view: 'pages/oto-list',
    data: {
      ...meta({
        css: v.CSS,
        title: `Giá xe ô tô ${YEAR()}: ${brands.length} hãng, ${cars.length} mẫu xe`,
        description: fitDesc(`Bảng giá xe ô tô ${YEAR()}: ${cars.length} mẫu của ${brands.length} hãng ${['Toyota', 'Hyundai', 'Kia', 'VinFast', 'Honda'].join(', ')}… kèm giá lăn bánh, kiểu dáng, nhiên liệu.`, ['Lọc theo hãng, tầm giá, số chỗ.']),
        path: '/o-to',
        current: '/xe',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }],
      }),
      cars,
      brands,
      groups: groupLinks(),
      bands: oto.BANDS.map(({ value, label }) => ({ value, label })),
      bodies: options(loc.KIEU, 'kieu'),
      fuels: options(loc.FUELS, 'fuels'),
      dataDate: formatDate(oto.updated()),
    },
  };
}

const listLd = (name, models) => ({
  '@context': 'https://schema.org', '@type': 'ItemList', name, numberOfItems: models.length,
  itemListElement: models.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: m.fullName, url: `${site.url}/o-to/${m.slug}` })),
});

// /o-to/hang/<hãng>: bảng giá mọi phiên bản của một hãng (giá niêm yết + lăn bánh)
export function brand(slug) {
  const b = oto.brands().find((x) => oto.brandSlug(x.name) === slug);
  if (!b) throw new Error(`Không có hãng ${slug}`);
  const models = oto.all().filter((m) => m.brand === b.name).sort(byPrice);
  const nam = YEAR(), lo = models[0], hi = models.reduce((a, x) => (x.max > a.max ? x : a));
  const n = models.reduce((s, m) => s + v.versionCount(m), 0);
  const path = brandHref(b.name);
  const ld = [listLd(`Bảng giá xe ô tô ${b.name} ${nam}`, models)];
  return {
    view: 'pages/oto-hang',
    data: {
      ...meta({
        css: v.CSS,
        title: fitTitle([`Bảng giá xe ${b.name} ${nam}: ${models.length} mẫu, giá lăn bánh`, `Bảng giá xe ${b.name} ${nam}, giá lăn bánh`]),
        description: fitDesc(`Bảng giá xe ô tô ${b.name} ${nam}: ${models.length} mẫu${n > models.length ? `, ${n} phiên bản` : ''}, rẻ nhất ${lo.name} từ ${formatGia(lo.min)}, đắt nhất ${hi.name} ${formatGia(hi.max)}.`,
          ['Giá niêm yết và giá lăn bánh ở Hà Nội, TP.HCM.', 'Có giá lăn bánh.']),
        path,
        current: '/xe',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }, { name: b.name, path }],
        ld,
      }),
      brand: b.name,
      label: b.label,
      note: b.note || '',
      areas: v.AREAS.slice(0, 2),
      models: models.map((m) => ({ ...v.card(m), rows: v.priceRows(m) })),
      sources: b.sources.map(v.sourceView),
      brands: brandLinks(),
    },
  };
}

// /o-to/loai/<nhóm>: xe theo nhu cầu (tầm giá, số chỗ, kiểu dáng, nhiên liệu), sắp theo giá thấp nhất
const groupHref = (g) => `/o-to/loai/${g.slug}`;
const groupLinks = () => loc.NHOM.map((g) => ({ name: g.short, href: groupHref(g), count: loc.inNhom(g, oto.all()).length }));
export function group(slug) {
  const g = loc.NHOM.find((x) => x.slug === slug);
  if (!g) throw new Error(`Không có nhóm ${slug}`);
  const models = loc.inNhom(g, oto.all()).sort(byPrice), lo = models[0], nam = YEAR(), path = groupHref(g);
  const brands = [...new Set(models.map((m) => m.brand))];
  return {
    view: 'pages/oto-loai',
    data: {
      ...meta({
        css: v.CSS,
        title: fitTitle([`${g.name} ${nam}: giá ${models.length} mẫu, giá lăn bánh`, `${g.name} ${nam}: bảng giá ${models.length} mẫu`]),
        description: fitDesc(`${g.name} ${nam}: ${models.length} mẫu của ${brands.length} hãng, rẻ nhất ${lo.fullName} từ ${formatGia(lo.min)}.`,
          ['Giá niêm yết, giá lăn bánh ở Hà Nội, kiểu dáng, nhiên liệu và số chỗ từng xe.', 'Kèm số chỗ, giá lăn bánh ở Hà Nội.', 'So giá niêm yết từng xe.']),
        path,
        current: '/xe',
        crumbs: [{ name: 'Ô tô', path: '/o-to' }, { name: g.name, path }],
        ld: [listLd(`${g.name} ${nam}`, models)],
      }),
      name: g.name,
      href: path,
      cars: models.map(v.card),
      groups: groupLinks(),
      dataDate: formatDate(oto.updated()),
    },
  };
}
