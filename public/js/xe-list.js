// Lọc theo loại xe và sắp xếp bảng danh sách xe (không có JS thì bảng vẫn đủ, sắp theo ăn xăng).
const tools = document.getElementById('xe-tools');
const tbody = document.getElementById('xe-rows');
const rows = [...tbody.rows];
const chips = [...tools.querySelectorAll('[data-type]')];
const sort = document.getElementById('sx');
let type = '';

function apply() {
  const key = sort.value;
  const cmp = key === 'name' ? (a, b) => a.dataset.name.localeCompare(b.dataset.name, 'vi')
    : (a, b) => Number(a.dataset[key === 'price' ? 'price' : 'l100']) - Number(b.dataset[key === 'price' ? 'price' : 'l100']);
  tbody.append(...rows.sort(cmp));
  for (const r of rows) r.hidden = !!type && r.dataset.type !== type;
  for (const c of chips) c.setAttribute('aria-pressed', String(c.dataset.type === type));
}

for (const c of chips) c.addEventListener('click', () => { type = c.dataset.type; apply(); });
sort.addEventListener('change', apply);
tools.hidden = false;
