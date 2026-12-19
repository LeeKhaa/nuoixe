// Thanh tỉ lệ trong ô bảng. CSP cấm style viết trong HTML nên đặt độ rộng bằng JS sau khi vẽ.
import { useLayoutEffect, useRef } from 'react';

export function Bar({ width }: { width: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { if (ref.current) ref.current.style.width = width; }, [width]);
  return <span className="cp-bar"><span ref={ref} /></span>;
}
