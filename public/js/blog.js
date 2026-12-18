// Blog: tìm không dấu (trang danh sách, trang chuyên mục);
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
  // Link cũ /blog?muc=… → trang chuyên mục
  const old = new URLSearchParams(location.search).get('muc');
  if (old && /^[a-z-]+$/.test(old)) { location.replace(`/blog/chuyen-muc/${old}`); return; }
  const q = document.getElementById('bl-q');
  const blocks = ['bn-top', 'bn-topics'].map((id) => document.getElementById(id)).filter(Boolean);
  const rows = [...rowsBox.querySelectorAll('[data-muc]')];
  const empty = document.getElementById('bl-empty');
  const count = document.getElementById('bl-count');
  const head = document.getElementById('bn-list-h');
  const title = head.textContent;
  const total = count.innerHTML;
  const orig = new Map(rows.map((r) => [r, [...r.querySelectorAll('[data-hl]')].map((el) => el.textContent)]));
  q.value = new URLSearchParams(location.search).get('q') || '';
  // Blog nhiều trang: trang này chỉ có 30 bài, nên khi tìm thì lấy danh sách mọi bài (/blog/tim-bai.json) và hiện kết quả riêng
  const multi = Number(rowsBox.dataset.pages) > 1;
  const found = document.getElementById('bl-found');
  const pagerNav = document.getElementById('bn-pager');
  let index = null;
  let loading = null;
  const loadIndex = () => (loading ||= fetch('/blog/tim-bai.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((d) => { index = d; }).catch(() => { loading = null; }));
  const thumb = (p) => (p.thumb
    ? `<picture>${p.thumbSet ? `<source type="image/webp" srcset="${esc(p.thumbSet)}" sizes="(max-width: 699px) 112px, (max-width: 1099px) 33vw, 260px">` : ''}<img src="${esc(p.thumb)}" alt="" loading="lazy" decoding="async" width="1200" height="800"></picture>`
    : `<span class="bn-ph bn-ph--${esc(p.category)}" aria-hidden="true"><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16a8 8 0 0 1 16 0"/><path d="M12 16l4-5"/></svg><b>${esc(p.categoryLabel)}</b></span>`);
  const card = (p, term) => `<article class="bn-item"><a class="bn-thumb" href="${esc(p.href)}" tabindex="-1" aria-hidden="true">${thumb(p)}</a><div>
    <h3><a href="${esc(p.href)}">${highlight(p.title, term)}</a></h3><p class="bn-sapo">${highlight(p.description, term)}</p>
    <p class="bn-meta"><a href="${esc(p.catHref)}">${esc(p.categoryLabel)}</a><time datetime="${esc(p.updated)}">${esc(p.date)}</time></p></div></article>`;

  // Chưa tìm: các bài đầu nằm ở khối nổi bật, danh sách là các bài còn lại.
  // Đang tìm: ẩn khối nổi bật và khối chủ đề, danh sách hiện mọi bài khớp.
  function apply() {
    const term = fold(q.value.trim());
    if (multi && term && !index) {
      // Chưa có danh sách mọi bài: tải xong mới tìm; tải hỏng thì applyAll tìm tạm trong trang này
      loadIndex().then(() => { if (fold(q.value.trim()) === term) applyAll(term); });
      return;
    }
    if (multi && term) return applyAll(term);
    return applyPage(term);
  }

  // Tìm trong mọi bài (blog nhiều trang)
  function applyAll(term) {
    if (!index) return applyPage(term);
    const hits = index.filter((p) => p.find.includes(term));
    rows.forEach((r) => { r.hidden = true; });
    found.innerHTML = hits.map((p) => card(p, term)).join('');
    found.hidden = !hits.length;
    finish(term, hits.length);
  }

  function applyPage(term) {
    if (found) { found.hidden = true; found.innerHTML = ''; }
    let n = 0;
    for (const r of rows) {
      const ok = !term || r.dataset.find.includes(term);
      if (ok) n++;
      r.hidden = !ok || (!term && r.hasAttribute('data-top'));
      r.querySelectorAll('[data-hl]').forEach((el, i) => { el.innerHTML = highlight(orig.get(r)[i], term); });
    }
    finish(term, n);
  }

  function finish(term, n) {
    blocks.forEach((b) => { b.hidden = !!term; });
    if (pagerNav) pagerNav.hidden = !!term;
    empty.hidden = n > 0;
    head.textContent = term ? 'Kết quả tìm' : title;
    count.innerHTML = term ? `<strong>${n} bài</strong> <span class="muted">khớp “${esc(q.value.trim())}”</span> · <a href="${location.pathname}" data-clear>Xóa</a>` : total;
    const url = location.pathname + (q.value.trim() ? `?q=${encodeURIComponent(q.value.trim())}` : '');
    if (url !== location.pathname + location.search) history.replaceState(null, '', url);
  }

  q.addEventListener('input', apply);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-clear]')) return;
    e.preventDefault(); q.value = ''; apply(); q.focus();
  });
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); q.focus(); }
    if (e.key === 'Escape' && t === q && q.value) { q.value = ''; apply(); }
  });
  apply();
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
  // Điện thoại: mục lục chuyển vào bài, ngay dưới phần mở đầu (cột phải bị ẩn ở mobile.css)
  const narrow = window.matchMedia('(max-width: 899px)');
  const toc = document.querySelector('.bl-rail > .bl-coll');
  const head = art.querySelector('.bn-art__head');
  if (toc && head) {
    const rail = toc.parentNode;
    const placeToc = () => { if (narrow.matches) head.after(toc); else rail.prepend(toc); };
    placeToc();
    narrow.addEventListener('change', placeToc);
  }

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

  // Nút "Sao chép link"
  document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Đã sao chép'; } catch { b.textContent = 'Không sao chép được'; }
    setTimeout(() => { b.textContent = 'Sao chép link'; }, 2000);
  }));
}

listPage();
postPage();
