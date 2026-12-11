// Thông tin chung của site. Đổi tên miền / tên web chỉ cần sửa ở đây.
export const site = {
  name: 'Cẩm Nang Xe Việt',
  tagline: 'Tính chi phí nuôi xe, trả góp và so sánh xe máy',
  url: 'https://camnangxeviet.com',
  // Địa chỉ cũ / phụ: mở ở đây thì tự chuyển về url (trang tĩnh không qua Worker nên chuyển bằng JS, kèm canonical)
  oldHosts: ['nuoixe.dieuphoixe.workers.dev', 'www.camnangxeviet.com'],
  lang: 'vi',
  year: new Date().getFullYear(),
  // Email nhận góp ý / báo số sai. null = chưa có (trang Liên hệ ghi "đang cập nhật").
  contactEmail: 'lienhe@camnangxeviet.com',
  // Nơi báo số sai công khai (cần tài khoản GitHub)
  issuesUrl: 'https://github.com/LeeKhaa/nuoixe/issues',
  // Trang Facebook chính thức: hiện ở chân trang, Giới thiệu, Liên hệ và trong sameAs của dữ liệu Organization. null = ẩn.
  facebookUrl: 'https://www.facebook.com/camnangxeviet',
  // Mã Cloudflare Web Analytics (dashboard → Analytics & Logs → Web Analytics). null = chưa gắn.
  analyticsToken: '682c25d533764016ae9f6056eb301ff7',
  // Mã xác minh Google Search Console (thẻ HTML, chỉ phần content). null = chưa gắn.
  // Trợ lý AI: hiện nút chat. Khóa AI đặt trong Cloudflare (Secrets), không ở đây.
  chatEnabled: true,
  // Khóa công khai Cloudflare Turnstile (chống bot). null = chưa dùng.
  turnstileSiteKey: null,
  // Google AdSense: mã nhà xuất bản dạng 'ca-pub-1234567890123456' (AdSense → Tài khoản → Thông tin tài khoản).
  // Đặt mã là đủ: build tự gắn mã AdSense (Auto ads) vào mọi trang, tạo /ads.txt và bật mục Quảng cáo/cookie
  // trong Chính sách bảo mật, Điều khoản, Giới thiệu. null = chưa dùng.
  adsenseClient: null,
  // Người/đơn vị đứng sau web, hiện ở trang Giới thiệu (Google AdSense và người đọc cần biết ai chịu trách nhiệm). null = ẩn.
  owner: 'CamNangXeViet',
  googleVerification: 'KelbmGX_2E4iDV-EyGPRjW86ryfLUATaFq3SFer7c0Y',
};
