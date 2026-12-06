// Trang chủ là trang tĩnh: cập nhật theo ngày xem (giờ Việt Nam) kỳ điều chỉnh giá xăng tới và trạng thái các mốc quy định.
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const fmt = (iso) => iso.split('-').reverse().join('/');

const next = document.getElementById('hm-next');
if (next && next.dataset.iso < today) {
  const d = new Date(`${today}T00:00:00Z`);
  while (d.getUTCDay() !== 4) d.setUTCDate(d.getUTCDate() + 1);
  next.textContent = `Thứ Năm ${fmt(d.toISOString().slice(0, 10))}`;
}

document.querySelectorAll('.hm-tl li[data-date]').forEach((li) => {
  if (li.dataset.date > today) return;
  const b = li.querySelector('[data-status]');
  b.textContent = 'Đã áp dụng';
  b.classList.replace('badge--warning', 'badge--success');
});

// Khung có hơn 4 dòng: chỉ hiện vừa 4 dòng, phần còn lại cuộn trong khung
const ROWS = 4;
function fitRows() {
  document.querySelectorAll('.hm-scroll').forEach((box) => {
    const rows = box.querySelectorAll('tbody tr, li');
    if (rows.length <= ROWS) { box.style.maxHeight = 'none'; return; }
    box.style.maxHeight = `${rows[ROWS].getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop}px`;
  });
}
fitRows();
document.fonts?.ready.then(fitRows);
addEventListener('resize', fitRows);
