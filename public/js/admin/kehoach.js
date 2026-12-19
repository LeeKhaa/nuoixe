// Màn Kế hoạch bài: danh sách việc cho blog. Nguồn: từ khoá Google sắp lên trang 1 (trang Hiệu quả) + ý tưởng tự ghi.
// Mỗi việc có trạng thái (Cần làm, Đang làm, Xong, Bỏ qua) và ghi chú; lưu ở Cloudflare KV (worker/admin-flow.js).
import { api, esc, errorBox, meta, money, toast, ago, onReload } from './core.js';

const FILTERS = [['mo', 'Chưa xong'], ['xong', 'Xong'], ['bo-qua', 'Bỏ qua'], ['', 'Tất cả']];
const pos = (x) => (x ? Number(x).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—');
const open = (x) => x.status === 'can-lam' || x.status === 'dang-lam';
const isPost = (p) => /^\/blog\/[a-z0-9-]+$/.test(p || '');
const keyOf = (s) => String(s || '').trim().toLowerCase();

export async function planPage(main, params = new URLSearchParams()) {
  let plan, m;
  try { [plan, m] = await Promise.all([api('plan'), meta()]); } catch (e) { main.innerHTML = errorBox(e); return; }
  const titles = Object.fromEntries(Object.entries(m.posts || {}).map(([k, v]) => [k, v.title]));
  const st = { items: plan.items, statuses: plan.statuses, f: params.get('loc') ?? 'mo', seo: null, seoErr: null };

  main.innerHTML = `
  <header class="ad-head">
    <div><h1>Kế hoạch bài</h1><p>Việc cần làm cho blog: từ khoá Google sắp lên trang 1 và ý tưởng của bạn. Đánh dấu khi làm xong.</p></div>
    <div class="ad-head__actions"><a class="btn btn--primary btn--sm" href="#/bai/moi">Viết bài mới</a><button class="btn btn--secondary btn--sm" type="button" data-reload>Làm mới</button></div>
  </header>
  <div class="ad-plan">
    <section class="ad-card ad-card--flush">
      <form class="ad-plan__add" id="kh-add">
        <label class="visually-hidden" for="kh-text">Việc mới</label>
        <input class="ad-input" id="kh-text" maxlength="200" placeholder="Ý tưởng bài mới hoặc việc cần sửa, vd. “Bài: chi phí nuôi Vision 1 năm”" autocomplete="off">
        <label class="visually-hidden" for="kh-slug">Bài liên quan</label>
        <select class="select ad-select" id="kh-slug"><option value="">Bài mới (chưa có)</option>${Object.entries(titles).sort((a, b) => a[1].localeCompare(b[1], 'vi')).map(([k, t]) => `<option value="${esc(k)}">Sửa: ${esc(t)}</option>`).join('')}</select>
        <button class="btn btn--primary btn--sm" type="submit">Thêm việc</button>
      </form>
      <div class="ad-toolbar ad-toolbar--plain">
        <div class="segmented ad-seg" role="tablist" aria-label="Lọc">${FILTERS.map(([k, t]) => `<button class="segmented__item" type="button" role="tab" data-f="${k}" aria-selected="${st.f === k}">${t} <span class="ad-n" data-n="${k}"></span></button>`).join('')}</div>
      </div>
      <div class="table-wrap"><table class="table ad-table ad-plan__table">
        <thead><tr><th>Việc</th><th>Bài</th><th>Trạng thái</th><th>Ghi chú</th><th></th></tr></thead>
        <tbody id="kh-rows"></tbody>
      </table></div>
      <p class="ad-empty" id="kh-empty" hidden></p>
    </section>
    <section class="ad-card" id="kh-seo">
      <div class="ad-card__head"><h2>Gợi ý từ Google</h2><span class="ad-muted">Từ khoá sắp lên trang 1 · 28 ngày</span></div>
      <div id="kh-seo-body"><p class="ad-muted">Đang tải…</p></div>
    </section>
    <section class="ad-card ad-card--flush" id="kh-backup">
      <div class="ad-card__head"><h2>Bản sao lưu</h2><span class="ad-muted">Kế hoạch và lịch hẹn giờ đăng tự sao lưu mỗi ngày lúc 3 giờ sáng (khi có thay đổi), giữ 60 ngày</span></div>
      <div id="kh-backup-body"><p class="ad-empty">Đang tải…</p></div>
    </section>
  </div>`;

  const $ = (s) => main.querySelector(s);
  const inPlan = () => new Set(st.items.map((x) => keyOf(x.text)));

  function drawRows() {
    const list = st.items.filter((x) => (st.f === 'mo' ? open(x) : !st.f || x.status === st.f));
    for (const [k] of FILTERS) {
      const n = st.items.filter((x) => (k === 'mo' ? open(x) : !k || x.status === k)).length;
      main.querySelector(`[data-n="${k}"]`).textContent = n;
    }
    $('#kh-rows').innerHTML = list.map((x) => `<tr data-id="${esc(x.id)}" class="${x.status === 'xong' || x.status === 'bo-qua' ? 'is-done' : ''}">
      <td><div class="ad-plan__what">${x.kind === 'seo' ? '<span class="badge badge--primary">Google</span>' : '<span class="badge badge--neutral">Ý tưởng</span>'}<b>${esc(x.text)}</b></div>
        <small class="ad-muted">${x.stats ? `Vị trí ${pos(x.stats.position)} · ${money(x.stats.impressions)} hiển thị · ${money(x.stats.clicks)} bấm · ` : ''}thêm ${esc(ago(x.at))}</small></td>
      <td>${x.slug ? `<a href="#/bai/${esc(x.slug)}">${esc(titles[x.slug] || x.slug)}</a>` : '<a class="ad-muted" href="#/bai/moi">Viết bài mới →</a>'}</td>
      <td><select class="select ad-select ad-select--sm" data-status aria-label="Trạng thái">${Object.entries(st.statuses).map(([k, t]) => `<option value="${k}"${x.status === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></td>
      <td><input class="ad-input ad-input--sm" data-note value="${esc(x.note)}" maxlength="500" placeholder="Thêm ghi chú" aria-label="Ghi chú"></td>
      <td class="ad-cell-act"><button class="ad-ext ad-ext--del" type="button" data-rm title="Xoá việc" aria-label="Xoá việc ${esc(x.text)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></td>
    </tr>`).join('');
    const empty = $('#kh-empty');
    empty.hidden = list.length > 0;
    empty.textContent = st.items.length ? 'Không có việc nào ở mục này.' : 'Chưa có việc nào. Thêm ý tưởng ở ô trên, hoặc bấm “Thêm vào kế hoạch” ở gợi ý từ Google bên dưới.';
  }

  async function send(body, msg) {
    try {
      const r = await api('plan', { method: 'POST', body });
      st.items = r.items;
      drawRows(); drawSeo();
      if (msg) toast(msg, 'success');
      return true;
    } catch (e) { toast(e.message, 'danger'); return false; }
  }

  $('#kh-add').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('#kh-text').value.trim();
    if (!text) { $('#kh-text').focus(); return; }
    if (await send({ op: 'add', kind: 'y-tuong', text, slug: $('#kh-slug').value }, 'Đã thêm việc.')) { $('#kh-text').value = ''; $('#kh-slug').value = ''; }
  });
  main.querySelector('.ad-seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    st.f = b.dataset.f;
    main.querySelectorAll('[data-f]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    history.replaceState(null, '', `#/ke-hoach${st.f !== 'mo' ? `?loc=${st.f}` : ''}`);
    drawRows();
  });
  $('#kh-rows').addEventListener('change', (e) => {
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (!id) return;
    if (e.target.matches('[data-status]')) send({ op: 'update', id, status: e.target.value }, e.target.value === 'xong' ? 'Đã đánh dấu xong.' : 'Đã đổi trạng thái.');
    if (e.target.matches('[data-note]')) send({ op: 'update', id, note: e.target.value }, 'Đã lưu ghi chú.');
  });
  $('#kh-rows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rm]');
    if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    const x = st.items.find((i) => i.id === id);
    if (confirm(`Xoá việc “${x?.text}” khỏi kế hoạch?`)) send({ op: 'remove', id }, 'Đã xoá việc.');
  });

  // ----- Gợi ý từ Google (trang Hiệu quả, 28 ngày) -----
  function drawSeo() {
    const box = $('#kh-seo-body');
    if (st.seoErr) { box.innerHTML = `<p class="ad-muted">${st.seoErr.status === 503 ? 'Chưa kết nối Search Console. Xem các bước ở trang <a href="#/hieu-qua">Hiệu quả</a>.' : `Chưa tải được số liệu Google: ${esc(st.seoErr.message)}`}</p>`; return; }
    if (!st.seo) return;
    const have = inPlan();
    const rows = st.seo.near;
    if (!rows.length) { box.innerHTML = '<p class="ad-muted">Chưa có từ khoá nào ở vị trí 8–20 đủ lượt hiển thị. Quay lại sau vài tuần.</p>'; return; }
    box.innerHTML = `<p class="ad-muted ad-near__tip">Người ta đã tìm các từ khoá này mà bài còn ở trang 2. Thêm vào kế hoạch rồi bổ sung đoạn trả lời đúng ý từ khoá (hoặc một câu hỏi đáp) vào bài.</p>
      <div class="table-wrap"><table class="table ad-table ad-table--num ad-plan__seo">
        <thead><tr><th>Từ khoá</th><th>Vị trí</th><th>Hiển thị</th><th>Bấm</th><th>Bài</th><th></th></tr></thead>
        <tbody>${rows.map((q, i) => {
    const slug = isPost(q.path) ? q.path.slice(6) : '';
    const added = have.has(keyOf(q.query));
    return `<tr><td><b>${esc(q.query)}</b></td><td>${pos(q.position)}</td><td>${money(q.impressions)}</td><td>${money(q.clicks)}</td>
      <td class="ad-seo__page">${slug ? `<a href="#/bai/${esc(slug)}">${esc(titles[slug] || slug)}</a>` : `<code>${esc(q.path)}</code>`}</td>
      <td class="ad-cell-act">${added ? '<span class="badge badge--success">Đã có</span>' : `<button class="btn btn--secondary btn--sm" type="button" data-add="${i}">Thêm vào kế hoạch</button>`}</td></tr>`;
  }).join('')}</tbody></table></div>`;
    box.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => {
      const q = rows[Number(b.dataset.add)];
      b.setAttribute('aria-busy', 'true');
      send({ op: 'add', kind: 'seo', text: q.query, slug: isPost(q.path) ? q.path.slice(6) : '', stats: { position: q.position, impressions: q.impressions, clicks: q.clicks } }, 'Đã thêm vào kế hoạch.');
    }));
  }

  // ----- Bản sao lưu (worker/sao-luu.js) -----
  const KEY_NAME = { 'ke-hoach': 'Kế hoạch bài', 'hen-dang': 'Lịch hẹn giờ đăng' };
  async function drawBackup() {
    const box = $('#kh-backup-body');
    let r;
    try { r = await api('backup'); } catch (e) { box.innerHTML = `<p class="ad-empty">Chưa tải được: ${esc(e.message)}</p>`; return; }
    if (!r.items.length) { box.innerHTML = '<p class="ad-empty">Chưa có bản sao lưu. Bản đầu tiên được tạo lúc 3 giờ sáng sau khi có dữ liệu.</p>'; return; }
    box.innerHTML = `<ul class="ad-backup__list">${r.items.slice(0, 20).map((x) => `<li><span><b>${esc(KEY_NAME[x.key] || x.key)}</b> · ${esc(x.day.split('-').reverse().join('/'))}</span>
      <button class="btn btn--ghost btn--sm" type="button" data-dl="${esc(x.key)}|${esc(x.day)}">Tải về</button>
      <button class="btn btn--secondary btn--sm" type="button" data-restore="${esc(x.key)}|${esc(x.day)}">Khôi phục</button></li>`).join('')}</ul>`;
  }
  $('#kh-backup').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-dl], [data-restore]');
    if (!b) return;
    const [key, day] = (b.dataset.dl || b.dataset.restore).split('|');
    const name = `${KEY_NAME[key] || key} ngày ${day.split('-').reverse().join('/')}`;
    try {
      if (b.dataset.dl) {
        const r = await api(`backup?key=${encodeURIComponent(key)}&day=${encodeURIComponent(day)}`);
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(r.data, null, 2)], { type: 'application/json' })), download: `${key}-${day}.json` });
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        return;
      }
      if (!confirm(`Khôi phục ${name}? Dữ liệu hiện tại được sao lưu trước, nên vẫn quay lại được.`)) return;
      b.setAttribute('aria-busy', 'true');
      await api('backup/restore', { method: 'POST', body: { key, day } });
      toast(`Đã khôi phục ${name}.`, 'success');
      planPage(main, new URLSearchParams(st.f !== 'mo' ? `loc=${st.f}` : ''));
    } catch (err) { b.removeAttribute('aria-busy'); toast(err.message, 'danger'); }
  });

  drawRows();
  drawBackup();
  api('seo?days=28').then((d) => { st.seo = d; }, (e) => { st.seoErr = e; }).then(drawSeo);
  onReload(main, () => planPage(main, new URLSearchParams(st.f !== 'mo' ? `loc=${st.f}` : '')));
}
