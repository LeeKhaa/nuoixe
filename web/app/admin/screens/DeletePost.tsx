// Xoá bài (cả ảnh của bài) và khôi phục bài đã xoá. Dùng ở danh sách bài và trình soạn.
import { useState } from 'react';
import { api, toast } from '../lib';
import { Dialog, DlgHead } from '../ui';

// Hỏi lại (gõ "xoa" để xác nhận) rồi xoá. onDone(true) khi đã xoá.
export function DeleteDialog({ post: { slug, title, sha, draft }, onDone }: { post: { slug: string; title: string; sha: string; draft?: boolean }; onDone: (deleted: boolean) => void }) {
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const [refs, setRefs] = useState<{ msg: string; list: string[] } | null>(null);
  const go = async () => {
    setBusy(true);
    try {
      const r = await api('delete', { method: 'POST', body: { slug, sha } });
      toast(`Đã xoá bài. Link cũ chuyển về ${r.redirect || 'trang chủ đề'}. Web cập nhật sau 1–2 phút.`, 'success');
      onDone(true);
      return;
    } catch (e: any) {
      if (e.data?.refs) setRefs({ msg: e.message, list: e.data.refs }); else toast(e.message, 'danger');
    }
    setBusy(false);
  };
  return <Dialog onClose={() => onDone(false)} label="Xoá bài">
    <DlgHead>Xoá bài?</DlgHead>
    <p className="ad-dlg__lead"><b>{title}</b><br /><code>/blog/{slug}</code></p>
    <ul className="ad-list">
      <li>Bài và ảnh của bài bị xoá khỏi GitHub, web cập nhật sau 1–2 phút.</li>
      <li>Link <code>/blog/{slug}</code> tự chuyển (301) về trang chủ đề của bài, không báo “không tìm thấy”. Google dần thay link cũ bằng trang chủ đề.</li>
      <li>Lấy lại được ở mục <b>Bài đã xoá gần đây</b> (trang Bài viết).</li>
    </ul>
    {draft ? null : <div className="alert alert--warning"><p>Chỉ muốn gỡ tạm khỏi web? Dùng <b>Ẩn bài</b> trong trình soạn: bài về nháp, giữ nguyên đường dẫn để đăng lại sau.</p></div>}
    {refs ? <div className="ad-refs"><div className="alert alert--danger"><div><p><b>{refs.msg}</b></p><ul>{refs.list.map((r) => {
      const m = r.match(/^content\/blog\/(.+)\.md$/);
      return <li key={r}>{m ? <a href={`#/bai/${m[1]}`} data-close>{r}</a> : <code>{r}</code>}</li>;
    })}</ul></div></div></div> : null}
    <label className="ad-lbl ad-lbl--plain" htmlFor="xoa-ok">Gõ chữ <code>xoa</code> để xác nhận</label>
    <input className="ad-input" id="xoa-ok" autoComplete="off" spellCheck={false} autoFocus value={ok} onChange={(e) => setOk(e.target.value)} />
    <div className="ad-dlg__foot">
      <button className="btn btn--secondary btn--sm" type="button" data-close>Huỷ</button>
      <button className="btn btn--primary ad-btn-danger btn--sm" type="button" disabled={busy || ok.trim().toLowerCase() !== 'xoa'} aria-busy={busy || undefined} onClick={go}>{busy ? 'Đang xoá…' : 'Xoá bài'}</button>
    </div>
  </Dialog>;
}

export async function restorePost(item: { title: string; slug: string; sha: string }) {
  if (!confirm(`Khôi phục bài “${item.title}”? Bài và ảnh quay lại như trước lúc xoá, link /blog/${item.slug} hết chuyển hướng.`)) return false;
  try {
    const r = await api('restore', { method: 'POST', body: { commit: item.sha } });
    toast(r.asDraft?.length ? `Đã khôi phục thành nháp (bài không còn đạt kiểm tra: ${r.asDraft[0]})` : 'Đã khôi phục bài. Web cập nhật sau 1–2 phút.', r.asDraft?.length ? 'info' : 'success');
    return true;
  } catch (e: any) { toast(e.message, 'danger'); return false; }
}
