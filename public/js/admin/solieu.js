// Màn Số liệu: giá xăng (hiện tại + lịch sử), giá xe, cảnh báo số liệu cũ / việc cập nhật lỗi,
// sửa tay khi thấy sai (bắt buộc ghi link nguồn), lịch sử sửa và hoàn tác lần sửa tay gần nhất.
import { api, esc, when, ago, toast, errorBox, openDialog, parseMoney, money, setGuard } from './app.js';
import { runBadge } from './overview.js';

const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const dmy = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/');
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const diff = (a, b) => {
  if (!(a && b)) return '';
  const d = a - b;
  return d ? `<span class="ad-diff ad-diff--${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${money(Math.abs(d))}</span>` : '<span class="ad-muted">0</span>';
};

export async function dataPage(main, params = new URLSearchParams()) {
  let d;
  try { d = await api('data'); } catch (e) { main.innerHTML = errorBox(e); return; }
  const x = d.xang.current;
  const state = { q: params.get('q') || '', old: params.get('cu') === '1', bang: params.get('bang') || d.tables[0]?.id };
  // Hoàn tác được: lần sửa tay mới nhất của mỗi tệp, khi sau đó chưa có commit nào khác
  const undoable = new Set([d.xang.commits[0], d.xe.commits[0]].filter((c) => c && /^Sửa giá (xăng|xe):/.test(c.message)).map((c) => c.sha));
  const commits = [...d.xang.commits.map((c) => ({ ...c, kind: 'Giá xăng' })), ...d.xe.commits.map((c) => ({ ...c, kind: 'Giá xe' }))]
    .sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 8);
  const stale = d.xe.models.filter((mo) => mo.stale).length;

  main.innerHTML = `
  <header class="ad-head">
    <div><h1>Số liệu</h1><p>Số dùng để tính trên toàn web. Việc tự động cập nhật theo lịch; thấy sai thì sửa tay ở đây, mỗi lần sửa ghi kèm nguồn và hoàn tác được.</p></div>
    <div class="ad-head__actions"><a class="btn btn--primary btn--sm ad-new" href="#/bai/moi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Viết bài mới</a><button class="btn btn--secondary btn--sm" type="button" data-reload>Làm mới</button></div>
  </header>
  ${d.warnings.length ? `<div class="ad-warns">${d.warnings.map((w) => `<div class="alert alert--${w.level}" role="${w.level === 'danger' ? 'alert' : 'status'}"><p>${esc(w.text)}${w.url ? ` <a href="${esc(w.url)}" target="_blank" rel="noopener">Xem lần chạy ↗</a>` : ''}</p></div>`).join('')}</div>`
    : '<div class="alert alert--success ad-warns"><p>Số liệu đều mới, các việc cập nhật chạy bình thường.</p></div>'}

  <div class="ad-grid2 ad-grid2--wide">
    <section class="ad-card">
      <div class="ad-card__head ad-card__head--btn"><h2>Giá xăng</h2><span class="ad-muted">${esc(x.product || 'RON 95')}</span><button class="btn btn--secondary btn--sm" type="button" data-edit-xang>Sửa giá xăng</button></div>
      <div class="ad-kpis">
        <div><span class="ad-kpi__l">Vùng 1</span><b class="ad-kpi__v">${money(x.price)} <small>đ/lít</small></b><span class="ad-kpi__n">${x.previous ? `${diff(x.price, x.previous.price)} so với kỳ trước` : ''}</span></div>
        <div><span class="ad-kpi__l">Vùng 2</span><b class="ad-kpi__v">${x.priceRegion2 ? `${money(x.priceRegion2)} <small>đ/lít</small>` : '—'}</b><span class="ad-kpi__n">${x.previous?.priceRegion2 ? `${diff(x.priceRegion2, x.previous.priceRegion2)} so với kỳ trước` : ''}</span></div>
        <div><span class="ad-kpi__l">Áp dụng từ</span><b class="ad-kpi__v ad-kpi__v--sm">${esc(when(x.effective))}</b><span class="ad-kpi__n">${esc(ago(`${x.effective}:00+07:00`))}</span></div>
      </div>
      <p class="ad-src">Nguồn: <a href="${esc(x.source?.url)}" target="_blank" rel="noopener">${esc(x.source?.name || host(x.source?.url))} ↗</a> · tra ngày ${esc(dmy(x.source?.accessed))}</p>
      <h3 class="ad-h3">Các kỳ điều chỉnh</h3>
      <div class="table-wrap"><table class="table ad-table ad-table--num">
        <thead><tr><th>Áp dụng từ</th><th>Vùng 1</th><th>Chênh</th><th>Vùng 2</th><th></th></tr></thead>
        <tbody>${d.xang.history.map((h, i) => `<tr><td>${esc(when(h.effective))}</td><td><b>${money(h.price)}</b></td><td>${diff(h.price, d.xang.history[i + 1]?.price)}</td><td>${h.priceRegion2 ? money(h.priceRegion2) : '—'}</td><td class="ad-cell-act">${h.url ? `<a class="ad-ext" href="${esc(h.url)}" target="_blank" rel="noopener" title="Thông cáo" aria-label="Thông cáo giá kỳ ${esc(dmy(h.effective))}">↗</a>` : ''}</td></tr>`).join('')}</tbody>
      </table></div>
    </section>
    <div class="ad-stack">
      <section class="ad-card">
        <div class="ad-card__head"><h2>Việc cập nhật</h2></div>
        ${[['Cập nhật giá xăng', 'cap-nhat-xang.yml', d.xang.runs, 'mỗi ngày 7:23 và 16:23'], ['Cập nhật giá xe', 'cap-nhat-xe.yml', d.xe.runs, 'thứ Hai 8:41']].map(([t, f, runs, lich]) => `
        <div class="ad-job">
          <div class="ad-card__row"><span><b>${t}</b><small class="ad-sub">${lich}</small></span><button class="btn btn--secondary btn--sm" type="button" data-run="${f}">Chạy lại</button></div>
          <ol class="ad-runs">${runs.map((r) => `<li><a href="${esc(r.url)}" target="_blank" rel="noopener">${runBadge(r)}</a><span title="${esc(when(r.at))}">${esc(ago(r.at))}</span></li>`).join('') || '<li class="ad-muted">Chưa chạy lần nào</li>'}</ol>
        </div>`).join('')}
      </section>
      <section class="ad-card">
        <div class="ad-card__head"><h2>Lịch sử thay đổi</h2><span class="ad-muted">Việc tự động và sửa tay</span></div>
        <ul class="ad-feed">${commits.map((c) => `<li class="ad-feed__row">
          <span><a href="${esc(c.url)}" target="_blank" rel="noopener"><b>${esc(c.message)}</b></a><small>${esc(c.kind)} · ${esc(c.author)} · <span title="${esc(when(c.at))}">${esc(ago(c.at))}</span></small></span>
          ${undoable.has(c.sha) ? `<button class="btn btn--ghost btn--sm" type="button" data-undo="${esc(c.sha)}">Hoàn tác</button>` : ''}
        </li>`).join('')}</ul>
      </section>
    </div>
  </div>

  <section class="ad-card ad-card--flush">
    <div class="ad-toolbar">
      <h2 class="ad-card__t">Giá xe <span class="ad-muted">· ${d.xe.models.length} xe · cập nhật ${esc(dmy(d.xe.updated))}</span></h2>
      <label class="field__control ad-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input class="field__input" id="xe-q" type="search" placeholder="Tìm xe" value="${esc(state.q)}" aria-label="Tìm xe"></label>
      <label class="ad-radio"><input type="checkbox" id="xe-old"${state.old ? ' checked' : ''}> Chỉ xe lâu chưa kiểm (${stale})</label>
    </div>
    <div class="table-wrap"><table class="table ad-table ad-posts ad-xe">
      <thead><tr><th>Xe</th><th>Tình trạng</th><th>Giá đề xuất</th><th>Phiên bản</th><th>Nguồn</th><th></th></tr></thead>
      <tbody id="xe-rows"></tbody>
    </table></div>
    <p class="ad-empty" id="xe-empty" hidden>Không có xe nào khớp.</p>
  </section>

  <section class="ad-card ad-card--flush" id="bang">
    <div class="ad-toolbar">
      <h2 class="ad-card__t">Bảng phí, mức phạt, giá điện</h2>
      <label class="visually-hidden" for="bg-id">Chọn bảng</label>
      <select class="select ad-select" id="bg-id">${d.tables.map((t) => `<option value="${esc(t.id)}"${t.id === state.bang ? ' selected' : ''}>${esc(t.title)}</option>`).join('')}</select>
      <label class="field__control ad-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input class="field__input" id="bg-q" type="search" placeholder="Tìm mục" aria-label="Tìm mục trong bảng"></label>
      <button class="btn btn--secondary btn--sm" type="button" data-bg-edit disabled>Sửa số</button>
    </div>
    <div id="bg-body"><p class="ad-loading">Đang tải…</p></div>
  </section>`;

  const rows = main.querySelector('#xe-rows');
  const draw = () => {
    const list = d.xe.models.filter((mo) => (!state.old || mo.stale) && (!state.q || fold(`${mo.brand} ${mo.name} ${mo.slug}`).includes(fold(state.q))));
    rows.innerHTML = list.map((mo) => `<tr>
      <td><b>${esc(mo.brand)} ${esc(mo.name)}</b><small class="ad-sub">${esc(mo.slug)}</small></td>
      <td>${mo.status === 'dang-ban' ? '<span class="badge badge--success">Đang bán</span>' : '<span class="badge badge--neutral">Ngừng bán</span>'}</td>
      <td class="ad-nowrap">${mo.price ? `<b>${money(mo.price.min)}</b>${mo.price.max !== mo.price.min ? ` – ${money(mo.price.max)}` : ''}` : '<span class="ad-muted">—</span>'}</td>
      <td>${mo.versions.length ? mo.versions.map((v) => `<span class="ad-ver">${esc(v.name)}: ${money(v.price)}</span>`).join('') : '<span class="ad-muted">Không chia bản</span>'}</td>
      <td>${mo.sources.slice(0, 2).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(host(s.url))}</a>`).join(', ')}<small class="ad-sub">tra ${esc(dmy(mo.accessed))}${mo.stale ? ' <span class="badge badge--warning">Lâu chưa kiểm</span>' : ''}</small></td>
      <td class="ad-cell-act">${mo.price ? `<button class="btn btn--secondary btn--sm" type="button" data-edit-xe="${esc(mo.slug)}">Sửa giá</button>` : ''}</td>
    </tr>`).join('');
    main.querySelector('#xe-empty').hidden = list.length > 0;
    const qs = new URLSearchParams(Object.entries({ q: state.q, cu: state.old ? '1' : '', bang: state.bang === d.tables[0]?.id ? '' : state.bang }).filter(([, v]) => v)).toString();
    history.replaceState(null, '', `#/so-lieu${qs ? `?${qs}` : ''}`);
  };
  main.querySelector('#xe-q').addEventListener('input', (e) => { state.q = e.target.value; draw(); });
  main.querySelector('#xe-old').addEventListener('change', (e) => { state.old = e.target.checked; draw(); });
  draw();
  tables(main, state, draw);

  const reload = () => dataPage(main, new URLSearchParams(location.hash.split('?')[1] || ''));
  main.querySelector('[data-reload]').addEventListener('click', reload);
  main.querySelector('[data-edit-xang]').addEventListener('click', () => editXang(d, reload));
  rows.addEventListener('click', (e) => { const s = e.target.closest('[data-edit-xe]')?.dataset.editXe; if (s) editXe(d, d.xe.models.find((mo) => mo.slug === s), reload); });
  main.querySelectorAll('[data-undo]').forEach((b) => b.addEventListener('click', async () => {
    const c = commits.find((x) => x.sha === b.dataset.undo);
    if (!confirm(`Hoàn tác “${c.message}”? Số liệu quay về như trước lần sửa này.`)) return;
    b.setAttribute('aria-busy', 'true'); b.disabled = true;
    try { await api('data/undo', { method: 'POST', body: { commit: c.sha } }); toast('Đã hoàn tác. Web cập nhật sau 1–2 phút.', 'success'); reload(); }
    catch (err) { toast(err.message, 'danger'); b.disabled = false; b.removeAttribute('aria-busy'); }
  }));
  main.querySelectorAll('[data-run]').forEach((b) => b.addEventListener('click', async () => {
    b.setAttribute('aria-busy', 'true'); b.disabled = true;
    try { await api('run', { method: 'POST', body: { file: b.dataset.run } }); toast('Đã gửi lệnh chạy. Kết quả hiện sau 1–2 phút.', 'success'); b.textContent = 'Đã gửi'; }
    catch (err) { toast(err.message, 'danger'); b.disabled = false; }
    b.removeAttribute('aria-busy');
  }));
}

