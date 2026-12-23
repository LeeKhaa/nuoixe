// Hẹn giờ đăng: nhãn, giờ chọn nhanh, chữ "còn … nữa"
import { when } from '../lib';

const vnLocal = (ms: number) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 16);
export const henMin = () => vnLocal(Date.now() + 10 * 60e3);
// Mặc định: 8:00 sáng mai
export const henDefault = () => `${vnLocal(Date.now() + 86400e3).slice(0, 10)}T08:00`;
export function henQuick() {
  const day = (n: number) => vnLocal(Date.now() + n * 86400e3).slice(0, 10);
  const out = [];
  const today8pm = `${day(0)}T20:00`;
  if (Date.parse(`${today8pm}:00+07:00`) > Date.now() + 15 * 60e3) out.push({ label: '20:00 hôm nay', at: today8pm });
  out.push({ label: '8:00 sáng mai', at: `${day(1)}T08:00` }, { label: '8:00 ngày kia', at: `${day(2)}T08:00` });
  return out;
}
export function untilText(at: string, now = Date.now()) {
  const m = Math.round((Date.parse(`${at}:00+07:00`) - now) / 60e3);
  if (m <= 0) return 'đang đăng';
  if (m < 60) return `còn ${m} phút`;
  if (m < 48 * 60) return `còn ${Math.floor(m / 60)} giờ ${m % 60 ? `${m % 60} phút` : ''}`.trim();
  return `còn ${Math.round(m / 1440)} ngày`;
}
export const HenBadge = ({ h }: { h: { at: string; error?: string } }) =>
  h.error ? <span className="badge badge--danger">Hẹn giờ lỗi</span> : <span className="badge badge--primary">Hẹn {when(h.at).slice(0, 5)} {h.at.slice(11, 16)}</span>;
