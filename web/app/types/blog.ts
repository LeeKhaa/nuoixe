// Bài blog dạng thẻ (danh sách, bài liên quan) do app/controllers/blog.controller.js trả về
export interface PostCard {
  slug?: string; href: string; title: string; description?: string;
  category: string; categoryLabel: string; catHref: string;
  thumb?: string | null; thumbSet?: string | null;
  date: string; dateText?: string; updated?: string;
  find?: string; top?: boolean; eager?: boolean; big?: boolean; small?: boolean;
}
export interface Cat { key: string; label: string; count: number; href: string; current: boolean; icon?: string }
export interface Tool { href: string; name?: string; title?: string; desc?: string; icon?: string }
export interface Pager { items: { n?: number; href?: string; current?: boolean; gap?: boolean }[]; prev: string | null; next: string | null }
export interface TocItem { id: string; title: string }
