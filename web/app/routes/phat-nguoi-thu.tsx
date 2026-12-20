// Tra cứu phạt nguội (bản thử, trang ẩn: không menu, không sitemap, noindex). Gọi /api/phat-nguoi (worker/phat-nguoi.js).
import { useEffect, useState, type FormEvent } from 'react';
import type { ViewData } from '../types/page';
import { shared } from '../lib/legacy';

export const loader = () => ({
  ...shared.meta({
    title: 'Tra cứu phạt nguội (thử nghiệm)', path: '/tra-cuu-phat-nguoi-thu', canonical: undefined, current: undefined,
    description: shared.fitDesc('Tra cứu phạt nguội xe máy, ô tô theo biển số, dữ liệu lấy trực tiếp từ trang của Cục Cảnh sát giao thông (csgt.vn).', ['Bản thử nghiệm.']),
  }),
  noindex: true,
}) as ViewData;

type ViPham = { bien?: string; mauBien?: string; loaiXe?: string; thoiGian?: string; diaDiem?: string; hanhVi?: string; trangThai?: string; donVi?: string; noiGiaiQuyet?: string };
type KetQua = { viPham: ViPham[]; thongBao: string };
const DONG: [keyof ViPham, string][] = [['thoiGian', 'Thời gian'], ['diaDiem', 'Địa điểm'], ['hanhVi', 'Hành vi'], ['donVi', 'Đơn vị phát hiện'], ['noiGiaiQuyet', 'Nơi giải quyết']];

async function goi<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  const d = await r.json().catch(() => ({ loi: `Máy chủ trả lỗi ${r.status}.` }));
  if (!r.ok) throw Object.assign(new Error((d.loi || `Lỗi ${r.status}`) + (d.chiTiet ? ` (chi tiết: ${d.chiTiet})` : '')), { saiMa: !!d.saiMa });
  return d as T;
}

export default function PhatNguoiThu() {
  const [bien, setBien] = useState('');
  const [xe, setXe] = useState('2');
  const [ma, setMa] = useState('');
  const [anh, setAnh] = useState<{ anh: string; phien: string } | null>(null);
  const [dangMa, setDangMa] = useState(false);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const [kq, setKq] = useState<KetQua | null>(null);

  const moiMa = async () => {
    setDangMa(true); setMa('');
    try { setAnh(await goi('/api/phat-nguoi/ma')); } catch (e) { setLoi((e as Error).message); setAnh(null); }
    setDangMa(false);
  };
  useEffect(() => { moiMa(); }, []);

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    if (!anh) return;
    setDang(true); setLoi(''); setKq(null);
    try { setKq(await goi<KetQua>('/api/phat-nguoi/tra', { bien, xe, ma, phien: anh.phien })); }
    catch (err) { setLoi((err as Error).message); }
    // Mỗi mã chỉ dùng 1 lần: lấy mã mới cho lần tra sau
    moiMa();
    setDang(false);
  };

  return (
    <div className="container pg">
      <h1 className="pg-h1">Tra cứu phạt nguội <span className="badge badge--warning">Thử nghiệm</span></h1>
      <p className="t-body-lg muted">Dữ liệu lấy trực tiếp từ trang tra cứu của Cục Cảnh sát giao thông (csgt.vn). Web không lưu biển số bạn nhập.</p>
      <form className="pn-form" onSubmit={gui}>
        <div className="field">
          <label className="field__label" htmlFor="pn-bien">Biển số</label>
          <div className="field__control"><input className="field__input" id="pn-bien" value={bien} onChange={(e) => setBien(e.target.value)} placeholder="Ví dụ 59X1-123.45" autoComplete="off" required /></div>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="pn-xe">Loại xe</label>
          <select className="select" id="pn-xe" value={xe} onChange={(e) => setXe(e.target.value)}>
            <option value="2">Xe máy</option>
            <option value="1">Ô tô</option>
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="pn-ma">Mã xác nhận</label>
          <div className="pn-ma">
            {anh ? <img src={anh.anh} alt="Mã xác nhận" width="140" height="44" /> : <span className="muted">{dangMa ? 'Đang lấy mã…' : 'Chưa có mã'}</span>}
            <button className="btn btn--secondary btn--sm" type="button" onClick={moiMa} disabled={dangMa}>Đổi mã</button>
          </div>
          <div className="field__control"><input className="field__input" id="pn-ma" value={ma} onChange={(e) => setMa(e.target.value)} placeholder="Gõ các ký tự trong ảnh" autoComplete="off" required /></div>
        </div>
        <button className="btn btn--primary" type="submit" disabled={dang || !anh}>{dang ? 'Đang tra…' : 'Tra cứu'}</button>
      </form>
      {loi && <div className="alert alert--danger" role="alert"><p>{loi}</p></div>}
      {kq && (
        <section className="pn-kq" aria-live="polite">
          {kq.viPham.length ? <>
            <h2>Có {kq.viPham.length} lỗi vi phạm</h2>
            {kq.viPham.map((v, i) => (
              <article className="pn-vp" key={i}>
                <p><b>{v.bien}</b> {v.trangThai && <span className={`badge badge--${/chưa/i.test(v.trangThai) ? 'danger' : 'success'}`}>{v.trangThai}</span>}</p>
                <dl>{DONG.filter(([k]) => v[k]).map(([k, t]) => <div key={k}><dt>{t}</dt><dd>{v[k]}</dd></div>)}</dl>
              </article>
            ))}
            <p className="muted">Xem mức phạt từng lỗi ở trang <a href="/muc-phat-xe-may">mức phạt xe máy</a> và <a href="/muc-phat-o-to">mức phạt ô tô</a>.</p>
          </> : <div className="alert alert--success"><p>{kq.thongBao || 'Không thấy lỗi vi phạm.'}</p></div>}
        </section>
      )}
    </div>
  );
}
