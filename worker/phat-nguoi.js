// Tra cứu phạt nguội (bản thử): Worker làm trung gian cho trang tra cứu của csgt.vn.
// Người dùng tự gõ mã xác nhận (không tự giải mã). Không lưu, không ghi log biển số.
// GET  /api/phat-nguoi/ma   → { anh: ảnh mã (data:), phien: cookie phiên csgt.vn (mã hoá base64, trình duyệt giữ) }
// POST /api/phat-nguoi/tra  { bien, xe, ma, phien } → { viPham: [...], thongBao } | { loi, saiMa? }
import { chuanBien, docKetQua, LOAI_XE } from '../app/models/phatnguoi.model.js';

const GOC = 'https://www.csgt.vn/';
const FORM = `${GOC}tra-cuu-phuong-tien-vi-pham.html`;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const HET_GIO = 20e3;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const goi = (url, init = {}) => fetch(url, { ...init, signal: AbortSignal.timeout(HET_GIO), headers: { 'user-agent': UA, referer: FORM, ...init.headers } });
// Set-Cookie → "a=1; b=2"
const cookieTu = (res) => (res.headers.getSetCookie?.() || [res.headers.get('set-cookie') || '']).map((c) => c.split(';')[0]).filter(Boolean).join('; ');
const b64 = (buf) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };

// Giới hạn mỗi IP (trong bộ nhớ của từng máy Cloudflare, đủ cho bản thử): 40 lần gọi / 10 phút
const LUOT = new Map();
function quaLuot(ip) {
  const now = Date.now();
  const l = (LUOT.get(ip) || []).filter((t) => now - t < 600e3);
  l.push(now);
  LUOT.set(ip, l);
  return l.length > 40;
}

async function layMa() {
  // Mở trang tra cứu trước như trình duyệt (lấy cookie phiên), rồi mới lấy ảnh mã trong cùng phiên
  const f = await goi(FORM, { redirect: 'manual' });
  const c0 = cookieTu(f);
  if (f.status >= 300) throw new Error(`trang tra cứu csgt.vn trả ${f.status}${f.headers.get('location') ? ` → ${f.headers.get('location')}` : ''}`);
  const r = await goi(`${GOC}lib/captcha/captcha.class.php?t=${Date.now()}`, { headers: c0 ? { cookie: c0 } : {}, redirect: 'manual' });
  if (!r.ok) throw new Error(`ảnh mã csgt.vn trả ${r.status}`);
  const type = r.headers.get('content-type') || 'image/png';
  if (!type.startsWith('image/')) throw new Error(`csgt.vn không trả ảnh mã (nhận ${type})`);
  // Gộp cookie của 2 lần (trang tra cứu + ảnh mã), cookie sau ghi đè cookie trước cùng tên
  const gop = new Map([c0, cookieTu(r)].join('; ').split('; ').filter(Boolean).map((x) => [x.split('=')[0], x]));
  return { anh: `data:${type};base64,${b64(await r.arrayBuffer())}`, phien: btoa([...gop.values()].join('; ')) };
}

async function tra({ bien, xe, ma, phien }) {
  const b = chuanBien(bien);
  if (!b) return json({ loi: 'Biển số không đúng dạng (ví dụ 30K123456 hoặc 59X112345).' }, 400);
  if (!LOAI_XE[xe]) return json({ loi: 'Chọn loại xe.' }, 400);
  if (!/^[0-9a-zA-Z]{3,8}$/.test(String(ma || ''))) return json({ loi: 'Nhập mã xác nhận trong ảnh.', saiMa: true }, 400);
  let cookie = '';
  try { cookie = atob(String(phien || '')); } catch { /* phiên hỏng: csgt.vn sẽ báo sai mã */ }
  const r = await goi(`${GOC}?mod=contact&task=tracuu_post&ajax`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', 'x-requested-with': 'XMLHttpRequest', origin: GOC.slice(0, -1), cookie },
    body: new URLSearchParams({ BienKS: b, Xe: String(xe), captcha: ma, ipClient: '9.9.9.91', cUrl: FORM }),
  });
  const text = (await r.text()).replace(/^\uFEFF/, '').trim();
  if (text === '404') return json({ loi: 'Mã xác nhận chưa đúng, thử mã mới.', saiMa: true }, 400);
  let res;
  try { res = JSON.parse(text); } catch { throw new Error(`csgt.vn trả nội dung lạ (${r.status})`); }
  if (!res.href) return json({ loi: res.error || 'csgt.vn không trả kết quả.' }, 502);
  const kq = await goi(res.href, { headers: { cookie } });
  return json(docKetQua(await kq.text()));
}

export async function phatNguoi(request, env) {
  if (env.PHAT_NGUOI === 'tat') return json({ loi: 'Tạm tắt tra cứu.' }, 503);
  const { pathname } = new URL(request.url);
  const ip = request.headers.get('cf-connecting-ip') || '';
  try {
    if (quaLuot(ip)) return json({ loi: 'Tra nhiều quá, thử lại sau ít phút.' }, 429);
    if (pathname === '/api/phat-nguoi/ma' && request.method === 'GET') return json(await layMa());
    if (pathname === '/api/phat-nguoi/tra' && request.method === 'POST') return await tra(await request.json().catch(() => ({})));
    return json({ loi: 'Không có' }, 404);
  } catch (e) {
    // Không ghi biển số vào log, chỉ ghi lỗi
    console.log('phat-nguoi lỗi', e?.message || e);
    const het = e?.name === 'TimeoutError';
    // Bản thử: kèm lý do kỹ thuật (không chứa biển số) để dò lỗi
    const lyDo = [e?.name, e?.message, e?.cause?.message].filter(Boolean).join(': ').slice(0, 200);
    return json({ loi: het ? 'csgt.vn không phản hồi (quá 20 giây). Thử lại sau.' : 'Chưa tra được từ csgt.vn lúc này. Thử lại sau.', chiTiet: lyDo }, 502);
  }
}
