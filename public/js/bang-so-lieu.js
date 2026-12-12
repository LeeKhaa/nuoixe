// Trang Bảng ô số liệu: chọn xe, tìm ô, bấm Chép để lấy {{khóa}} dán vào bài.
const car = document.getElementById('sl-car');
const q = document.getElementById('sl-q');
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase();

// Số của mọi xe nằm trong khối JSON; chỉ bảng của xe đang chọn được dựng (trang nhẹ hơn nhiều so với dựng sẵn ~70 bảng).
const data = JSON.parse(document.getElementById('sl-car-data')?.textContent || '{}');
const body = document.getElementById('sl-car-rows');
const cell = (tag, text, cls) => { const el = document.createElement(tag); if (cls) el.className = cls; el.textContent = text; return el; };

function filter() {
  const words = fold(q?.value || '').split(/\s+/).filter(Boolean);
  document.querySelectorAll('tr[data-q]').forEach((tr) => {
    const text = fold(tr.dataset.q);
    tr.hidden = !words.every((w) => text.includes(w));
  });
}
car?.addEventListener('change', () => {
  const values = data.values?.[car.value];
  if (!values || !body) return;
  body.replaceChildren(...data.keys.map((k, i) => {
    const key = `${car.value}.${k}`;
    const tr = document.createElement('tr');
    tr.dataset.q = `${key} ${data.notes[i]}`;
    const code = cell('td', ''); code.append(cell('code', `{{${key}}}`));
    const btn = cell('button', 'Chép', 'btn btn--secondary btn--sm'); btn.type = 'button'; btn.dataset.copy = key;
    const act = cell('td', ''); act.append(btn);
    tr.append(code, cell('td', data.notes[i]), cell('td', String(values[i]), 'is-num'), act);
    return tr;
  }));
  filter();
});
q?.addEventListener('input', filter);
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  const text = `{{${b.dataset.copy}}}`;
  try { await navigator.clipboard.writeText(text); } catch { /* trình duyệt chặn: vẫn hiện để chép tay */ }
  const old = b.textContent;
  b.textContent = 'Đã chép';
  setTimeout(() => { b.textContent = old; }, 1500);
});
