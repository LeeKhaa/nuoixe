// Tìm bài không dấu trên trang danh sách blog. Blog nhiều trang: trang chỉ có 30 bài, nên khi tìm thì tải
// danh sách mọi bài (/blog/tim-bai.json). Ô tìm giữ trong địa chỉ (?q=), phím "/" để tới ô tìm, Esc để xoá.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PostCard } from '../types/blog';
import { fold } from '../lib/text';

export function useBlogSearch(posts: PostCard[], pages: number) {
  const [q, setQ] = useState('');
  const [index, setIndex] = useState<PostCard[] | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const term = fold(q.trim());
  const multi = pages > 1;

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const old = p.get('muc'); // link cũ /blog?muc=… → trang chuyên mục
    if (old && /^[a-z-]+$/.test(old)) { location.replace(`/blog/chuyen-muc/${old}`); return; }
    setQ(p.get('q') || '');
  }, []);

  useEffect(() => {
    if (!multi || !term || index) return;
    fetch('/blog/tim-bai.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(setIndex).catch(() => {});
  }, [multi, term, index]);

  useEffect(() => {
    const url = location.pathname + (q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '');
    if (url !== location.pathname + location.search) history.replaceState(null, '', url);
  }, [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); input.current?.focus(); }
      if (e.key === 'Escape' && t === input.current) setQ('');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Kết quả: chưa tải xong danh sách mọi bài thì tìm tạm trong trang này
  const hits = useMemo(() => (term ? (multi && index ? index : posts).filter((p) => p.find?.includes(term)) : null), [term, multi, index, posts]);
  const clear = () => { setQ(''); input.current?.focus(); };
  return { q, setQ, term, hits, input, clear };
}
