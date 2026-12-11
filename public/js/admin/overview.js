// Màn Tổng quan: việc tự động (lần chạy gần nhất, chạy lại), nhắc giờ, cập nhật gần đây, trạng thái build web.
import { api, esc, ago, when, toast, errorBox, me, tokenDays, TOKEN_WARN_DAYS } from './app.js';

export function runBadge(r) {
  if (!r) return '<span class="badge badge--neutral">Chưa chạy</span>';
  if (r.status !== 'completed') return '<span class="badge badge--primary">Đang chạy</span>';
  const map = { success: ['success', 'Thành công'], failure: ['danger', 'Lỗi'], timed_out: ['danger', 'Quá giờ'], cancelled: ['neutral', 'Đã huỷ'], skipped: ['neutral', 'Bỏ qua'], startup_failure: ['danger', 'Lỗi khởi động'] };
  const [k, t] = map[r.conclusion] || ['neutral', r.conclusion || 'Không rõ'];
  return `<span class="badge badge--${k}">${t}</span>`;
}
const EVENT = { schedule: 'theo lịch GitHub', workflow_dispatch: 'bấm chạy', push: 'khi có commit', pull_request: 'khi có PR', workflow_run: 'sau việc khác', repository_dispatch: 'gọi từ ngoài' };

function buildState(build) {
  if (!build.length) return { k: 'neutral', t: 'Chưa có', note: 'Không thấy bản dựng cho commit mới nhất' };
  if (build.some((c) => c.status !== 'completed')) return { k: 'primary', t: 'Đang dựng', note: 'Web cập nhật sau 1–2 phút' };
  if (build.some((c) => c.conclusion === 'failure' || c.conclusion === 'timed_out')) return { k: 'danger', t: 'Lỗi', note: 'Web vẫn chạy bản trước' };
  return { k: 'success', t: 'Đã lên web', note: 'Bản mới nhất đang chạy' };
}

function tokenCell(has, t) {
  if (!has) return '<span class="badge badge--danger">Chưa có GH_TOKEN</span>';
  if (t && !t.ok) return `<span class="badge badge--danger">Không dùng được</span> <span class="ad-muted">${esc(t.error || '')}</span>`;
  const days = tokenDays(t);
  if (days === null) return '<span class="badge badge--success">Dùng được</span> <span class="ad-muted">Không đặt ngày hết hạn</span>';
  const k = days < 0 ? 'danger' : days < TOKEN_WARN_DAYS ? 'warning' : 'success';
  const txt = days < 0 ? 'Đã hết hạn' : days === 0 ? 'Hết hạn hôm nay' : `Còn ${days} ngày`;
  return `<span class="badge badge--${k}">${txt}</span> <span class="ad-muted">hết hạn ${esc(when(t.expires).slice(0, 10))}</span>`;
}