// Hộp sửa: kiểm tra trên máy rồi gửi; lỗi máy chủ hiện trong hộp
function editForm(title, intro, fields, foot, onSave) {
  const d = openDialog(`
    <div class="ad-dlg__head"><h2>${title}</h2><button class="ad-x" type="button" data-close aria-label="Đóng">×</button></div>
    <p class="ad-muted">${intro}</p>
    <div class="ad-form">${fields}</div>
    <ul class="ad-errs" data-errs></ul>
    <div class="ad-dlg__foot"><span class="ad-muted">${foot}</span><button class="btn btn--secondary btn--sm" type="button" data-close>Huỷ</button><button class="btn btn--primary btn--sm" type="button" data-save>Lưu</button></div>`);
  const errs = d.querySelector('[data-errs]');
  d.querySelector('[data-save]').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    b.setAttribute('aria-busy', 'true'); b.disabled = true;
    try { await onSave(d); d.close(); }
    catch (err) { errs.innerHTML = (err.data?.errors || [err.message]).map((x) => `<li>${esc(x)}</li>`).join(''); }
    b.removeAttribute('aria-busy'); b.disabled = false;
  });
  return d;
}
const FOOT = 'Lưu = một commit lên GitHub, web cập nhật sau 1–2 phút.';

function editXang(d, reload) {
  const x = d.xang.current;
  editForm('Sửa giá xăng', 'Dùng khi việc tự động lấy sai hoặc chưa lấy được giá mới. Kỳ áp dụng mới thì kỳ đang dùng chuyển thành “kỳ trước”.', `
    <label class="ad-lbl" for="x-p">Giá vùng 1 (đ/lít)</label><input class="ad-input ad-input--num" id="x-p" inputmode="numeric" value="${money(x.price)}">
    <label class="ad-lbl" for="x-p2">Giá vùng 2 (đ/lít)</label><input class="ad-input ad-input--num" id="x-p2" inputmode="numeric" value="${money(x.priceRegion2)}">
    <label class="ad-lbl" for="x-t">Áp dụng từ</label><input class="ad-input" id="x-t" type="datetime-local" value="${esc(x.effective)}">
    <label class="ad-lbl" for="x-u">Link nguồn (thông cáo giá)</label><input class="ad-input" id="x-u" type="url" value="${esc(x.source?.url)}" placeholder="https://…">`, FOOT, async (dl) => {
    const v = (id) => dl.querySelector(id).value.trim();
    await api('data', { method: 'POST', body: { kind: 'xang', sha: d.xang.sha, price: parseMoney(v('#x-p')), priceRegion2: v('#x-p2') ? parseMoney(v('#x-p2')) : '', effective: v('#x-t').slice(0, 16), url: v('#x-u') } });
    toast('Đã lưu giá xăng. Web cập nhật sau 1–2 phút.', 'success');
    reload();
  });
}

