// Màn Lượt dùng: số người mở và dùng từng công cụ, thi thử bằng lái, link lỗi 404 (đếm ẩn danh: worker/so-lieu.js).
// Link lỗi 404 có nút thêm chuyển hướng 301 (ghi vào public/_redirects qua GitHub: worker/admin-luot.js).
import { api, esc, errorBox, meta, money, toast, onReload, openDialog } from './core.js';
import { pathOf, suggest } from './luot-util.js';

const PERIODS = [7, 28, 90];
const UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');
const KIND = { 'xe-may': 'Xe máy', 'o-to': 'Ô tô' };

function delta(cur, prev) {
  if (!prev) return cur ? '<span class="ad-muted">mới</span>' : '<span class="ad-muted">—</span>';
  const d = (cur - prev) / prev;
  if (Math.abs(d) < 0.05) return '<span class="ad-delta">không đổi</span>';
  return `<span class="ad-delta ad-delta--${d > 0 ? 'good' : 'bad'}">${d > 0 ? UP : DOWN}${Math.round(Math.abs(d) * 100)}%</span>`;
}

function label(name, m) {
  const p = pathOf(name);
  if (m.tools?.[p]) return m.tools[p];
  if (name === 'trang-chu') return 'Trang chủ';
  if (name === 'gia-lan-banh.xe') return 'Giá lăn bánh từng xe';
  const g = name.match(/^thi-bang-lai-(xe-may|o-to)(?:\.(.+))?$/);
  if (g) {
    const sub = { 'thi-thu': 'Thi thử', 'on-tap': 'Ôn câu sai', 'luyen-sa-hinh': 'Luyện sa hình', 'meo-nho': 'Mẹo nhớ', cau: 'Trang từng câu' }[g[2]] || (g[2] ? `Chương ${g[2].replace(/-/g, ' ')}` : 'Tổng quan');
    return `Thi bằng lái ${KIND[g[1]].toLowerCase()}: ${sub}`;
  }
  return p;
}

