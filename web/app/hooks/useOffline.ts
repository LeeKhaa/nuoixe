// Nút "Lưu vào máy" trên trang thi thử: đăng ký service worker (/sw.js, chỉ phần /thi-bang-lai…) và lưu hình câu hỏi
// bằng Cache API ngay trên máy người dùng. Không gửi gì đi. Kho hình trùng tên với app/offline/sw.js.
import { useEffect, useRef, useState } from 'react';
import { offlineOk, registerSw } from '../lib/gplx-store';
import { dem } from './useToolPage';

const IMG = 'thi-anh-v1';
type State = 'idle' | 'none' | 'saving' | 'done' | 'fail';

export function useOffline(questions: { id: number; img?: unknown }[]) {
  const [state, setState] = useState<State>('idle');
  const [text, setText] = useState('');
  const urls = useRef<string[]>([]);
  const reg = useRef<Promise<unknown> | null>(null);

  const missing = async (cache: Cache) => (await Promise.all(urls.current.map(async (u) => ((await cache.match(u)) ? null : u)))).filter(Boolean) as string[];
  const done = () => { setState('done'); setText(`Trang thi thử và ${urls.current.length} hình câu hỏi đã có trong máy. Mất mạng vẫn mở trang này để thi được.`); };

  useEffect(() => {
    // Khung hiện sẵn trong HTML (để trang không xê dịch); trình duyệt không hỗ trợ thì ẩn
    if (!offlineOk()) { setState('none'); return; }
    reg.current = registerSw();
    urls.current = [...new Set(questions.filter((q) => q.img).map((q) => `/img/thi-bang-lai/c${q.id}.webp`))];
    (async () => { const cache = await caches.open(IMG); if (!(await missing(cache)).length && (await reg.current)) done(); })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setState('saving');
    navigator.storage?.persist?.().catch(() => {});
    const cache = await caches.open(IMG);
    const queue = await missing(cache);
    const all = urls.current.length;
    let n = all - queue.length, fail = 0;
    const step = () => setText(`Đang lưu ${n}/${all} hình…`);
    step();
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let u = queue.shift(); u; u = queue.shift()) {
        try { const r = await fetch(u); if (!r.ok) throw new Error(String(r.status)); await cache.put(u, r); n++; step(); } catch { fail++; }
      }
    }));
    // Trang và CSS/JS do service worker lưu lúc cài: chờ nó sẵn sàng (tối đa 15 giây)
    const ready = await Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 15000))]);
    if (!fail && ready) { done(); dem('ev:thi.luu-may', true); return; }
    setState('fail');
    setText(`Chưa lưu xong (${n}/${all} hình). Kiểm tra mạng rồi bấm thử lại.`);
  };
  return { state, text, save };
}
