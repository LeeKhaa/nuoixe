// Điện thoại (≤ 599px): chú thích nguồn dài dưới bảng gom vào 1 dòng "Nguồn và cách tính", bấm mới mở.
// Bản dựng sẵn luôn mở như máy tính; đổi sau khi trang chạy để không lệch lúc hydrate.
import { useEffect, useState, type ReactNode } from 'react';

export function SrcFold({ children }: { children: ReactNode }) {
  const [phone, setPhone] = useState(false);
  useEffect(() => setPhone(matchMedia('(max-width: 599px)').matches), []);
  if (!phone) return <>{children}</>;
  return <details className="nx-src"><summary>Nguồn và cách tính</summary><div className="nx-src__body">{children}</div></details>;
}
