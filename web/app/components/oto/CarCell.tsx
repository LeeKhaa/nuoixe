// Ảnh nhỏ + tên mẫu xe + dòng phụ, dùng trong bảng và danh sách ô tô
import type { ReactNode } from 'react';
import type { Card } from './types';

export const CarCell = ({ car, sub }: { car: Card; sub?: ReactNode }) => (
  <span className="oto-cell">
    {car.thumb ? <img className="oto-cell__img" src={car.thumb} width={96} height={58} alt="" loading="lazy" decoding="async" /> : <span className="oto-cell__img" />}
    <span className="oto-cell__text"><a href={car.href}>{car.name}</a>{sub && <span className="oto-cell__sub">{sub}</span>}</span>
  </span>
);
