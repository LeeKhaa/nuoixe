// Màn Trợ lý: lượt hỏi AI hôm nay so với giới hạn, 👍/👎 14 ngày, câu trả lời bị chấm 👎 để sửa trợ lý.
// Chỉ đọc bộ đếm có sẵn trong KV; web không lưu nội dung câu hỏi, trừ câu người dùng chấm 👎 (90 ngày, không kèm IP).
import { Fragment, useState } from 'react';
import { api, toast, useLoad, when } from '../lib';
import { Busy, ErrorBox, Head, Loading, NewPostBtn, ReloadBtn } from '../ui';

const dm = (iso: string) => iso.slice(5, 10).split('-').reverse().join('/');

export default function Chat() {
  const L = useLoad(() => api('tro-ly'));
  const [gone, setGone] = useState<Set<string>>(new Set());
  const head = <Head title="Trợ lý" sub="Trợ lý hỏi đáp trên web: lượt dùng, đánh giá của người đọc và các câu trả lời bị chê để sửa."><NewPostBtn /><ReloadBtn reload={() => L.reload()} /></Head>;
  if (L.error) return <>{head}<ErrorBox e={L.error} /></>;
  if (!L.data) return <>{head}<Loading /></>;
  const t = L.data;
  const ai = <section className="ad-card">
    <div className="ad-card__head"><h2>Cấu hình AI</h2></div>
    {t.providers.length ? <dl className="ad-dl">{t.providers.map((p: any, i: number) => <Fragment key={p.name}><dt>{i === 0 ? 'Dùng trước' : 'Dự phòng'}</dt><dd><b>{p.name}</b> · {p.model}<small className="ad-sub">model lỗi thì thử {p.fallback}</small></dd></Fragment>)}
      <dt>Giới hạn</dt><dd>{t.limits.perUser} câu/người/ngày · {t.limits.total} câu/ngày cả web</dd></dl>
      : <div className="alert alert--warning"><p>Chưa có khóa AI (GEMINI_API_KEY hoặc GROQ_API_KEY): trợ lý chỉ trả lời các câu có sẵn.</p></div>}
    <p className="ad-muted ad-note">Web không lưu từng câu do model nào trả lời. Xem chi tiết trong nhật ký Cloudflare: Workers → nuoixe → Logs (dòng “chat:”).</p>
  </section>;
  if (!t.kv) return <>{head}<div className="alert alert--warning"><p>Worker chưa gắn KV (CHAT_KV) nên không có số đếm lượt hỏi và đánh giá.</p></div>{ai}</>;
  const up = t.feedback.reduce((s: number, x: any) => s + x.up, 0), down = t.feedback.reduce((s: number, x: any) => s + x.down, 0);
  const pct = Math.min(100, Math.round((t.used / t.limits.total) * 100));
  const max = Math.max(1, ...t.feedback.map((x: any) => x.up + x.down));
  const details = t.details.filter((x: any) => !gone.has(x.id));
  return <>
    {head}
    <div className="stats ad-stats ad-stats--3">
      <div className="stat"><span className="stat__label">Lượt hỏi AI hôm nay</span><span className="stat__value">{t.used}<small className="ad-of"> / {t.limits.total}</small></span>
        <span className={`ad-meter${pct >= 80 ? ' is-hot' : ''}`} role="meter" aria-valuemin={0} aria-valuemax={t.limits.total} aria-valuenow={t.used} aria-label="Lượt hỏi AI hôm nay"><span style={{ width: `${pct}%` }} /></span>
        <span className="stat__note">Câu có sẵn và câu đã hỏi rồi (bộ nhớ đệm) không tính</span></div>
      <div className="stat"><span className="stat__label">👍 Hữu ích · 14 ngày</span><span className="stat__value">{up}</span><span className="stat__note">{up + down ? `${Math.round((up / (up + down)) * 100)}% lượt chấm` : 'Chưa có lượt chấm'}</span></div>
      <div className="stat"><span className="stat__label">👎 Chưa đúng · 14 ngày</span><span className="stat__value">{down}</span><span className="stat__note">{details.length} câu đang chờ xem</span></div>
    </div>
    <div className="ad-grid2">
      <section className="ad-card">
        <div className="ad-card__head"><h2>Đánh giá theo ngày</h2><span className="ad-muted">Giờ Việt Nam</span></div>
        <table className="table ad-table ad-fb">
          <thead><tr><th>Ngày</th><th>👍</th><th>👎</th><th className="ad-fb__bar-h"><span className="visually-hidden">Biểu đồ</span></th></tr></thead>
          <tbody>{t.feedback.map((x: any) => <tr key={x.day}><td>{dm(x.day)}{x.day === t.today ? <> <span className="ad-muted">hôm nay</span></> : null}</td>
            <td>{x.up || <span className="ad-muted">0</span>}</td><td>{x.down || <span className="ad-muted">0</span>}</td>
            <td><span className="ad-fb__bar" aria-hidden="true"><span className="ad-fb__up" style={{ width: `${(x.up / max) * 100}%` }} /><span className="ad-fb__down" style={{ width: `${(x.down / max) * 100}%` }} /></span></td></tr>)}</tbody>
        </table>
      </section>
      {ai}
    </div>
    <section className="ad-card">
      <div className="ad-card__head"><h2>Câu trả lời bị chấm 👎</h2><span className="ad-muted">Lưu 90 ngày, không kèm IP. Sửa trợ lý xong bấm “Đã xử lý” để bỏ khỏi danh sách.</span></div>
      {details.length ? <ul className="ad-fbl">{details.map((x: any) => <li key={x.id}>
        <div className="ad-card__row"><b className="ad-fbl__q">{x.q || '(không có câu hỏi)'}</b>
          <Busy className="btn btn--ghost btn--sm" run={async () => {
            try { await api('tro-ly/xong', { method: 'POST', body: { id: x.id } }); setGone(new Set([...gone, x.id])); toast('Đã bỏ khỏi danh sách.', 'success'); }
            catch (e: any) { toast(e.message, 'danger'); }
          }}>Đã xử lý</Busy></div>
        <small className="ad-muted">{x.at ? when(x.at) : ''}</small>
        <details><summary>Câu trả lời của trợ lý</summary><p className="ad-fbl__a">{x.a}</p></details>
      </li>)}</ul> : <p className="ad-muted">Không có câu nào bị chấm 👎.</p>}
    </section>
  </>;
}
