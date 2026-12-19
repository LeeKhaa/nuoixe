// Màn Bài viết: danh sách bài (đã đăng + nháp), lọc theo chuyên mục, trạng thái, tìm theo tên; cờ việc cần xử lý.
import { api, meta, esc, when, ago, errorBox } from './core.js';
import { deletePost, restorePost } from './xoa.js';
import { henBadge } from './editor.js';

const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const STATUS = [['', 'Tất cả'], ['dang', 'Đã đăng'], ['nhap', 'Nháp'], ['xu-ly', 'Cần xử lý']];

export async function postList(main, params = new URLSearchParams()) {
  let p, m;
  let hen = {};
  try { [p, m, hen] = await Promise.all([api('posts'), meta(), api('schedule').then((r) => r.items || {}, () => ({}))]); } catch (e) { main.innerHTML = errorBox(e); return; }
  const state = { q: params.get('q') || '', cat: params.get('muc') || '', loc: params.get('loc') || '' };
  const count = (k) => p.posts.filter((x) => match(x, { ...state, q: '', loc: k })).length;
  main.innerHTML = `
  <header class="ad-head">
    <div><h1>Bài viết</h1><p>${p.posts.length} bài. Bấm vào tên bài để sửa. Mỗi lần lưu là một bản ghi trên GitHub, xem lại và khôi phục được.</p></div>
    <div class="ad-head__actions"><a class="btn btn--primary btn--sm" href="#/bai/moi">Viết bài mới</a></div>
  </header>
  <section class="ad-card ad-card--flush">
    <div class="ad-toolbar">
      <div class="segmented ad-seg" role="tablist" aria-label="Trạng thái">${STATUS.map(([k, t]) => `<button class="segmented__item" type="button" role="tab" data-loc="${k}" aria-selected="${state.loc === k}">${t} <span class="ad-n" data-n="${k}"></span></button>`).join('')}</div>
      <select class="select ad-select" id="ad-cat" aria-label="Chuyên mục"><option value="">Mọi chuyên mục</option>${Object.entries(m.categories).map(([k, v]) => `<option value="${k}"${state.cat === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
      <label class="field__control ad-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input class="field__input" id="ad-q" type="search" placeholder="Tìm theo tên bài" value="${esc(state.q)}" aria-label="Tìm bài"></label>
    </div>
    <div class="table-wrap"><table class="table ad-table ad-posts">
      <thead><tr><th>Bài</th><th>Chuyên mục</th><th>Trạng thái</th><th>Cập nhật</th><th>Cần xử lý</th><th></th></tr></thead>
      <tbody id="ad-rows"></tbody>
    </table></div>
    <p class="ad-empty" id="ad-empty" hidden>Không có bài nào khớp.</p>
  </section>
  ${p.deleted?.length ? `<section class="ad-card">
    <div class="ad-card__head"><h2>Bài đã xoá gần đây</h2><span class="ad-muted">Khôi phục lại cả bài và ảnh như trước lúc xoá</span></div>
    <ul class="ad-feed">${p.deleted.map((d, i) => `<li class="ad-feed__row">
      <span><b>${esc(d.title)}</b><small>/blog/${esc(d.slug)} · xoá ${esc(ago(d.at))} · ${esc(d.author)}</small></span>
      <button class="btn btn--secondary btn--sm" type="button" data-restore="${i}">Khôi phục</button>
    </li>`).join('')}</ul>
  </section>` : ''}`;

  const rows = main.querySelector('#ad-rows');
  const draw = () => {
    const list = p.posts.filter((x) => match(x, state));
    rows.innerHTML = list.map((x) => `<tr>
      <td class="ad-post-title"><a href="#/bai/${esc(x.slug)}">${esc(x.title)}</a><small class="ad-sub">/blog/${esc(x.slug)} · ${x.words.toLocaleString('vi-VN')} chữ</small></td>
      <td>${esc(x.categoryLabel)}</td>
      <td>${x.draft ? `<span class="badge badge--warning">Nháp</span>${hen[x.slug] ? ` ${henBadge(hen[x.slug])}` : ''}` : '<span class="badge badge--success">Đã đăng</span>'}</td>
      <td><span class="ad-nowrap">${esc(when(x.updated).slice(0, 10))}</span></td>
      <td><div class="ad-flags">${x.errors.length ? `<span class="badge badge--danger" title="${esc(x.errors.join('\n'))}">Lỗi khi build</span>` : ''}${x.flags.map((f) => `<span class="badge badge--neutral">${esc(f.label)}</span>`).join('')}</div></td>
      <td class="ad-cell-act">${x.draft ? '' : `<a class="ad-ext" href="/blog/${esc(x.slug)}" target="_blank" rel="noopener" title="Xem trên web" aria-label="Xem trên web">↗</a>`}<button class="ad-ext ad-ext--del" type="button" data-del="${esc(x.slug)}" title="Xoá bài" aria-label="Xoá bài ${esc(x.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></td>
    </tr>`).join('');
    main.querySelector('#ad-empty').hidden = list.length > 0;
    for (const [k] of STATUS) main.querySelector(`[data-n="${k}"]`).textContent = count(k);
    main.querySelectorAll('[data-loc]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.loc === state.loc)));
    const qs = new URLSearchParams(Object.entries({ loc: state.loc, muc: state.cat, q: state.q }).filter(([, v]) => v)).toString();
    history.replaceState(null, '', `#/bai${qs ? `?${qs}` : ''}`);
  };
  main.querySelectorAll('[data-loc]').forEach((b) => b.addEventListener('click', () => { state.loc = b.dataset.loc; draw(); }));
  main.querySelector('#ad-cat').addEventListener('change', (e) => { state.cat = e.target.value; draw(); });
  main.querySelector('#ad-q').addEventListener('input', (e) => { state.q = e.target.value; draw(); });
  rows.addEventListener('click', async (e) => {
    const slug = e.target.closest('[data-del]')?.dataset.del;
    const x = slug && p.posts.find((y) => y.slug === slug);
    if (x && await deletePost(x)) postList(main, new URLSearchParams(location.hash.split('?')[1] || ''));
  });
  main.querySelectorAll('[data-restore]').forEach((b) => b.addEventListener('click', async () => {
    b.setAttribute('aria-busy', 'true'); b.disabled = true;
    if (await restorePost(p.deleted[Number(b.dataset.restore)])) postList(main, new URLSearchParams(location.hash.split('?')[1] || ''));
    else { b.disabled = false; b.removeAttribute('aria-busy'); }
  }));
  draw();
}

function match(x, { q, cat, loc }) {
  if (cat && x.category !== cat) return false;
  if (loc === 'dang' && x.draft) return false;
  if (loc === 'nhap' && !x.draft) return false;
  if (loc === 'xu-ly' && !(x.flags.length || x.errors.length)) return false;
  if (q && !fold(`${x.title} ${x.slug}`).includes(fold(q))) return false;
  return true;
}