export async function usagePage(main, params = new URLSearchParams()) {
  const days = PERIODS.includes(Number(params.get('ngay'))) ? Number(params.get('ngay')) : 28;
  let d, m;
  try { [d, m] = await Promise.all([api(`luot-dung?days=${days}`), meta()]); } catch (e) { main.innerHTML = errorBox(e); return; }

  const tools = d.items.filter((x) => !x.name.startsWith('thi.')).filter((x) => x.xem || x.dung || x.prev.xem || x.prev.dung).sort((a, b) => b.xem - a.xem || b.dung - a.dung);
  const ev = Object.fromEntries(d.items.filter((x) => x.name.startsWith('thi.')).map((x) => [x.name, x]));
  const n = (k, prev) => (prev ? ev[k]?.prev.ev : ev[k]?.ev) || 0;
  const exams = [];
  for (const kind of Object.keys(KIND)) for (const h of kind === 'o-to' ? ['b'] : ['a1', 'a']) {
    const start = n(`thi.${kind}.bat-dau.${h}`), pass = n(`thi.${kind}.dat.${h}`), fail = n(`thi.${kind}.truot.${h}`);
    if (start || pass || fail) exams.push({ kind, h, start, pass, fail, done: pass + fail });
  }
  const sum = (f) => tools.reduce((a, x) => a + f(x), 0);
  const xem = sum((x) => x.xem), dung = sum((x) => x.dung), pxem = sum((x) => x.prev.xem), pdung = sum((x) => x.prev.dung);
  const done = exams.reduce((a, x) => a + x.done, 0), passed = exams.reduce((a, x) => a + x.pass, 0);
  const empty = !xem && !dung && !exams.length && !d.notFound.length;

  main.innerHTML = `
  <header class="ad-head">
    <div><h1>Lượt dùng</h1><p>Người đọc mở và dùng công cụ nào, link nào bị lỗi. Đếm ẩn danh: không cookie, không lưu IP hay số người dùng nhập; bỏ qua bot và trình duyệt bật “Không theo dõi”.</p></div>
    <div class="ad-head__actions">
      <div class="segmented ad-seg" role="tablist" aria-label="Khoảng thời gian">${PERIODS.map((p) => `<a class="segmented__item" role="tab" href="#/luot-dung?ngay=${p}" aria-selected="${p === days}">${p} ngày</a>`).join('')}</div>
      <button class="btn btn--secondary btn--sm" type="button" data-reload>Làm mới</button>
    </div>
  </header>
  ${empty ? `<p class="alert alert--info ad-luot__empty">Chưa có lượt nào trong ${days} ngày qua. Bộ đếm bắt đầu từ lúc bản có tính năng này lên web, số sẽ hiện dần.</p>` : ''}
  <div class="stats ad-stats">
    <div class="stat"><span class="stat__label">Mở trang công cụ</span><span class="stat__value">${money(xem)}</span><span class="stat__note">${delta(xem, pxem)} so với ${days} ngày trước đó</span></div>
    <div class="stat"><span class="stat__label">Có bấm, nhập để dùng</span><span class="stat__value">${money(dung)}</span><span class="stat__note">${pct(dung, xem)} số lượt mở trang</span></div>
    <div class="stat"><span class="stat__label">Bài thi thử đã nộp</span><span class="stat__value">${money(done)}</span><span class="stat__note">${done ? `${pct(passed, done)} đạt` : 'chưa có'}</span></div>
    <div class="stat"><span class="stat__label">Link lỗi 404</span><span class="stat__value">${money(d.notFound.reduce((a, x) => a + x.n, 0))}</span><span class="stat__note">${d.notFound.length ? `${new Set(d.notFound.map((x) => x.path)).size} đường dẫn` : 'không có'}</span></div>
  </div>
  <div class="ad-luot">
    <section class="ad-card ad-card--flush">
      <div class="ad-card__head"><h2>Công cụ</h2><span class="ad-muted">${esc(d.start.split('-').reverse().join('/'))} – hôm nay · sắp theo lượt mở</span></div>
      ${tools.length ? `<div class="table-wrap"><table class="table ad-table">
        <thead><tr><th>Trang</th><th class="is-num">Mở trang</th><th class="is-num">Dùng</th><th class="is-num">Tỉ lệ dùng</th><th class="is-num">Dùng so với kỳ trước</th></tr></thead>
        <tbody>${tools.map((x) => `<tr><td><b>${esc(label(x.name, m))}</b><small class="ad-muted ad-luot__path"><a href="${esc(pathOf(x.name).replace('/gia-lan-banh/xe', '/gia-lan-banh'))}" target="_blank" rel="noopener">${esc(pathOf(x.name))}</a></small></td>
          <td class="is-num">${money(x.xem)}</td><td class="is-num">${money(x.dung)}</td><td class="is-num">${pct(x.dung, x.xem)}</td><td class="is-num">${delta(x.dung, x.prev.dung)}</td></tr>`).join('')}</tbody>
      </table></div>` : '<p class="ad-empty">Chưa có lượt mở trang công cụ.</p>'}
    </section>
    <section class="ad-card ad-card--flush">
      <div class="ad-card__head"><h2>Thi thử bằng lái</h2><span class="ad-muted">Lưu vào máy để thi khi mất mạng: ${money(n('thi.luu-may'))} lần</span></div>
      ${exams.length ? `<div class="table-wrap"><table class="table ad-table">
        <thead><tr><th>Hạng</th><th class="is-num">Bắt đầu thi</th><th class="is-num">Nộp bài</th><th class="is-num">Tỉ lệ làm hết bài</th><th class="is-num">Đạt</th><th class="is-num">Tỉ lệ đạt</th></tr></thead>
        <tbody>${exams.map((x) => `<tr><td><b>${KIND[x.kind]} hạng ${x.h.toUpperCase()}</b></td><td class="is-num">${money(x.start)}</td><td class="is-num">${money(x.done)}</td><td class="is-num">${pct(x.done, x.start)}</td><td class="is-num">${money(x.pass)}</td><td class="is-num">${pct(x.pass, x.done)}</td></tr>`).join('')}</tbody>
      </table></div>` : '<p class="ad-empty">Chưa có bài thi thử nào.</p>'}
    </section>
    <section class="ad-card ad-card--flush" id="ld-404">
      <div class="ad-card__head"><h2>Link lỗi 404</h2><span class="ad-muted">Người đọc mở đường dẫn không có trang. Thêm chuyển hướng 301 về trang đúng để không mất người đọc.</span></div>
      ${d.notFound.length ? `<div class="table-wrap"><table class="table ad-table">
        <thead><tr><th>Đường dẫn lỗi</th><th>Đến từ</th><th class="is-num">Lượt</th><th>Lần gần nhất</th><th></th></tr></thead>
        <tbody>${d.notFound.map((x) => `<tr><td><code>${esc(x.path)}</code></td><td>${x.ref ? esc(x.ref) : '<span class="ad-muted">gõ thẳng hoặc không rõ</span>'}</td><td class="is-num">${money(x.n)}</td><td>${esc(x.last.split('-').reverse().join('/'))}</td>
          <td class="ad-cell-act"><button class="btn btn--secondary btn--sm" type="button" data-redir="${esc(x.path)}">Chuyển hướng…</button></td></tr>`).join('')}</tbody>
      </table></div>` : '<p class="ad-empty">Không có link lỗi nào.</p>'}
    </section>
  </div>`;

  main.querySelectorAll('[data-redir]').forEach((b) => b.addEventListener('click', () => redirectDialog(b.dataset.redir, m, () => usagePage(main, params))));
  onReload(main, () => usagePage(main, params));
}

