// Kiểu dữ liệu các trang ô tô (app/controllers/oto-view.js)
import type { PageData } from '../../types/page';
import type { CarImages } from './Car360';

export type Card = { slug: string; name: string; brand: string; href: string; thumb: string | null; price: string; lb: string | null; body: string | null; fuel: string; seats: string | null; versions: number };
export type Cell = { text: string; kind: 'yes' | 'no' | 'none' | 'text' };
export type Specs = {
  title: string; origin: string | null; sold: boolean; missing: string[]; versions: string[]; facts: { label: string; value: string }[];
  groups: { name: string; open: boolean; rows: { label: string; cells: Cell[] }[] }[];
};
export type Src = { name: string; url: string; date: string };
export type AreaKey = 'ha-noi' | 'tp-hcm' | 'tinh-khac';
export type Area = { value: AreaKey; label: string };
export type PriceRow = { name: string; price: string } & Partial<Record<AreaKey, string>>;
export type Numbers = { min: number; lb: number | null; seats: number | null; l100: number | null; hp: number | null; coSo: number | null };
export type CarDetail = PageData & {
  name: string; slug: string; brand: string; brandHref: string; tags: string[]; priceRange: string; lb: string | null; lbSkip: string | null;
  price: { label: string; value: string; range: string | null }; areas: Area[]; rows: PriceRow[]; note: string | null; moreNote: string; num: Numbers;
  sources: Src[]; specs: Specs | null; specSource: Src | null; images: CarImages | null; peers: Card[]; pairs: { href: string; label: string }[]; sameBrand: Card[]; sameBrandCount: number;
  links: { lanBanh: string | null; traGop: string; chiPhi: string | null; soSanh: string };
};
export type Group = { brand: string; cars: { slug: string; label: string }[] };
