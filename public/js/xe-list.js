// Lọc theo loại xe, theo hãng (1 hàng nút; "Tất cả" bỏ cả hai lọc, bấm lại nút đang chọn để bỏ lọc đó) và sắp xếp bảng danh sách xe (không có JS thì bảng vẫn đủ, sắp theo ăn xăng).
// Số trên mỗi nút lọc đếm theo bộ lọc còn lại (vd chọn Yamaha thì "Tay ga · n" là số xe tay ga của Yamaha).
const tools = document.getElementById('xe-tools');
const tbody = document.getElementById('xe-rows');
const empty = document.getElementById('xe-empty');
const rows = [...tbody.rows];
const typeChips = [...tools.querySelectorAll('[data-type]')];
const brandChips = [...tools.querySelectorAll('[data-brand]')];
const allChip = tools.querySelector('[data-all]');
const sort = document.getElementById('sx');
const params = new URLSearchParams(location.search);
const has = (chips, key, v) => chips.some((c) => c.dataset[key] === v);
let type = has(typeChips, 'type', params.get('loai')) ? params.get('loai') : '';
let brand = has(brandChips, 'brand', params.get('hang')) ? params.get('hang') : '';

const match = (r, t, b) => (!t || r.dataset.type === t) && (!b || r.dataset.brand === b);

function apply() {
  const key = sort.value;
  const cmp = key === 'name' ? (a, b) => a.dataset.name.localeCompare(b.dataset.name, 'vi')
    : (a, b) => Number(a.dataset[key === 'price' ? 'price' : 'l100']) - Number(b.dataset[key === 'price' ? 'price' : 'l100']);
  tbody.append(...rows.sort(cmp));
  let shown = 0;
  for (const r of rows) { r.hidden = !match(r, type, brand); if (!r.hidden) shown++; }
  empty.hidden = shown > 0;
  allChip.setAttribute('aria-pressed', String(!type && !brand));
  for (const c of typeChips) {
    c.setAttribute('aria-pressed', String(c.dataset.type === type));
    c.querySelector('[data-n]').textContent = rows.filter((r) => match(r, c.dataset.type, brand)).length;
  }
  for (const c of brandChips) {
    c.setAttribute('aria-pressed', String(c.dataset.brand === brand));
    c.querySelector('[data-n]').textContent = rows.filter((r) => match(r, type, c.dataset.brand)).length;
  }
  const q = new URLSearchParams(location.search);
  type ? q.set('loai', type) : q.delete('loai');
  brand ? q.set('hang', brand) : q.delete('hang');
  history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`);
}

allChip.addEventListener('click', () => { type = ''; brand = ''; apply(); });
for (const c of typeChips) c.addEventListener('click', () => { type = type === c.dataset.type ? '' : c.dataset.type; apply(); });
for (const c of brandChips) c.addEventListener('click', () => { brand = brand === c.dataset.brand ? '' : c.dataset.brand; apply(); });
sort.addEventListener('change', apply);
tools.hidden = false;
if (type || brand) apply();