function editXe(d, mo, reload) {
  const src = mo.sources[0]?.url || '';
  editForm(`Sửa giá ${esc(mo.brand)} ${esc(mo.name)}`, 'Giá đề xuất của hãng (đồng, đã gồm VAT). Khoảng giá tự tính lại từ các phiên bản. Ghi link trang giá đã xem.', `
    ${mo.versions.length ? mo.versions.map((v, i) => `<label class="ad-lbl" for="v-${i}">${esc(v.name)}</label><input class="ad-input ad-input--num" id="v-${i}" data-ver inputmode="numeric" value="${money(v.price)}">`).join('')
    : `<label class="ad-lbl" for="v-min">Giá thấp nhất</label><input class="ad-input ad-input--num" id="v-min" inputmode="numeric" value="${money(mo.price.min)}">
       <label class="ad-lbl" for="v-max">Giá cao nhất</label><input class="ad-input ad-input--num" id="v-max" inputmode="numeric" value="${money(mo.price.max)}">`}
    <label class="ad-lbl" for="v-u">Link nguồn</label><input class="ad-input" id="v-u" type="url" value="${esc(src)}" placeholder="https://…">
    <label class="ad-lbl" for="v-n">Tên nguồn <span class="ad-muted">khi là link mới</span></label><input class="ad-input" id="v-n" placeholder="Ví dụ: Honda Việt Nam – bảng giá">`, FOOT, async (dl) => {
    const v = (id) => dl.querySelector(id)?.value.trim();
    await api('data', { method: 'POST', body: {
      kind: 'xe', sha: d.xe.sha, slug: mo.slug, url: v('#v-u'), sourceName: v('#v-n'),
      ...(mo.versions.length ? { versions: [...dl.querySelectorAll('[data-ver]')].map((i) => parseMoney(i.value)) } : { min: parseMoney(v('#v-min')), max: parseMoney(v('#v-max')) }),
    } });
    toast(`Đã lưu giá ${mo.name}. Web cập nhật sau 1–2 phút.`, 'success');
    reload();
  });
}