export async function overview(main) {
  let o, p, who;
  try { [o, p, who] = await Promise.all([api('overview'), api('posts'), me().catch(() => null)]); } catch (e) { main.innerHTML = errorBox(e); return; }
  const published = p.posts.filter((x) => !x.draft);
  const drafts = p.posts.filter((x) => x.draft);
  const todo = p.posts.filter((x) => x.flags.length || x.errors.length);
  const b = buildState(o.build);
  const nhac = o.nhacGio.last;
  main.innerHTML = `
  <header class="ad-head">
    <div><h1>Tổng quan</h1><p>Việc tự động, bản dựng web và bài viết. Số liệu lấy trực tiếp từ GitHub.</p></div>
    <div class="ad-head__actions"><a class="btn btn--primary btn--sm ad-new" href="#/bai/moi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Viết bài mới</a><button class="btn btn--secondary btn--sm" type="button" data-reload>Làm mới</button></div>
  </header>
  <div class="stats ad-stats">
    <a class="stat" href="#/bai"><span class="stat__label">Bài đã đăng</span><span class="stat__value">${published.length}</span><span class="stat__note">trên /blog</span></a>
    <a class="stat" href="#/bai?loc=nhap"><span class="stat__label">Bản nháp</span><span class="stat__value">${drafts.length}</span><span class="stat__note">chưa lên web</span></a>
    <a class="stat" href="#/bai?loc=xu-ly"><span class="stat__label">Bài cần xử lý</span><span class="stat__value">${todo.length}</span><span class="stat__note">thiếu ảnh, mô tả, hỏi đáp…</span></a>
    <div class="stat"><span class="stat__label">Bản dựng web</span><span class="stat__value"><span class="badge badge--${b.k} ad-badge-lg">${b.t}</span></span><span class="stat__note">${esc(b.note)}</span></div>
  </div>

  <section class="ad-card">
    <div class="ad-card__head"><h2>Việc tự động</h2><span class="ad-muted">Giờ Việt Nam. Bấm “Chạy lại” để chạy ngay trên GitHub.</span></div>
    <div class="table-wrap"><table class="table ad-table">
      <thead><tr><th>Việc</th><th>Lịch</th><th>Lần chạy gần nhất</th><th>Kết quả</th><th></th></tr></thead>
      <tbody>${o.jobs.map((j) => `<tr>
        <td><b>${esc(j.name)}</b><small class="ad-sub">${esc(j.file)}</small></td>
        <td>${j.schedule ? esc(j.schedule) : '<span class="ad-muted">Không hẹn giờ</span>'}</td>
        <td>${j.last ? `<span title="${esc(when(j.last.at))}">${esc(ago(j.last.at))}</span><small class="ad-sub">${esc(EVENT[j.last.event] || j.last.event)}</small>` : '<span class="ad-muted">—</span>'}</td>
        <td>${j.last ? `<a class="ad-badge-link" href="${esc(j.last.url)}" target="_blank" rel="noopener">${runBadge(j.last)}</a>` : runBadge(null)}</td>
        <td class="ad-cell-act">${j.runnable ? `<button class="btn btn--secondary btn--sm" type="button" data-run="${esc(j.file)}">Chạy lại</button>` : ''}</td>
      </tr>`).join('')}</tbody>
    </table></div>
  </section>

  <div class="ad-grid2">
    <section class="ad-card">
      <div class="ad-card__head"><h2>Cập nhật gần đây</h2><span class="ad-muted">Commit vào nhánh main</span></div>
      <ul class="ad-feed">${o.commits.map((c, i) => `<li>
        <a href="${esc(c.url)}" target="_blank" rel="noopener"><b>${esc(c.message)}</b></a>
        <small>${esc(c.author)} · <span title="${esc(when(c.at))}">${esc(ago(c.at))}</span> · <code>${esc(c.sha)}</code>${i === 0 ? ` · <span class="badge badge--${b.k}">${b.t}</span>` : ''}</small>
      </li>`).join('')}</ul>
    </section>
    <section class="ad-card">
      <div class="ad-card__head"><h2>Nhắc giờ</h2><span class="ad-muted">Cloudflare kiểm tra mỗi 5 phút, GitHub trễ lịch thì tự bấm chạy</span></div>
      <dl class="ad-dl">
        <dt>Token GitHub</dt><dd>${tokenCell(o.nhacGio.coToken, who?.token)}</dd>
        <dt>Lần kiểm tra ghi lại</dt><dd>${nhac ? `<span title="${esc(when(nhac.at))}">${esc(ago(nhac.at))}</span>` : '<span class="ad-muted">Chưa có</span>'}</dd>
        <dt>Kết quả</dt><dd>${nhac?.ketQua?.length ? nhac.ketQua.map((k) => `${esc(k.file)} (${esc(k.at)} UTC): ${esc(k.result)}`).join('<br>') : '<span class="ad-muted">Không có việc trễ giờ</span>'}</dd>
      </dl>
      <h3 class="ad-h3">Bản dựng của commit mới nhất</h3>
      <ul class="ad-checks">${o.build.map((c) => `<li><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}</a>${runBadge(c)}</li>`).join('') || '<li class="ad-muted">Chưa có</li>'}</ul>
    </section>
  </div>`;

  main.querySelector('[data-reload]').addEventListener('click', () => overview(main));
  main.querySelectorAll('[data-run]').forEach((btn) => btn.addEventListener('click', async () => {
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true; btn.textContent = 'Đang gửi…';
    try {
      await api('run', { method: 'POST', body: { file: btn.dataset.run } });
      toast('Đã gửi lệnh chạy. Kết quả hiện ở đây sau 1–2 phút.', 'success');
      btn.textContent = 'Đã gửi';
      setTimeout(() => { if (main.isConnected && !location.hash.replace(/^#\/?/, '')) overview(main); }, 8000);
    } catch (e) {
      toast(e.message, 'danger');
      btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = 'Chạy lại';
    }
  }));
}
