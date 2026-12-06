// Mốc quy định ảnh hưởng chi phí đi xe máy (data/moc-quy-dinh.json, sửa tay, có nguồn và người duyệt).
import data from '../../data/moc-quy-dinh.json' with { type: 'json' };

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function validate(d = data) {
  const e = [];
  if (!Array.isArray(d.items) || !d.items.length) e.push('chưa có mốc nào');
  for (const [i, m] of (d.items || []).entries()) {
    const at = `mốc ${i + 1}`;
    if (!ISO.test(m.date || '')) e.push(`${at}: date phải dạng YYYY-MM-DD`);
    if (!m.title) e.push(`${at}: thiếu title`);
    if (!m.desc) e.push(`${at}: thiếu desc`);
    if (!m.sources?.length || m.sources.some((s) => !s.name || !/^https:\/\//.test(s.url || ''))) e.push(`${at}: cần ít nhất 1 nguồn có tên và link https`);
    if (!ISO.test(m.reviewed || '')) e.push(`${at}: chưa duyệt (thiếu reviewed YYYY-MM-DD)`);
  }
  return e;
}

// Đã áp dụng khi ngày hiệu lực ≤ hôm nay (giờ Việt Nam)
export function list(today, d = data) {
  return [...d.items].sort((a, b) => a.date.localeCompare(b.date)).map((m) => ({ ...m, done: m.date <= today }));
}

export const vnToday = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
