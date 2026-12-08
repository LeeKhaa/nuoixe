// Trang Bảng ô số liệu: chọn xe, tìm ô, bấm Chép để lấy {{khóa}} dán vào bài.
const car = document.getElementById('sl-car');
const q = document.getElementById('sl-q');
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase();

car?.addEventListener('change', () => {
  document.querySelectorAll('[data-car]').forEach((t) => { t.hidden = t.dataset.car !== car.value; });
});
q?.addEventListener('input', () => {
  const words = fold(q.value).split(/\s+/).filter(Boolean);
  document.querySelectorAll('tr[data-q]').forEach((tr) => {
    const text = fold(tr.dataset.q);
    tr.hidden = !words.every((w) => text.includes(w));
  });
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  const text = `{{${b.dataset.copy}}}`;
  try { await navigator.clipboard.writeText(text); } catch { /* trình duyệt chặn: vẫn hiện để chép tay */ }
  const old = b.textContent;
  b.textContent = 'Đã chép';
  setTimeout(() => { b.textContent = old; }, 1500);
});
