// Việc cần xử lý (đầu trang Tổng quan): gom lỗi từ việc tự động, bản dựng, token, bài lỗi, hẹn giờ lỗi,
// cảnh báo số liệu, link 404 nhiều lượt. Không có gì thì báo "mọi thứ bình thường".
import { useEffect, useState, type ReactNode } from 'react';
import { api, me, tokenDays, TOKEN_WARN_DAYS } from '../lib';

type Item = { k: 'danger' | 'warning' | 'info'; text: ReactNode; href?: string; act?: string };

export function collect(o: any, p: any, extra: { hen?: Record<string, any>; data?: any; token?: any; nf?: any[] }): Item[] {
  const out: Item[] = [];
  for (const j of o.jobs) if (j.last?.status === 'completed' && ['failure', 'timed_out', 'startup_failure'].includes(j.last.conclusion))
    out.push(j.file === 'cap-nhat-xang.yml' || j.file === 'cap-nhat-xe.yml'
      ? { k: 'danger', text: <>Việc tự động <b>{j.name}</b> chạy lỗi lần gần nhất: giá trên web có thể đã cũ.</>, href: j.file === 'cap-nhat-xang.yml' ? '#/so-lieu?sua=xang' : '#/so-lieu?cu=1', act: 'Sửa giá tay' }
      : { k: 'danger', text: <>Việc tự động <b>{j.name}</b> chạy lỗi lần gần nhất.</>, href: j.last.url, act: 'Xem lỗi ↗' });
  if (o.build.some((c: any) => c.conclusion === 'failure' || c.conclusion === 'timed_out'))
    out.push({ k: 'danger', text: <>Bản dựng mới nhất bị lỗi, web vẫn chạy bản trước.</>, href: '#/so-tay?muc=ban-dung-loi', act: 'Cách xử lý' });
  if (!o.nhacGio.coToken) out.push({ k: 'danger', text: <>Chưa có token GitHub (GH_TOKEN): không lưu bài, sửa số liệu được.</>, href: '#/so-tay?muc=token', act: 'Cách thêm' });
  else {
    const d = tokenDays(extra.token);
    if (extra.token && !extra.token.ok) out.push({ k: 'danger', text: <>Token GitHub không dùng được.</>, href: '#/so-tay?muc=token', act: 'Cách thay' });
    else if (d !== null && d < TOKEN_WARN_DAYS) out.push({ k: d < 3 ? 'danger' : 'warning', text: <>Token GitHub {d < 0 ? 'đã hết hạn' : `hết hạn sau ${d} ngày`}.</>, href: '#/so-tay?muc=token', act: 'Cách thay' });
  }
  const bad = p.posts.filter((x: any) => x.errors.length);
  if (bad.length) out.push({ k: 'danger', text: <><b>{bad.length} bài</b> lỗi khi dựng web (không lên được).</>, href: '#/bai?loc=xu-ly', act: 'Xem bài' });
  const henErr = Object.entries(extra.hen || {}).filter(([, h]: any) => h.error);
  if (henErr.length) out.push({ k: 'danger', text: <><b>{henErr.length} bài</b> hẹn giờ đăng không đăng được.</>, href: `#/bai/${henErr[0][0]}`, act: 'Mở bài' });
  for (const w of extra.data?.warnings || []) out.push({ k: w.level === 'danger' ? 'danger' : 'warning', text: <>Số liệu: {w.text}</>, href: '#/so-lieu', act: 'Mở Số liệu' });
  const nf = (extra.nf || []).filter((x) => x.n >= 5);
  if (nf.length) out.push({ k: 'info', text: <><b>{nf.length} link lỗi 404</b> có từ 5 lượt trở lên trong 7 ngày.</>, href: '#/luot-dung?ngay=7', act: 'Thêm chuyển hướng' });
  const flags = p.posts.filter((x: any) => !x.draft && x.flags.length).length;
  if (flags) out.push({ k: 'info', text: <>{flags} bài đã đăng còn thiếu ảnh, mô tả hoặc hỏi đáp.</>, href: '#/bai?loc=xu-ly', act: 'Xem bài' });
  return out;
}

export function Alerts({ overview, posts }: { overview: any; posts: any }) {
  const [extra, setExtra] = useState<{ hen?: any; data?: any; token?: any; nf?: any[] } | null>(null);
  useEffect(() => {
    const safe = <T,>(p: Promise<T>) => p.catch(() => undefined);
    Promise.all([safe(api('schedule')), safe(api('data')), safe(me()), safe(api('luot-dung?days=7'))])
      .then(([h, d, m, l]: any[]) => setExtra({ hen: h?.items, data: d, token: m?.token, nf: l?.notFound }));
  }, [overview]);
  const list = collect(overview, posts, extra || {});
  const order = { danger: 0, warning: 1, info: 2 };
  list.sort((a, b) => order[a.k] - order[b.k]);
  return <section className="ad-card ad-alerts" aria-live="polite">
    <div className="ad-card__head"><h2>Việc cần xử lý</h2><span className="ad-muted">{extra ? 'Gom từ việc tự động, bản dựng, bài viết, số liệu, link lỗi' : 'Đang kiểm tra…'}</span></div>
    {list.length ? <ul className="ad-alerts__list">{list.map((x, i) => <li key={i} className={`ad-alerts__i ad-alerts__i--${x.k}`}>
      <span>{x.text}</span>{x.href ? <a className="btn btn--ghost btn--sm" href={x.href} {...(x.href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {})}>{x.act}</a> : null}
    </li>)}</ul> : <p className="ad-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>Mọi thứ bình thường, không có việc gì cần xử lý.</p>}
  </section>;
}
