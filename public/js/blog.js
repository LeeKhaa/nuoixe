// Blog: lọc theo chuyên mục, tìm không dấu, sắp xếp (trang danh sách);
// mục lục tự tô mục đang đọc, thanh tiến độ đọc, thanh bên gập trên màn nhỏ (trang bài viết).
const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Tô chữ khớp. So trên chuỗi bỏ dấu nhưng giữ nguyên chữ gốc (bỏ dấu không đổi độ dài từng ký tự).
function highlight(text, q) {
  if (!q) return esc(text);
  const chars = [...text];
  const folded = chars.map((c) => fold(c));
  const flat = folded.join('');
  const out = [];
  let from = 0;
  let pos = 0; // vị trí trong flat
  const starts = folded.map((f) => { const p = pos; pos += f.length; return p; });
  let i = flat.indexOf(q);
  while (i >= 0) {
    const a = starts.findIndex((p) => p >= i);
    let b = a;
    while (b < chars.length && starts[b] < i + q.length) b++;
    if (a < 0) break;
    out.push(esc(chars.slice(from, a).join('')), '<mark>', esc(chars.slice(a, b).join('')), '</mark>');
    from = b;
    i = flat.indexOf(q, starts[b] ?? flat.length);
  }
  out.push(esc(chars.slice(from).join('')));
  return out.join('');
}

function listPage() {
  const rowsBox = document.getElementById('bl-rows');
  if (!rowsBox) return;
  const q = document.getElementById('bl-q');
  const sort = document.getElementById('bl-sort');
  const cats = [...document.querySelectorAll('#bl-cats a')];
  const rows = [...rowsBox.querySelectorAll('tr[data-muc]')];
  const empty = document.getElementById('bl-empty');
  const count = document.getElementById('bl-count');
  const shown = document.getElementById('bl-shown');
  const orig = new Map(rows.map((r) => [r, [...r.querySelectorAll('[data-hl]')].map((el) => el.textContent)]));
  const labels = Object.fromEntries(cats.map((a) => [a.dataset.muc, a.querySelector('span').textContent]));

  const params = new URLSearchParams(location.search);
  let muc = labels[params.get('muc')] ? params.get('muc') : '';
  q.value = params.get('q') || '';
  sort.value = params.get('sx') === 'az' ? 'az' : '';

  function apply(push) {
    const term = fold(q.value.trim());
    let n = 0;
    for (const r of rows) {
      const ok = (!muc || r.dataset.muc === muc) && (!term || r.dataset.find.includes(term));
      r.hidden = !ok;
      if (ok) n++;
      r.querySelectorAll('[data-hl]').forEach((el, i) => { el.innerHTML = highlight(orig.get(r)[i], term); });
    }
    const sorted = [...rows].sort(sort.value === 'az'
      ? (a, b) => a.querySelector('b').textContent.localeCompare(b.querySelector('b').textContent, 'vi')
      : (a, b) => b.dataset.date.localeCompare(a.dataset.date) || rows.indexOf(a) - rows.indexOf(b));
    sorted.forEach((r) => rowsBox.insertBefore(r, empty));
    empty.hidden = n > 0;
    cats.forEach((a) => (a.dataset.muc === muc ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    const filtered = muc || term;
    const parts = [muc ? `trong ${labels[muc]}` : '', term ? `khớp “${esc(q.value.trim())}”` : ''].filter(Boolean).join(', ');
    count.innerHTML = `<strong>${n} bài${filtered ? '' : ' viết'}</strong>${parts ? ` <span class="muted">${parts}</span>` : ''}${filtered ? ' · <a href="/blog" data-clear>Xóa bộ lọc</a>' : ''}`;
    shown.textContent = `Hiển thị ${n} / ${rows.length} bài`;
    const p = new URLSearchParams();
    if (muc) p.set('muc', muc);
    if (q.value.trim()) p.set('q', q.value.trim());
    if (sort.value) p.set('sx', sort.value);
    const url = `/blog${p.toString() ? `?${p}` : ''}`;
    if (url !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', url);
  }

  cats.forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); muc = a.dataset.muc; apply(true); }));
  q.addEventListener('input', () => apply(false));
  sort.addEventListener('change', () => apply(false));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-clear]')) return;
    e.preventDefault(); muc = ''; q.value = ''; apply(true); q.focus();
  });
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); q.focus(); }
    if (e.key === 'Escape' && t === q && q.value) { q.value = ''; apply(false); }
  });
  window.addEventListener('popstate', () => {
    const p = new URLSearchParams(location.search);
    muc = labels[p.get('muc')] ? p.get('muc') : ''; q.value = p.get('q') || ''; sort.value = p.get('sx') === 'az' ? 'az' : '';
    apply(false);
  });
  apply(false);
}

function postPage() {
  const art = document.querySelector('.bl-art');
  if (!art) return;
  // Thanh bên mở sẵn trên máy tính, gập lại trên màn nhỏ
  const wide = window.matchMedia('(min-width: 1100px)');
  const colls = [...document.querySelectorAll('[data-desktop-open]')];
  const syncColl = () => colls.forEach((d) => { d.open = wide.matches; });
  syncColl();
  wide.addEventListener('change', syncColl);

  const bar = document.getElementById('bl-bar');
  const links = [...document.querySelectorAll('.bl-toc a')];
  const heads = links.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
  let ticking = false;
  function onScroll() {
    ticking = false;
    const r = art.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    const pct = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
    if (bar) bar.style.width = `${(pct * 100).toFixed(1)}%`;
    const line = 120;
    let cur = heads.length && heads[0].getBoundingClientRect().top <= line ? heads[0] : null;
    for (const h of heads) if (h.getBoundingClientRect().top <= line) cur = h;
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4 && heads.length) cur = heads[heads.length - 1];
    links.forEach((a) => a.classList.toggle('is-on', !!cur && a.getAttribute('href') === `#${cur.id}`));
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
}

listPage();
postPage();
