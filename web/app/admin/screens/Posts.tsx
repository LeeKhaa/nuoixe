// Màn Bài viết: danh sách bài (đã đăng + nháp), lọc theo chuyên mục, trạng thái, tìm theo tên; cờ việc cần xử lý.
import { useEffect, useState } from 'react';
import { api, ago, fold, meta, setHashQuiet, useLoad, when, type ScreenProps } from '../lib';
import { Busy, ErrorBox, Head, Loading, SearchIcon, TrashIcon } from '../ui';
import { DeleteDialog, restorePost } from './DeletePost';
import { HenBadge } from './hen';

const STATUS: [string, string][] = [['', 'Tất cả'], ['dang', 'Đã đăng'], ['nhap', 'Nháp'], ['xu-ly', 'Cần xử lý']];
type F = { q: string; cat: string; loc: string };
function match(x: any, { q, cat, loc }: F) {
  if (cat && x.category !== cat) return false;
  if (loc === 'dang' && x.draft) return false;
  if (loc === 'nhap' && !x.draft) return false;
  if (loc === 'xu-ly' && !(x.flags.length || x.errors.length)) return false;
  if (q && !fold(`${x.title} ${x.slug}`).includes(fold(q))) return false;
  return true;
}

export default function Posts({ q: params }: ScreenProps) {
  const L = useLoad(() => Promise.all([api('posts'), meta(), api('schedule').then((r) => r.items || {}, () => ({}))]));
  const [f, setF] = useState<F>({ q: params.get('q') || '', cat: params.get('muc') || '', loc: params.get('loc') || '' });
  const [del, setDel] = useState<any>(null);
  useEffect(() => {
    const qs = new URLSearchParams(Object.entries({ loc: f.loc, muc: f.cat, q: f.q }).filter(([, v]) => v)).toString();
    setHashQuiet(`#/bai${qs ? `?${qs}` : ''}`);
  }, [f]);
  const head = (n?: number) => <Head title="Bài viết" sub={n == null ? '' : `${n} bài. Bấm vào tên bài để sửa. Mỗi lần lưu là một bản ghi trên GitHub, xem lại và khôi phục được.`}><a className="btn btn--primary btn--sm" href="#/bai/moi">Viết bài mới</a></Head>;
  if (L.error) return <>{head()}<ErrorBox e={L.error} /></>;
  if (!L.data) return <>{head()}<Loading /></>;
  const [p, m, hen] = L.data;
  const list = p.posts.filter((x: any) => match(x, f));
  const count = (loc: string) => p.posts.filter((x: any) => match(x, { ...f, q: '', loc })).length;
  return <>
    {head(p.posts.length)}
    <section className="ad-card ad-card--flush">
      <div className="ad-toolbar">
        <div className="segmented ad-seg" role="tablist" aria-label="Trạng thái">{STATUS.map(([k, t]) =>
          <button key={k} className="segmented__item" type="button" role="tab" aria-selected={f.loc === k} onClick={() => setF({ ...f, loc: k })}>{t} <span className="ad-n">{count(k)}</span></button>)}</div>
        <select className="select ad-select" aria-label="Chuyên mục" value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })}>
          <option value="">Mọi chuyên mục</option>{Object.entries(m.categories).map(([k, v]: any) => <option key={k} value={k}>{v}</option>)}</select>
        <label className="field__control ad-search"><SearchIcon /><input className="field__input" type="search" placeholder="Tìm theo tên bài" value={f.q} aria-label="Tìm bài" onChange={(e) => setF({ ...f, q: e.target.value })} /></label>
      </div>
      <div className="table-wrap"><table className="table ad-table ad-posts">
        <thead><tr><th>Bài</th><th>Chuyên mục</th><th>Trạng thái</th><th>Cập nhật</th><th>Cần xử lý</th><th></th></tr></thead>
        <tbody>{list.map((x: any) => <tr key={x.slug}>
          <td className="ad-post-title"><a href={`#/bai/${x.slug}`}>{x.title}</a><small className="ad-sub">/blog/{x.slug} · {x.words.toLocaleString('vi-VN')} chữ</small></td>
          <td>{x.categoryLabel}</td>
          <td>{x.draft ? <><span className="badge badge--warning">Nháp</span>{hen[x.slug] ? <> <HenBadge h={hen[x.slug]} /></> : null}</> : <span className="badge badge--success">Đã đăng</span>}</td>
          <td><span className="ad-nowrap">{when(x.updated).slice(0, 10)}</span></td>
          <td><div className="ad-flags">{x.errors.length ? <span className="badge badge--danger" title={x.errors.join('\n')}>Lỗi khi build</span> : null}{x.flags.map((g: any) => <span key={g.label} className="badge badge--neutral">{g.label}</span>)}</div></td>
          <td className="ad-cell-act">{x.draft ? null : <a className="ad-ext" href={`/blog/${x.slug}`} target="_blank" rel="noopener" title="Xem trên web" aria-label="Xem trên web">↗</a>}
            <button className="ad-ext ad-ext--del" type="button" title="Xoá bài" aria-label={`Xoá bài ${x.title}`} onClick={() => setDel(x)}><TrashIcon /></button></td>
        </tr>)}</tbody>
      </table></div>
      {list.length ? null : <p className="ad-empty">Không có bài nào khớp.</p>}
    </section>
    {p.deleted?.length ? <section className="ad-card">
      <div className="ad-card__head"><h2>Bài đã xoá gần đây</h2><span className="ad-muted">Khôi phục lại cả bài và ảnh như trước lúc xoá</span></div>
      <ul className="ad-feed">{p.deleted.map((d: any) => <li key={d.sha} className="ad-feed__row">
        <span><b>{d.title}</b><small>/blog/{d.slug} · xoá {ago(d.at)} · {d.author}</small></span>
        <Busy run={async () => { if (await restorePost(d)) await L.reload(); }}>Khôi phục</Busy>
      </li>)}</ul>
    </section> : null}
    {del ? <DeleteDialog post={del} onDone={(ok) => { setDel(null); if (ok) L.reload(); }} /> : null}
  </>;
}
