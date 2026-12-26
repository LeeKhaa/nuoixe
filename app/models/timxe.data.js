// Dữ liệu cho công cụ tìm xe (chỉ chạy lúc build): gom xe máy xăng, xe máy điện và ô tô về một dạng cho timxe.model.js.
// Số nào nguồn không ghi thì để null, không đoán.
import * as xe from './xe.model.js';
import * as oto from './oto.model.js';
import * as loc from './oto-loc.model.js';
import xeDien from '../../data/xe-dien.json' with { type: 'json' };

// Bản nào có ABS: nguồn ghi "có" / "không" cho cả mẫu, hoặc "ABS ở bản Đặc biệt, Giới hạn"
function absOf(m, name) {
  const b = m.specs?.brake;
  if (b?.abs === 'co') return true;
  if (b?.abs === 'khong') return false;
  const names = b?.text?.match(/ở bản (.+)$/)?.[1].split(/,\s*|\s+và\s+/);
  return names?.every((n) => m.versions.some((v) => v.name === n)) ? names.includes(name) : null;
}
const petrol = () => xe.withPage().filter((m) => m.status === 'dang-ban').map((m) => ({
  slug: m.slug, name: m.fullName, brand: m.brand, type: m.type, href: `/xe/${m.slug}`, udc: m.fuel.method === 'udc',
  cc: m.cc, seat: m.specs?.seatHeight ?? null, kg: m.specs?.weight?.kg ?? null,
  versions: (m.versions?.length ? m.versions : [{ name: '', price: m.price.min }]).map((v) => ({
    name: v.name, price: v.price, fuel: 'xang', use: m.fuel.l100, power: m.specs?.power?.kw ?? null, abs: absOf(m, v.name),
  })),
}));

// Xe máy điện: đều là xe ga không số nên xếp vào "Tay ga". Phanh trước tang trống thì chắc chắn không có ABS.
const maxNum = (s) => { const n = String(s || '').match(/\d+(\.\d+)?/g)?.map(Number); return n ? Math.max(...n) : null; };
const electric = () => xeDien.models.filter((m) => m.price > 0).map((m) => ({
  slug: m.slug, name: `${m.brand} ${m.name}`, brand: m.brand, type: 'tay-ga', electric: true,
  href: '/xe-dien-hay-xe-xang#bang-gia-xe-dien',
  seat: null, kg: maxNum(m.weight),
  versions: [{
    name: '', price: m.price, fuel: 'dien', use: m.whkm ? Math.round(m.whkm * 10) / 100 : null,
    power: m.maxPower ? maxNum(m.maxPower.replace(/,/g, '')) / 1000 : null,
    abs: /ABS/.test(m.brake || '') ? true : /^(phanh )?tang trống/i.test(m.brake || '') ? false : null,
  }],
}));
export const bikes = () => [...petrol(), ...electric()];

// Ô tô con và bán tải; bỏ xe tải van, xe 16 chỗ (data/o-to.json ghi ở "lanBanh")
export const cars = () => oto.all().filter((m) => !m.lanBanh).map((m) => ({
  slug: m.slug, name: m.fullName, brand: m.brand, type: loc.bodyOf(m), banTai: m.loai === 'ban-tai', href: `/o-to/${m.slug}`, fuels: loc.fuelsOf(m),
  versions: loc.versionFacts(m),
}));
