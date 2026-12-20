// Tra cứu phạt nguội qua csgt.vn (bản thử): chuẩn hoá biển số, đọc trang kết quả. Không biết giao diện, không gọi mạng.
// Cách csgt.vn nhận yêu cầu (địa chỉ, tên ô) theo trang tra cứu của họ; họ đổi giao diện là phải sửa ở đây.

export const LOAI_XE = { 1: 'Ô tô', 2: 'Xe máy' };

// "30k1-237.89" → "30K123789". Biển VN: 2 số tỉnh + seri (chữ, có thể kèm số) + 4–5 số
export function chuanBien(s) {
  const b = String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  return /^\d{2}[A-Z]{1,2}\d{0,2}\d{4,5}$/.test(b) ? b : null;
}

// Nhãn trên trang kết quả csgt.vn → khóa
const NHAN = {
  'bien kiem soat': 'bien', 'mau bien': 'mauBien', 'loai phuong tien': 'loaiXe',
  'thoi gian vi pham': 'thoiGian', 'dia diem vi pham': 'diaDiem', 'hanh vi vi pham': 'hanhVi',
  'trang thai': 'trangThai', 'don vi phat hien vi pham': 'donVi', 'noi giai quyet vu viec': 'noiGiaiQuyet',
};
const boDau = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/:\s*$/, '').trim();
const giaiMa = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));

// Trang kết quả (HTML) → { viPham: [...], thongBao }. Mỗi lỗi bắt đầu từ dòng "Biển kiểm soát".
export function docKetQua(html) {
  const i = html.indexOf('bodyPrint123');
  const phan = i < 0 ? '' : html.slice(i);
  const dong = giaiMa(phan.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, '\n'))
    .split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const viPham = [];
  let cur = null, khoa = null;
  for (const d of dong) {
    const k = NHAN[boDau(d)];
    if (k) {
      if (k === 'bien') { cur = {}; viPham.push(cur); }
      khoa = cur ? k : null;
      continue;
    }
    if (!cur || !khoa) continue;
    // Nơi giải quyết có nhiều dòng (tên đơn vị, địa chỉ, số điện thoại): gộp lại
    cur[khoa] = cur[khoa] ? `${cur[khoa]}\n${d}` : d;
    if (khoa !== 'noiGiaiQuyet') khoa = null;
  }
  if (viPham.length) return { viPham, thongBao: '' };
  const loi = html.match(/class="[^"]*xe_texterror[^"]*"[^>]*>([\s\S]*?)<\//);
  const thongBao = giaiMa((loi?.[1] || dong.slice(0, 3).join(' ')).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  return { viPham, thongBao };
}
