// Màn Duyệt bài bot viết (#/duyet/<số>): xem trước bản nháp trên nhánh nhap/…, bấm Duyệt (đăng) hoặc Từ chối (xoá nháp).
// Link này nằm trong tin bot Zalo; trên Zalo cũng trả lời "duyệt <số>" / "từ chối <số>" được (worker/bot-viec.js).
import { api, ago, meta, toast, useLoad, type ScreenProps } from '../lib';
import { Busy, ErrorBox, Head, Loading } from '../ui';
import { EMPTY, Preview, check } from './Editor';

export const BOT_BADGE: Record<string, string> = { claude: 'neutral', cho: 'neutral', lam: 'primary', duyet: 'warning', xong: 'success', 'tu-choi': 'neutral', loi: 'danger' };

export default function Review({ arg }: ScreenProps) {
  const L = useLoad(async () => {
    const [v, m] = await Promise.all([api(`bot/viec?so=${encodeURIComponent(arg || '')}`), meta()]);
    const b = v.item.bot;
    const draft = b.state === 'duyet' ? await api(`post?slug=${encodeURIComponent(b.slug)}&ref=${encodeURIComponent(v.branch)}`).catch((e) => ({ e })) : null;
    return { v, m, draft };
  }, [arg]);
  const head = <Head title={`Duyệt việc bot #${arg}`} sub="Bot viết xong thì để nháp ở đây, chưa lên web. Đọc kỹ rồi bấm Duyệt để đăng, hoặc Từ chối để bỏ."><a className="btn btn--ghost btn--sm" href="#/ke-hoach">← Kế hoạch bài</a></Head>;
  if (L.error) return <>{head}<ErrorBox e={L.error} /></>;
  if (!L.data) return <>{head}<Loading /></>;
  const { v, m, draft } = L.data;
  const b = v.item.bot;
  const go = async (ok: boolean) => {
    if (!ok && !confirm(`Từ chối và xoá bản nháp #${b.so}?`)) return;
    try { const r = await api('bot/duyet', { method: 'POST', body: { so: b.so, ok } }); toast(r.text, 'success'); L.reload(); }
    catch (e: any) { toast(e.message, 'danger'); }
  };
  const p = draft && !draft.e ? { ...EMPTY, ...draft.post } : null;
  return <>
    {head}
    <section className="ad-card ad-review__head">
      <p><span className={`badge badge--${BOT_BADGE[b.state] || 'neutral'}`}>{v.states[b.state]}</span>{' '}
        <b>{b.loai === 'sua' ? 'Thêm đoạn cho bài cũ' : 'Bài mới'}</b> · từ khoá “{b.key}” · giao {ago(b.at)}</p>
      {b.loai === 'sua' ? <p className="ad-muted">Bot thêm 1 mục trả lời đúng từ khoá và 1–2 câu hỏi đáp vào bài <a href={`#/bai/${b.slug}`}>{b.title}</a>. Bản dưới là cả bài sau khi thêm.</p> : null}
      {b.state === 'loi' ? <p className="ad-muted">{b.loi} {b.run ? <a href={`#/viec/${String(b.run).split('/runs/')[1]?.split('/')[0]}?tu=plan`}>Theo dõi lần chạy →</a> : null}</p> : null}
      {b.state === 'xong' ? <p><a href={`/blog/${b.slug}`} target="_blank" rel="noopener">Xem bài trên web ↗</a></p> : null}
      {b.state === 'duyet' ? <div className="ad-review__act">
        <Busy className="btn btn--primary" run={() => go(true)} busyText="Đang đăng…">Duyệt (đăng lên web)</Busy>
        <Busy className="btn btn--secondary" run={() => go(false)}>Từ chối (xoá nháp)</Busy>
      </div> : null}
    </section>
    {draft?.e ? <ErrorBox e={draft.e} /> : p ? <div className="ad-card ad-preview"><Preview r={check(p, b.slug, m, { publish: false })} p={p} m={m} local={{}} /></div> : null}
  </>;
}