function redirectDialog(from, m, done) {
  const paths = (m.paths || []).filter((p) => !p.startsWith('/admin'));
  const d = openDialog(`
    <div class="ad-dlg__head"><h2>Chuyển hướng link lỗi</h2><button class="ad-x" type="button" data-close aria-label="Đóng">×</button></div>
    <p class="ad-dlg__lead"><code>${esc(from)}</code> sẽ tự chuyển (301) tới trang bạn chọn. Ghi vào <code>public/_redirects</code> trên GitHub, web cập nhật sau 1–2 phút.</p>
    <label class="ad-lbl ad-lbl--plain" for="rd-to">Trang đích</label>
    <input class="ad-input" id="rd-to" list="rd-paths" value="${esc(suggest(from, paths))}" autocomplete="off" spellcheck="false">
    <datalist id="rd-paths">${paths.map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
    <p class="ad-muted ad-luot__msg" id="rd-msg">Gợi ý theo chữ trùng trong đường dẫn. Gõ để tìm trang khác.</p>
    <div class="ad-dlg__foot"><button class="btn btn--secondary btn--sm" type="button" data-close>Huỷ</button><button class="btn btn--primary btn--sm" type="button" data-go>Thêm chuyển hướng</button></div>`);
  const input = d.querySelector('#rd-to'), go = d.querySelector('[data-go]'), msg = d.querySelector('#rd-msg');
  const check = () => { const ok = paths.includes(input.value.trim()); go.disabled = !ok; msg.textContent = ok ? 'Trang này có trên web.' : 'Chưa có trang này trên web: chọn trong danh sách gợi ý.'; };
  input.addEventListener('input', check);
  check();
  go.addEventListener('click', async () => {
    go.disabled = true; go.setAttribute('aria-busy', 'true');
    try {
      const r = await api('redirect', { method: 'POST', body: { from, to: input.value.trim() } });
      d.close();
      toast(r.unchanged ? 'Đã có chuyển hướng này rồi.' : `Đã thêm: ${from} → ${r.to}. Web cập nhật sau 1–2 phút.`, 'success');
      done();
    } catch (e) { msg.textContent = e.message; go.disabled = false; go.removeAttribute('aria-busy'); }
  });
}
