// Xoá bài (cả ảnh của bài) và khôi phục bài đã xoá. Dùng ở danh sách bài và trình soạn.
import { api, esc, toast, openDialog } from './core.js';

// Hỏi lại (gõ "xoa" để xác nhận) rồi xoá. Trả true nếu đã xoá.
export function deletePost({ slug, title, sha, draft }) {
  return new Promise((resolve) => {
    let done = false;
    const d = openDialog(`
      <div class="ad-dlg__head"><h2>Xoá bài?</h2><button class="ad-x" type="button" data-close aria-label="Đóng">×</button></div>
      <p class="ad-dlg__lead"><b>${esc(title)}</b><br><code>/blog/${esc(slug)}</code></p>
      <ul class="ad-list">
        <li>Bài và ảnh của bài bị xoá khỏi GitHub, web cập nhật sau 1–2 phút.</li>
        <li>Link <code>/blog/${esc(slug)}</code> tự chuyển (301) về trang chủ đề của bài, không báo “không tìm thấy”. Google dần thay link cũ bằng trang chủ đề.</li>
        <li>Lấy lại được ở mục <b>Bài đã xoá gần đây</b> (trang Bài viết).</li>
      </ul>
      ${draft ? '' : '<div class="alert alert--warning"><p>Chỉ muốn gỡ tạm khỏi web? Dùng <b>Ẩn bài</b> trong trình soạn: bài về nháp, giữ nguyên đường dẫn để đăng lại sau.</p></div>'}
      <div class="ad-refs" hidden></div>
      <label class="ad-lbl ad-lbl--plain" for="xoa-ok">Gõ chữ <code>xoa</code> để xác nhận</label>
      <input class="ad-input" id="xoa-ok" autocomplete="off" spellcheck="false">
      <div class="ad-dlg__foot">
        <button class="btn btn--secondary btn--sm" type="button" data-close>Huỷ</button>
        <button class="btn btn--primary ad-btn-danger btn--sm" type="button" data-go disabled>Xoá bài</button>
      </div>`);
    const go = d.querySelector('[data-go]'), input = d.querySelector('#xoa-ok');
    input.addEventListener('input', () => { go.disabled = input.value.trim().toLowerCase() !== 'xoa'; });
    input.focus();
    go.addEventListener('click', async () => {
      go.disabled = true; go.setAttribute('aria-busy', 'true'); go.textContent = 'Đang xoá…';
      try {
        const r = await api('delete', { method: 'POST', body: { slug, sha } });
        done = true;
        toast(`Đã xoá bài. Link cũ chuyển về ${r.redirect || 'trang chủ đề'}. Web cập nhật sau 1–2 phút.`, 'success');
        d.close();
      } catch (e) {
        go.removeAttribute('aria-busy'); go.textContent = 'Xoá bài';
        if (e.data?.refs) {
          const box = d.querySelector('.ad-refs');
          box.hidden = false;
          box.innerHTML = `<div class="alert alert--danger"><div><p><b>${esc(e.message)}</b></p><ul>${e.data.refs.map((r) => {
            const m = r.match(/^content\/blog\/(.+)\.md$/);
            return `<li>${m ? `<a href="#/bai/${esc(m[1])}" data-close>${esc(r)}</a>` : `<code>${esc(r)}</code>`}</li>`;
          }).join('')}</ul></div></div>`;
        } else toast(e.message, 'danger');
      }
    });
    d.addEventListener('close', () => resolve(done));
  });
}

export async function restorePost(item) {
  if (!confirm(`Khôi phục bài “${item.title}”? Bài và ảnh quay lại như trước lúc xoá, link /blog/${item.slug} hết chuyển hướng.`)) return false;
  try {
    const r = await api('restore', { method: 'POST', body: { commit: item.sha } });
    toast(r.asDraft?.length ? `Đã khôi phục thành nháp (bài không còn đạt kiểm tra: ${r.asDraft[0]})` : 'Đã khôi phục bài. Web cập nhật sau 1–2 phút.', r.asDraft?.length ? 'info' : 'success');
    return true;
  } catch (e) { toast(e.message, 'danger'); return false; }
}
