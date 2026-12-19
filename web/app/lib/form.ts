// Kiểm ô số của form công cụ (giống hàm num() trong public/js/*.js): trả số (null nếu để trống) và lỗi.
import { parseSo } from '../../../app/models/so.js';

export function checkNum(raw: string, min: number, max: number, msg: string) {
  const { value, error } = parseSo(raw) as { value: number | null; error?: string };
  const err = error || (value !== null && (value < min || value > max) ? msg : '');
  return { value: err ? undefined : value, err };
}
