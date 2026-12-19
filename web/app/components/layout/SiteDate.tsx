// Ngày hôm nay theo giờ Việt Nam cạnh logo: "Thứ Hai, 7 tháng 12, 2026". Chỉ vẽ trên trình duyệt (HTML dựng sẵn để ẩn).
import { useEffect, useState } from 'react';

const DAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const vnDate = () => new Date(Date.now() + 7 * 3600e3); // đọc bằng getUTC*

export function SiteDate() {
  const [d, setD] = useState<Date | null>(null);
  useEffect(() => {
    setD(vnDate());
    const t = setInterval(() => setD(vnDate()), 60000); // qua nửa đêm thì tự đổi ngày
    return () => clearInterval(t);
  }, []);
  if (!d) return <time className="site-date" id="site-date" hidden />;
  return <time className="site-date" id="site-date" dateTime={d.toISOString().slice(0, 10)}>
    {`${DAYS[d.getUTCDay()]}, ${d.getUTCDate()} tháng ${d.getUTCMonth() + 1}, ${d.getUTCFullYear()}`}
  </time>;
}
