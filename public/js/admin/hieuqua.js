// Màn Hiệu quả: số liệu Google Search Console (lượt bấm, hiển thị, CTR, vị trí) cho cả web và từng bài,
// từ khoá sắp lên trang 1. Chỉ đọc. Chưa kết nối thì hiện các bước kết nối.
import { api, esc, when, errorBox, meta, money, onReload } from './app.js';

const PERIODS = [7, 28, 90];
const dm = (iso) => String(iso || '').slice(5, 10).split('-').reverse().join('/');
const dmy = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/');
const pct = (x) => `${(x * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
const pos = (x) => (x ? x.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—');
const UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';

// Thay đổi so với kỳ trước. Vị trí: số nhỏ hơn là tốt hơn.
function delta(cur, prev, { kind = 'num' } = {}) {
  if (!prev) return '<span class="ad-muted">chưa có kỳ trước</span>';
  if (kind === 'pos') {
    if (!cur || !prev) return '<span class="ad-muted">—</span>';
    const d = prev - cur;
    if (Math.abs(d) < 0.05) return '<span class="ad-delta">không đổi</span>';
    return `<span class="ad-delta ad-delta--${d > 0 ? 'good' : 'bad'}">${d > 0 ? UP : DOWN}${d > 0 ? 'lên' : 'xuống'} ${pos(Math.abs(d))} bậc</span>`;
  }
  if (kind === 'ctr') {
    const d = (cur - prev) * 100;
    if (Math.abs(d) < 0.05) return '<span class="ad-delta">không đổi</span>';
    return `<span class="ad-delta ad-delta--${d > 0 ? 'good' : 'bad'}">${d > 0 ? UP : DOWN}${d > 0 ? '+' : '−'}${Math.abs(d).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} điểm %</span>`;
  }
  if (!prev) return '';
  const d = (cur - prev) / prev;
  if (Math.abs(d) < 0.005) return '<span class="ad-delta">không đổi</span>';
  return `<span class="ad-delta ad-delta--${d > 0 ? 'good' : 'bad'}">${d > 0 ? UP : DOWN}${d > 0 ? '+' : '−'}${Math.round(Math.abs(d) * 100)}%</span>`;
}

function setupCard(e) {
  return `<section class="ad-card ad-setup">
    <h2>Kết nối Google Search Console</h2>
    <p>${esc(e.message)} Kết nối một lần (miễn phí), sau đó trang này hiện lượt bấm, lượt hiển thị, vị trí trên Google của từng bài.</p>
    <ol>${(e.data?.setup || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <p class="ad-muted">Client secret và mã làm mới chỉ dán vào Cloudflare (Secret), không gửi qua chat, không đưa lên GitHub. Quyền xin là chỉ đọc số liệu Search Console.</p>
  </section>`;
}

export async function seoPage(main, params = new URLSearchParams(), { fresh = false } = {}) {
  const days = PERIODS.includes(Number(params.get('ky'))) ? Number(params.get('ky')) : 28;
  const head = (sub) => `
  <header class="ad-head">
    <div><h1>Hiệu quả trên Google</h1><p>${sub}</p></div>
    <div class="ad-head__actions">
      <div class="segmented ad-seg" role="radiogroup" aria-label="Khoảng thời gian">${PERIODS.map((p) => `<button class="segmented__item" type="button" role="radio" data-ky="${p}" aria-checked="${p === days}">${p} ngày</button>`).join('')}</div>
      <a class="btn btn--primary btn--sm ad-new" href="#/bai/moi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Viết bài mới</a><button class="btn btn--secondary btn--sm" type="button" data-reload>Làm mới</button>
    </div>
  </header>`;
  const wire = () => {
    onReload(main, () => seoPage(main, params, { fresh: true }));
    main.querySelectorAll('[data-ky]').forEach((b) => b.addEventListener('click', () => { location.hash = `#/hieu-qua?ky=${b.dataset.ky}`; }));
  };
  let d, m;
  try { [d, m] = await Promise.all([api(`seo?days=${days}${fresh ? '&fresh=1' : ''}`), meta()]); } catch (e) {
    main.innerHTML = head('Số liệu từ Google Search Console.') + (e.data?.setup ? setupCard(e) : errorBox(e));
    wire();
    return;
  }
  const posts = Object.values(m.posts || {}).filter((p) => !p.draft);
  const title = (path) => m.posts?.[path.replace(/^\/blog\//, '')]?.title;
  const isPost = (path) => /^\/blog\/[^/]+$/.test(path) && title(path);
  const byPath = new Map(d.pages.map((p) => [p.path, p]));
  const postRows = posts.map((p) => byPath.get(`/blog/${p.slug}`) || { path: `/blog/${p.slug}`, clicks: 0, impressions: 0, ctr: 0, position: 0, prev: null, queries: [] })
    .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
  const others = d.pages.filter((p) => !isPost(p.path)).slice(0, 12);
  const t = d.totals;
  const span = `${dm(d.range.cur.startDate)}–${dmy(d.range.cur.endDate)}`;

  main.innerHTML = `${head(`Số liệu Search Console ${esc(span)}, so với ${days} ngày trước đó. Giống “${days} ngày qua” trên Search Console; số 1–2 ngày gần nhất có thể còn tăng nhẹ. Lấy lúc ${esc(when(d.at))}.`)}
  <div class="stats ad-stats">
    <div class="stat"><span class="stat__label">Lượt bấm</span><span class="stat__value">${money(t.cur.clicks)}</span><span class="stat__note">${delta(t.cur.clicks, t.prev.clicks)}</span></div>
    <div class="stat"><span class="stat__label">Lượt hiển thị</span><span class="stat__value">${money(t.cur.impressions)}</span><span class="stat__note">${delta(t.cur.impressions, t.prev.impressions)}</span></div>
    <div class="stat"><span class="stat__label">Tỷ lệ bấm (CTR)</span><span class="stat__value">${pct(t.cur.ctr)}</span><span class="stat__note">${delta(t.cur.ctr, t.prev.ctr, { kind: 'ctr' })}</span></div>
    <div class="stat"><span class="stat__label">Vị trí trung bình</span><span class="stat__value">${pos(t.cur.position)}</span><span class="stat__note">${delta(t.cur.position, t.prev.position, { kind: 'pos' })}</span></div>
  </div>

  <div class="ad-grid2 ad-grid2--wide">
    <section class="ad-card">
      <div class="ad-card__head"><h2>Sắp lên trang 1</h2><span class="ad-muted">Vị trí ${d.nearRule.from}–${d.nearRule.to}, từ ${d.nearRule.minImpressions} lượt hiển thị</span></div>
      ${d.near.length ? `<p class="ad-muted ad-near__tip">Từ khoá đã có người tìm mà bài còn ở trang 2. Thêm đoạn trả lời đúng ý từ khoá (hoặc một câu hỏi đáp) vào bài là cách nhanh nhất để lên.</p>
      <div class="table-wrap"><table class="table ad-table ad-table--num ad-seo">
        <thead><tr><th>Từ khoá</th><th>Vị trí</th><th>Hiển thị</th><th>Bấm</th><th>Bài</th></tr></thead>
        <tbody>${d.near.map((q) => `<tr><td><b>${esc(q.query)}</b></td><td>${pos(q.position)}</td><td>${money(q.impressions)}</td><td>${money(q.clicks)}</td><td class="ad-seo__page">${isPost(q.path) ? `<a href="#/bai/${esc(q.path.slice(6))}">${esc(title(q.path))}</a>` : `<code>${esc(q.path)}</code>`}</td></tr>`).join('')}</tbody>
      </table></div>` : '<p class="ad-empty">Chưa có từ khoá nào ở vị trí 8–20 đủ lượt hiển thị.</p>'}
    </section>
    <section class="ad-card">
      <div class="ad-card__head"><h2>Trang công cụ, trang khác</h2><span class="ad-muted">Nhiều lượt bấm nhất</span></div>
      <div class="table-wrap"><table class="table ad-table ad-table--num ad-seo">
        <thead><tr><th>Trang</th><th>Bấm</th><th>Hiển thị</th><th>Vị trí</th></tr></thead>
        <tbody>${others.map((p) => `<tr><td><a href="${esc(p.path)}" target="_blank" rel="noopener"><code>${esc(p.path)}</code></a></td><td><b>${money(p.clicks)}</b></td><td>${money(p.impressions)}</td><td>${pos(p.position)}</td></tr>`).join('') || '<tr><td colspan="4" class="ad-muted">Chưa có</td></tr>'}</tbody>
      </table></div>
    </section>
  </div>

  <section class="ad-card ad-card--flush">
    <div class="ad-toolbar"><h2 class="ad-card__t">Bài viết <span class="ad-muted">· ${posts.length} bài đã đăng</span></h2></div>
    <div class="table-wrap"><table class="table ad-table ad-table--num ad-seo ad-seo--posts">
      <thead><tr><th>Bài</th><th>Lượt bấm</th><th>So với kỳ trước</th><th>Hiển thị</th><th>CTR</th><th>Vị trí TB</th><th><span class="visually-hidden">Từ khoá</span></th></tr></thead>
      <tbody>${postRows.map((p, i) => `<tr>
        <td><a href="#/bai/${esc(p.path.slice(6))}"><b>${esc(title(p.path))}</b></a></td>
        <td><b>${money(p.clicks)}</b></td>
        <td>${p.impressions ? delta(p.clicks, p.prev?.clicks) : ''}</td>
        <td>${p.impressions ? money(p.impressions) : '<span class="ad-muted">Chưa hiện trên Google</span>'}</td>
        <td>${p.impressions ? pct(p.ctr) : ''}</td>
        <td>${pos(p.position)}</td>
        <td class="ad-cell-act">${p.queries.length ? `<button class="btn btn--ghost btn--sm" type="button" data-q="${i}" aria-expanded="false">Từ khoá (${p.queries.length})</button>` : ''}</td>
      </tr><tr class="ad-seo__q" data-qrow="${i}" hidden><td colspan="7">
        <table class="table ad-table ad-table--num"><thead><tr><th>Từ khoá người tìm</th><th>Bấm</th><th>Hiển thị</th><th>CTR</th><th>Vị trí</th></tr></thead>
        <tbody>${p.queries.map((q) => `<tr><td>${esc(q.query)}</td><td>${money(q.clicks)}</td><td>${money(q.impressions)}</td><td>${pct(q.ctr)}</td><td>${pos(q.position)}</td></tr>`).join('')}</tbody></table>
      </td></tr>`).join('')}</tbody>
    </table></div>
  </section>`;
  wire();
  main.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
    const row = main.querySelector(`[data-qrow="${b.dataset.q}"]`);
    row.hidden = !row.hidden;
    b.setAttribute('aria-expanded', String(!row.hidden));
  }));
}

