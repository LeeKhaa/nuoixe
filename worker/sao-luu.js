// Sao lưu dữ liệu chỉ nằm trong KV (Kế hoạch bài, lịch hẹn giờ đăng): mỗi ngày một bản, giữ 60 ngày, cũng trong KV.
// Không ghi vào GitHub vì repo công khai (kế hoạch, ghi chú, email người hẹn giờ không được lộ ra ngoài).
import { PLAN_KEY, SCHEDULE_KEY } from './admin-flow.js';

export const KEYS = [PLAN_KEY, SCHEDULE_KEY];
export const PREFIX = 'sao-luu:';
export const KEEP_DAYS = 60;
const vnNowParts = (now) => { const d = new Date(now.getTime() + 7 * 3600e3); return { day: d.toISOString().slice(0, 10), hour: d.getUTCHours(), min: d.getUTCMinutes() }; };

// Chạy trong cron 5 phút; chỉ làm việc ở lượt 03:00–03:04 giờ Việt Nam (hoặc force)
export async function saoLuu(now, env, { force = false } = {}) {
  const kv = env.CHAT_KV;
  if (!kv) return { skipped: 'kv' };
  const t = vnNowParts(now);
  if (!force && !(t.hour === 3 && t.min < 5)) return { skipped: 'gio' };
  const done = [];
  for (const key of KEYS) {
    const value = await kv.get(key);
    if (value == null) continue;
    // Giống bản gần nhất thì thôi (đỡ tốn lượt ghi KV)
    const last = await kv.get(`${PREFIX}${key}:moi-nhat`);
    if (last === value) continue;
    await kv.put(`${PREFIX}${key}:${t.day}`, value, { expirationTtl: KEEP_DAYS * 86400 });
    await kv.put(`${PREFIX}${key}:moi-nhat`, value);
    done.push(key);
  }
  return { done, day: t.day };
}

export async function listBackups(env) {
  const { keys } = await env.CHAT_KV.list({ prefix: PREFIX });
  return keys.map((k) => k.name.slice(PREFIX.length)).filter((n) => !n.endsWith(':moi-nhat'))
    .map((n) => { const i = n.lastIndexOf(':'); return { key: n.slice(0, i), day: n.slice(i + 1) }; })
    .filter((x) => KEYS.includes(x.key) && /^\d{4}-\d{2}-\d{2}$/.test(x.day))
    .sort((a, b) => b.day.localeCompare(a.day));
}

export const backupKey = (key, day) => (KEYS.includes(key) && /^\d{4}-\d{2}-\d{2}$/.test(day) ? `${PREFIX}${key}:${day}` : null);