// ---------- Bảng phí, mức phạt, giá điện (sửa từng số ngay trong bảng) ----------
const pct = (v) => `${+(v * 100).toFixed(4)}`.replace('.', ',');
const showVal = (f, v = f.value) => (f.kind === 'rate' ? `${pct(v)}%` : f.kind === 'dec' ? String(v).replace('.', ',') : money(v));
const inVal = (f) => (f.kind === 'rate' ? pct(f.value) : f.kind === 'dec' ? String(f.value).replace('.', ',') : money(f.value));
// Ô nhập → số lưu trong tệp (tỷ lệ gõ theo %)
function readVal(f, s) {
  const t = String(s).trim();
  if (f.kind === 'int') return parseMoney(t);
  const n = /^\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : NaN;
  return f.kind === 'rate' ? +(n / 100).toFixed(8) : n;
}

function tables(main, state, syncUrl) {
  const body = main.querySelector('#bg-body');
  const sel = main.querySelector('#bg-id');
  const q = main.querySelector('#bg-q');
  const editBtn = main.querySelector('[data-bg-edit]');
  let t = null;
  let editing = false;

  const match = (r) => !q.value || fold(`${r.label} ${r.hint}`).includes(fold(q.value));
  const fieldsCell = (r) => r.fields.map((f) => (editing
    ? `<label class="ad-bgf"><span>${esc(f.label)}${f.kind === 'rate' ? ' (%)' : ''}</span><input class="ad-input ad-input--num ad-input--sm" data-f="${esc(JSON.stringify(f.path))}" inputmode="decimal" value="${esc(inVal(f))}" aria-label="${esc(`${r.label} · ${f.label}`)}"></label>`
    : `<span class="ad-bgv"><small>${esc(f.label)}</small><b>${esc(showVal(f))}</b></span>`)).join('');

  function draw() {
    if (!t) return;
    const rows = t.records.filter(match);
    const undo = t.commits[0] && /^Sửa số liệu:/.test(t.commits[0].message) ? t.commits[0].sha : '';
    body.innerHTML = `
      <p class="ad-bg-meta">${t.note ? `${esc(t.note)} ` : ''}<span class="ad-muted">Cập nhật ${esc(dmy(t.updated))} · tệp <code>${esc(t.path)}</code>${t.page ? ` · <a href="${esc(t.page)}" target="_blank" rel="noopener">Xem trên web ↗</a>` : ''}</span></p>
      ${editing ? `<div class="ad-bgbar" role="region" aria-label="Lưu thay đổi">
        <div class="ad-bgbar__f"><label class="ad-lbl" for="bg-u">Link nguồn có số mới <span class="ad-muted">(bắt buộc)</span></label><input class="ad-input" id="bg-u" type="url" placeholder="https://… văn bản, thông cáo hoặc bài báo"></div>
        <div class="ad-bgbar__f ad-bgbar__f--sm"><label class="ad-lbl" for="bg-n">Tên nguồn</label><input class="ad-input" id="bg-n" placeholder="Ví dụ: Báo Dân trí"></div>
        <div class="ad-bgbar__act"><span class="ad-muted" id="bg-count">Chưa đổi số nào</span><button class="btn btn--secondary btn--sm" type="button" data-bg-cancel>Huỷ</button><button class="btn btn--primary btn--sm" type="button" data-bg-save disabled>Lưu</button></div>
        <ul class="ad-errs" id="bg-errs"></ul>
        <p class="ad-muted ad-bgbar__note">Lưu = một commit lên GitHub, web cập nhật sau 1–2 phút. Ngày cập nhật và nguồn của mục đã sửa đổi theo link này (nguồn là văn bản pháp luật thì giữ nguyên, link ghi trong commit).</p>
      </div>` : ''}
      <div class="table-wrap"><table class="table ad-table ad-bg${editing ? ' is-editing' : ''}">
        <thead><tr><th>Mục</th><th>Số đang dùng</th><th>Căn cứ</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td><b>${esc(r.label)}</b></td><td><div class="ad-bgfs">${fieldsCell(r)}</div></td><td class="ad-muted ad-bg-hint">${esc(r.hint)}</td></tr>`).join('')}</tbody>
      </table></div>
      ${rows.length ? '' : '<p class="ad-empty">Không có mục nào khớp.</p>'}
      <div class="ad-bg-hist">
        <h3 class="ad-h3">Lần sửa gần đây</h3>
        <ul class="ad-feed">${t.commits.map((c) => `<li class="ad-feed__row">
          <span><a href="${esc(c.url)}" target="_blank" rel="noopener"><b>${esc(c.message)}</b></a><small>${esc(c.author)} · <span title="${esc(when(c.at))}">${esc(ago(c.at))}</span></small></span>
          ${c.sha === undo && !editing ? `<button class="btn btn--ghost btn--sm" type="button" data-bg-undo="${esc(c.sha)}">Hoàn tác</button>` : ''}
        </li>`).join('') || '<li class="ad-muted">Chưa có</li>'}</ul>
      </div>`;
    editBtn.disabled = editing;
    if (editing) wireEdit();
    body.querySelector('[data-bg-undo]')?.addEventListener('click', async (e) => {
      const b = e.currentTarget;
      const c = t.commits[0];
      if (!confirm(`Hoàn tác “${c.message}”? Bảng quay về như trước lần sửa này.`)) return;
      b.setAttribute('aria-busy', 'true'); b.disabled = true;
      try { await api('data/undo', { method: 'POST', body: { commit: c.sha } }); toast('Đã hoàn tác. Web cập nhật sau 1–2 phút.', 'success'); load(); }
      catch (err) { toast(err.message, 'danger'); b.disabled = false; b.removeAttribute('aria-busy'); }
    });
  }

  const fieldsByPath = () => new Map(t.records.flatMap((r) => r.fields.map((f) => [JSON.stringify(f.path), { ...f, record: r.label }])));
  // Số đang gõ (kể cả dòng đang bị lọc khỏi bảng)
  let typed = new Map();
  function changes() {
    const fp = fieldsByPath();
    const out = [];
    for (const [k, s] of typed) {
      const f = fp.get(k);
      const v = readVal(f, s);
      if (v !== f.value) out.push({ path: f.path, value: v, f });
    }
    return out;
  }
  function wireEdit() {
    const count = body.querySelector('#bg-count');
    const save = body.querySelector('[data-bg-save]');
    const errs = body.querySelector('#bg-errs');
    const refresh = () => {
      const ch = changes();
      const bad = ch.filter((c) => !Number.isFinite(c.value));
      body.querySelectorAll('[data-f]').forEach((i) => {
        const c = ch.find((x) => JSON.stringify(x.path) === i.dataset.f);
        i.classList.toggle('is-changed', !!c);
        i.toggleAttribute('aria-invalid', !!c && !Number.isFinite(c.value));
        const big = c && Number.isFinite(c.value) && c.f.value && (c.value / c.f.value > 2 || c.value / c.f.value < 0.5);
        i.closest('.ad-bgf').title = c ? `Cũ: ${showVal(c.f)}${big ? ' · thay đổi lớn, kiểm tra lại' : ''}` : '';
        i.classList.toggle('is-big', !!big);
      });
      count.textContent = ch.length ? `${ch.length} số đã đổi${bad.length ? ` · ${bad.length} ô gõ sai` : ''}` : 'Chưa đổi số nào';
      save.disabled = !ch.length || bad.length > 0;
    };
    body.querySelectorAll('[data-f]').forEach((i) => {
      if (typed.has(i.dataset.f)) i.value = typed.get(i.dataset.f);
      i.addEventListener('input', () => { typed.set(i.dataset.f, i.value); refresh(); });
    });
    refresh();
    body.querySelector('[data-bg-cancel]').addEventListener('click', () => {
      if (changes().length && !confirm('Bỏ các số vừa sửa?')) return;
      editing = false; typed = new Map(); draw();
    });
    save.addEventListener('click', async () => {
      const ch = changes();
      const url = body.querySelector('#bg-u').value.trim();
      if (!/^https:\/\//.test(url)) { errs.innerHTML = '<li>Cần link nguồn https có số mới.</li>'; body.querySelector('#bg-u').focus(); return; }
      const list = ch.map((c) => `• ${c.f.record} · ${c.f.label}: ${showVal(c.f)} → ${showVal(c.f, c.value)}`).join('\n');
      if (!confirm(`Lưu ${ch.length} số vào “${t.title}”?\n\n${list}`)) return;
      save.setAttribute('aria-busy', 'true'); save.disabled = true;
      try {
        const r = await api('data/bang', { method: 'POST', body: { id: t.id, sha: t.sha, url, sourceName: body.querySelector('#bg-n').value.trim(), changes: ch.map(({ path, value }) => ({ path, value })) } });
        toast(`Đã lưu ${r.changed} số. Web cập nhật sau 1–2 phút.${r.notes?.length ? ` ${r.notes[0]}` : ''}`, 'success');
        editing = false; typed = new Map(); load();
      } catch (err) {
        errs.innerHTML = (err.data?.errors || [err.message]).map((x) => `<li>${esc(x)}</li>`).join('');
        save.removeAttribute('aria-busy'); save.disabled = false;
      }
    });
  }

  async function load() {
    body.innerHTML = '<p class="ad-loading">Đang tải…</p>';
    editBtn.disabled = true;
    try { t = await api(`data/bang?id=${encodeURIComponent(state.bang)}`); draw(); }
    catch (e) { body.innerHTML = errorBox(e); }
  }
  sel.addEventListener('change', () => {
    if (editing && changes().length && !confirm('Bỏ các số vừa sửa?')) { sel.value = state.bang; return; }
    editing = false; typed = new Map(); state.bang = sel.value; q.value = ''; syncUrl(); load();
  });
  q.addEventListener('input', () => { if (editing) body.querySelectorAll('[data-f]').forEach((i) => typed.set(i.dataset.f, i.value)); draw(); });
  setGuard(() => editing && changes().length > 0);
  editBtn.addEventListener('click', () => { editing = true; draw(); body.querySelector('[data-f]')?.focus(); });
  load();
}
