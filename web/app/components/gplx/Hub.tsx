// /thi-bang-lai-…(/hang-x): ôn thi 1 hạng. Bảng chương + tiến độ đọc từ máy người dùng sau khi trang chạy.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ViewData } from '../../types/page';
import { load, ago, registerSw, type Store } from '../../lib/gplx-store';
import { GxSrc, each } from './shared';

type Chap = { ids: (string | number)[]; href: string; label: string; short: string; count: number };
const idsOf = (c: Chap) => c.ids.map(String);
const vi = (n: number) => n.toLocaleString('vi-VN');

export function Hub({ d }: { d: ViewData }) {
  const [st, setSt] = useState<Store | null>(null);
  useEffect(() => { registerSw(); setSt(load(d.k.store)); }, [d.k.store]);
  const chapters = d.chapters as Chap[];
  const x = d.x as { count: number; minutes: number; pass: number };
  const pending = d.pending as { fromDate: string; moi?: { count: number; minutes: number; pass: number } | null } | undefined;
  const extra = d.extra as { href: string; label: string; sub: string; wrong?: boolean }[];
  const luat = d.luatHub as { href: string; title: string } | undefined;

  // Tổng cả bộ đề: chỉ đếm câu có trong bộ này
  const all = [...new Set(chapters.flatMap(idsOf))];
  const ok = st ? all.filter((id) => st.hoc[id] === 1).length : 0;
  const bad = st ? all.filter((id) => st.hoc[id] === 0).length : 0;
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => { if (bar.current && ok + bad) bar.current.style.width = `${Math.round(((ok + bad) / all.length) * 100)}%`; });
  const last = st?.thi[0];

  return (
    <div className="container pg gplx gh" data-gx-store={d.k.store}>
      <h1 className="pg-h1">Ôn thi bằng lái hạng {d.h}</h1>
      <dl className="gh-facts">
        <div><dt>Đề thi</dt><dd>{x.count} câu</dd></div>
        <div><dt>Thời gian</dt><dd>{x.minutes} phút</dd></div>
        <div><dt>Đạt khi đúng</dt><dd>{x.pass}/{x.count}</dd></div>
        <div><dt>Câu điểm liệt</dt><dd>{d.liet ? '1, sai là trượt' : 'Không quy định'}</dd></div>
        <div><dt>Bộ đề</dt><dd>{d.total} câu</dd></div>
      </dl>
      <p className="pg-src gh-scope">Hạng {d.h}: {d.scope}. Số câu, thời gian, điểm đạt theo {d.law}{d.until && `, áp dụng đến hết ${d.until}`}.{d.nextNote && ` ${d.nextNote}`}{d.provisional && ` Số câu từng chương của đề mới chưa được công bố; thi thử tạm chia theo tỉ lệ số câu mỗi chương trong bộ ${d.total} câu.`}</p>
      <p className="gh-cta"><a className="btn btn--primary" href={`${d.k.base}/thi-thu?hang=${d.h}`}>Thi thử hạng {d.h}</a><a className="btn btn--secondary" href={d.bank}>Xem {d.total} câu</a></p>
      {pending && <div className="alert alert--warning gh-alert"><p>Từ {pending.fromDate} đề thi{pending.moi ? ` hạng ${d.h} gồm ${pending.moi.count} câu, ${pending.moi.minutes} phút, đạt từ ${pending.moi.pass}/${pending.moi.count} câu` : ' đổi theo quy định mới'}. Đề thi thử sẽ chuyển sang cấu trúc mới khi bộ đề mới được ban hành.</p></div>}
      {d.car && <div className="alert alert--info gh-alert"><p>Từ 01/07/2026 <b>không còn thi mô phỏng tình huống giao thông</b> trên máy tính. Thi lý thuyết, rồi sa hình 11 bài liên hoàn và lái xe trên đường.</p></div>}

      <div className="pg-grid">
        <div className="gh-main">
          <section aria-labelledby="gh-ch-h">
            <h2 id="gh-ch-h">Học theo chương</h2>
            <table className="dt gh-ch">
              <thead><tr><th scope="col">Chương</th><th scope="col" className="is-num">Số câu</th><th scope="col" className="is-num">Đã làm</th><th scope="col" className="is-num">Đúng</th><th scope="col"><span className="visually-hidden">Học</span></th></tr></thead>
              <tbody>{chapters.map((c) => {
                const ids = idsOf(c), done = st ? ids.filter((id) => id in st.hoc) : [];
                return <tr data-ids={c.ids.join(',')} key={c.href}><th scope="row"><a href={c.href}>{c.label}</a></th><td className="is-num">{c.count}</td>
                  <td className="is-num" data-r="done">{done.length ? vi(done.length) : '–'}</td>
                  <td className="is-num" data-r="ok">{done.length ? vi(done.filter((id) => st!.hoc[id] === 1).length) : '–'}</td>
                  <td className="gh-go"><a href={c.href} data-r="go" aria-label={`Học chương ${c.short}`}>{!done.length ? 'Bắt đầu' : done.length === ids.length ? 'Làm lại' : 'Học tiếp'}</a></td></tr>;
              })}</tbody>
            </table>
          </section>
          <section aria-labelledby="gh-find-h">
            <h2 id="gh-find-h">Tìm câu hỏi</h2>
            <form className="gh-find" action={d.bank} method="get" role="search">
              <label className="visually-hidden" htmlFor="gh-q">Tìm trong {d.total} câu</label>
              <input className="gs-q" id="gh-q" name="q" type="search" placeholder={`Tìm trong ${d.total} câu: gõ chữ hoặc số câu`} autoComplete="off" enterKeyHint="search" />
              <button className="btn btn--secondary" type="submit">Tìm</button>
            </form>
            <p className="pg-src">Hoặc <a href={d.bank}>xem tất cả {d.total} câu</a> theo chương, có nút hiện đáp án.</p>
          </section>
        </div>
        <aside className="pg-aside gh-side" aria-label="Tiến độ và thi thử">
          <section>
            <h2>Tiến độ hạng {d.h}</h2>
            <p className="gh-num"><b data-r="all-done">{vi(ok + bad)}</b> / {d.total} câu đã làm</p>
            <div className="gh-bar"><i data-r="all-bar" ref={bar}></i></div>
            <table className="dt gh-mini"><tbody>
              <tr><th scope="row">Đúng</th><td className="is-num" data-r="all-ok">{vi(ok)}</td></tr>
              <tr><th scope="row">Sai</th><td className="is-num" data-r="all-bad">{vi(bad)}</td></tr>
              <tr><th scope="row">Chưa làm</th><td className="is-num" data-r="all-left">{ok + bad ? vi(all.length - ok - bad) : d.total}</td></tr>
            </tbody></table>
            <p className="gh-note">Lưu trên máy này, không cần đăng ký.</p>
            <p className="gh-note" id="gx-last" hidden={!last}>{last && `Lần thi thử trước: ${last.correct}/${last.total} · ${last.passed ? 'Đạt' : 'Không đạt'} · hạng ${last.hang} · ${ago(last.at)}`}</p>
          </section>
          <a className="btn btn--primary btn--block" href={`${d.k.base}/thi-thu?hang=${d.h}`}>Thi thử hạng {d.h}</a>
          <section>
            <h2>Ôn thêm</h2>
            <ul className="pg-list">{extra.map((e) => <li key={e.href}><a href={e.href}>{e.label}</a><small {...(e.wrong ? { 'data-r': 'wrong' } : {})}>{e.wrong && bad ? `${vi(bad)} câu đang sai` : e.sub}</small></li>)}{luat && <li><a href={luat.href}>{luat.title}</a><small>Giấy tờ, mức phạt khi không có bằng</small></li>}</ul>
          </section>
          <nav aria-labelledby="gh-other-h">
            <h2 id="gh-other-h">Hạng khác</h2>
            <p className="gh-hangs">{each<{ href: string; h: string }>(d.others).map((o) => <a href={o.href} key={o.href}>{o.h}</a>)}</p>
            {d.sameBank && <p className="gh-note">Hạng {d.sameBank} dùng chung bộ {d.total} câu, khác số câu mỗi đề và điểm đạt.</p>}
          </nav>
        </aside>
      </div>
      <GxSrc d={d} />
    </div>
  );
}
