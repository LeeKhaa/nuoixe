// Màn Trợ lý: lượt hỏi AI hôm nay so với giới hạn, 👍/👎 14 ngày, câu trả lời bị chấm 👎 để sửa trợ lý.
// Chỉ đọc bộ đếm có sẵn trong KV; web không lưu nội dung câu hỏi, trừ câu người dùng chấm 👎 (90 ngày, không kèm IP).
import { api, esc, when, toast, errorBox } from './app.js';

const dm = (iso) => iso.slice(5, 10).split('-').reverse().join('/');

export async function chatPage(main) {
  let t;
  try { t = await api('tro-ly'); } catch (e) { main.innerHTML = errorBox(e); return; }
  const head = `<header class="ad-head">
    <div><h1>Trợ lý</h1><p>Trợ lý hỏi đáp trên web: lượt dùng, đánh giá của người đọc và các câu trả lời bị chê để sửa.</p></div>
    <div class="ad-head__actions"><a class="btn btn--primary btn--sm ad-new" href="#/bai/moi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Viết bài mới</a><button class="btn btn--secondary btn--sm" type="button" data-reload>Làm mới</button></div>
  </header>`;
  const ai = `<section class="ad-card">
      <div class="ad-card__head"><h2>Cấu hình AI</h2></div>
      ${t.providers.length ? `<dl class="ad-dl">${t.providers.map((p, i) => `<dt>${i === 0 ? 'Dùng trước' : 'Dự phòng'}</dt><dd><b>${esc(p.name)}</b> · ${esc(p.model)}<small class="ad-sub">model lỗi thì thử ${esc(p.fallback)}</small></dd>`).join('')}
        <dt>Giới hạn</dt><dd>${t.limits.perUser} câu/người/ngày · ${t.limits.total} câu/ngày cả web</dd></dl>`
        : '<div class="alert alert--warning"><p>Chưa có khóa AI (GEMINI_API_KEY hoặc GROQ_API_KEY): trợ lý chỉ trả lời các câu có sẵn.</p></div>'}
      <p class="ad-muted ad-note">Web không lưu từng câu do model nào trả lời. Xem chi tiết trong nhật ký Cloudflare: Workers → nuoixe → Logs (dòng “chat:”).</p>
    </section>`;
  if (!t.kv) {
    main.innerHTML = `${head}<div class="alert alert--warning"><p>Worker chưa gắn KV (CHAT_KV) nên không có số đếm lượt hỏi và đánh giá.</p></div>${ai}`;
    main.querySelector('[data-reload]').addEventListener('click', () => chatPage(main));
    return;
  }
  const up = t.feedback.reduce((s, x) => s + x.up, 0), down = t.feedback.reduce((s, x) => s + x.down, 0);
  const pct = Math.min(100, Math.round((t.used / t.limits.total) * 100));
  const max = Math.max(1, ...t.feedback.map((x) => x.up + x.down));
  main.innerHTML = `${head}
  <div class="stats ad-stats ad-stats--3">
    <div class="stat"><span class="stat__label">Lượt hỏi AI hôm nay</span><span class="stat__value">${t.used}<small class="ad-of"> / ${t.limits.total}</small></span>
      <span class="ad-meter${pct >= 80 ? ' is-hot' : ''}" role="meter" aria-valuemin="0" aria-valuemax="${t.limits.total}" aria-valuenow="${t.used}" aria-label="Lượt hỏi AI hôm nay"><span style="width:${pct}%"></span></span>
      <span class="stat__note">Câu có sẵn và câu đã hỏi rồi (bộ nhớ đệm) không tính</span></div>
    <div class="stat"><span class="stat__label">👍 Hữu ích · 14 ngày</span><span class="stat__value">${up}</span><span class="stat__note">${up + down ? `${Math.round((up / (up + down)) * 100)}% lượt chấm` : 'Chưa có lượt chấm'}</span></div>
    <div class="stat"><span class="stat__label">👎 Chưa đúng · 14 ngày</span><span class="stat__value">${down}</span><span class="stat__note">${t.details.length} câu đang chờ xem</span></div>
  </div>
  <div class="ad-grid2">
    <section class="ad-card">
      <div class="ad-card__head"><h2>Đánh giá theo ngày</h2><span class="ad-muted">Giờ Việt Nam</span></div>
      <table class="table ad-table ad-fb">
        <thead><tr><th>Ngày</th><th>👍</th><th>👎</th><th class="ad-fb__bar-h"><span class="visually-hidden">Biểu đồ</span></th></tr></thead>
        <tbody>${t.feedback.map((x) => `<tr><td>${dm(x.day)}${x.day === t.today ? ' <span class="ad-muted">hôm nay</span>' : ''}</td><td>${x.up || '<span class="ad-muted">0</span>'}</td><td>${x.down || '<span class="ad-muted">0</span>'}</td>
          <td><span class="ad-fb__bar" aria-hidden="true"><span class="ad-fb__up" style="width:${(x.up / max) * 100}%"></span><span class="ad-fb__down" style="width:${(x.down / max) * 100}%"></span></span></td></tr>`).join('')}</tbody>
      </table>
    </section>
    ${ai}
  </div>
  <section class="ad-card">
    <div class="ad-card__head"><h2>Câu trả lời bị chấm 👎</h2><span class="ad-muted">Lưu 90 ngày, không kèm IP. Sửa trợ lý xong bấm “Đã xử lý” để bỏ khỏi danh sách.</span></div>
    ${t.details.length ? `<ul class="ad-fbl">${t.details.map((x) => `<li data-id="${esc(x.id)}">
      <div class="ad-card__row"><b class="ad-fbl__q">${esc(x.q || '(không có câu hỏi)')}</b><button class="btn btn--ghost btn--sm" type="button" data-done="${esc(x.id)}">Đã xử lý</button></div>
      <small class="ad-muted">${x.at ? esc(when(x.at)) : ''}</small>
      <details><summary>Câu trả lời của trợ lý</summary><p class="ad-fbl__a">${esc(x.a)}</p></details>
    </li>`).join('')}</ul>` : '<p class="ad-muted">Không có câu nào bị chấm 👎.</p>'}
  </section>`;
  main.querySelector('[data-reload]').addEventListener('click', () => chatPage(main));
  main.querySelectorAll('[data-done]').forEach((b) => b.addEventListener('click', async () => {
    b.setAttribute('aria-busy', 'true'); b.disabled = true;
    try { await api('tro-ly/xong', { method: 'POST', body: { id: b.dataset.done } }); b.closest('li').remove(); toast('Đã bỏ khỏi danh sách.', 'success'); }
    catch (e) { toast(e.message, 'danger'); b.disabled = false; b.removeAttribute('aria-busy'); }
  }));
}