// Thẻ nhỏ ở trình soạn: bài này trên Google 28 ngày qua
export async function seoCard(el, slug) {
  let d;
  try { d = await api(`seo?days=28&path=${encodeURIComponent(`/blog/${slug}`)}`); } catch (e) {
    el.innerHTML = e.data?.setup ? '<p class="ad-muted">Chưa kết nối Search Console. <a href="#/hieu-qua">Xem cách kết nối</a></p>' : `<p class="ad-muted">${esc(e.message)}</p>`;
    return;
  }
  const p = d.page;
  if (!p) { el.innerHTML = '<p class="ad-muted">Bài chưa hiện trên Google trong 28 ngày qua (bài mới cần vài ngày để Google thu thập).</p>'; return; }
  el.innerHTML = `<dl class="ad-dl ad-dl--tight">
      <dt>Lượt bấm</dt><dd><b>${money(p.clicks)}</b> ${delta(p.clicks, p.prev?.clicks)}</dd>
      <dt>Hiển thị</dt><dd>${money(p.impressions)}</dd>
      <dt>CTR</dt><dd>${pct(p.ctr)}</dd>
      <dt>Vị trí TB</dt><dd>${pos(p.position)}</dd>
    </dl>
    ${p.queries.length ? `<p class="ad-h4">Từ khoá nhiều lượt hiển thị</p><ul class="ad-seo__ql">${p.queries.slice(0, 5).map((q) => `<li><span>${esc(q.query)}</span><small>vị trí ${pos(q.position)} · ${money(q.impressions)} lượt</small></li>`).join('')}</ul>` : ''}
    <a class="ad-muted" href="#/hieu-qua">Xem tất cả bài ›</a>`;
}
