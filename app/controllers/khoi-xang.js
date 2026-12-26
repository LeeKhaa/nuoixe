// Khung giá xăng | dầu (vùng 1) ở trang chủ và trang giá xăng: mỗi loại một nửa, kèm chênh so với kỳ trước
import { ron95, dau, change } from '../models/xang.model.js';
import { formatSo } from '../models/so.js';
import { formatDate } from './shared.js';

const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const weekday = (iso) => WEEKDAYS[new Date(`${iso.slice(0, 10)}T00:00:00Z`).getUTCDay()];

export const TEN = { xang: 'Xăng E10 RON 95-III', dau: 'Dầu DO 0,05S-II' };

// Mức tăng giảm để hiện ▲ ▼; không đổi hoặc chưa có kỳ trước thì rỗng
export const delta = (d) => (d ? { dir: d < 0 ? 'down' : 'up', arrow: d < 0 ? '▼' : '▲', word: d < 0 ? 'giảm' : 'tăng', diff: formatSo(Math.abs(d)) } : {});

const item = (name, x) => x && {
  name, price: formatSo(x.price), date: formatDate(x.effective.slice(0, 10)), time: x.effective.slice(11, 16), weekday: weekday(x.effective), ...delta(change(x)?.diff),
};
export const fuelBlock = () => [item(TEN.xang, ron95()), item(TEN.dau, dau())].filter(Boolean);
