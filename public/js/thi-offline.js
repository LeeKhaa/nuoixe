// Thi bằng lái khi mất mạng: đăng ký service worker (/sw.js, chỉ phần /thi-bang-lai…) và nút lưu hình câu hỏi vào máy.
// Lưu bằng Cache API của trình duyệt, ngay trên máy người dùng. Không gửi gì đi.
const IMG = 'thi-anh-v1'; // trùng tên kho trong app/offline/sw.js
const ok = 'serviceWorker' in navigator && 'caches' in window;

export function register() {
  if (!ok) return null;
  return navigator.serviceWorker.register('/sw.js', { scope: '/thi-bang-lai' }).catch(() => null);
}

const imgUrl = (q) => `/img/thi-bang-lai/c${q.id}.webp`;

// Nút "Lưu vào máy" trên trang thi thử. questions: các câu của loại bằng đang xem.
export async function offlineCard(box, questions) {
  if (!box) return;
  // Khung hiện sẵn từ HTML (js-only) để không đẩy nội dung khi JS chạy xong; trình duyệt không hỗ trợ thì ẩn
  if (!ok) { box.hidden = true; return; }
  const reg = register();
  const urls = [...new Set(questions.filter((q) => q.img).map(imgUrl))];
  const btn = box.querySelector('[data-r="off-save"]'), text = box.querySelector('[data-r="off-text"]'), title = box.querySelector('[data-r="off-title"]');
  const cache = await caches.open(IMG);
  const missing = async () => (await Promise.all(urls.map(async (u) => ((await cache.match(u)) ? null : u)))).filter(Boolean);
  const done = () => {
    box.classList.add('is-done');
    title.textContent = 'Đã lưu để thi khi không có mạng';
    text.textContent = `Trang thi thử và ${urls.length} hình câu hỏi đã có trong máy. Mất mạng vẫn mở trang này để thi được.`;
    btn.remove(); // .btn có display riêng nên thuộc tính hidden không ẩn được
    box.querySelector('svg path')?.setAttribute('d', 'M5 12l5 5 9-10'); // biểu tượng tải xuống → dấu tích
  };
  if (!(await missing()).length && (await reg)) { done(); return; }
  btn.addEventListener('click', async () => {
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    navigator.storage?.persist?.().catch(() => {});
    const todo = await missing();
    let n = urls.length - todo.length, fail = 0;
    const step = () => { text.textContent = `Đang lưu ${n}/${urls.length} hình…`; };
    step();
    const queue = todo.slice();
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let u = queue.shift(); u; u = queue.shift()) {
        try { const r = await fetch(u); if (!r.ok) throw new Error(r.status); await cache.put(u, r); n++; step(); } catch { fail++; }
      }
    }));
    // Trang và CSS/JS do service worker lưu lúc cài: chờ nó sẵn sàng (tối đa 15 giây)
    const ready = await Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 15000))]);
    btn.disabled = false; btn.removeAttribute('aria-busy');
    if (!fail && ready) { done(); window.NuoiXe?.dem?.('ev:thi.luu-may', true); return; }
    text.textContent = `Chưa lưu xong (${n}/${urls.length} hình). Kiểm tra mạng rồi bấm thử lại.`;
    btn.textContent = 'Thử lại';
  });
}
