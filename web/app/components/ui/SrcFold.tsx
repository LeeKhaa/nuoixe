// Chú thích, nguồn dài dưới bảng: gom vào 1 dòng "Nguồn và cách tính", bấm mới mở.
import type { ReactNode } from 'react';

export const SrcFold = ({ children }: { children: ReactNode }) =>
  <details className="nx-src"><summary>Nguồn và cách tính</summary><div className="nx-src__body">{children}</div></details>;
