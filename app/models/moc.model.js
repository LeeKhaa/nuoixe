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
    // Mốc người duyệt: có reviewed. Mốc tự đăng (scripts/cap-nhat-moc.js): auto + checked + ≥ 2 báo khác nhau hoặc 1 nguồn .gov.vn
    if (m.auto) {
      const hosts = new Set((m.sources || []).map((s) => { try { return new URL(s.url).hostname.replace(/^www\./, ''); } catch { return ''; } }));
      if (!ISO.test(m.checked || '')) e.push(`${at}: mốc tự đăng thiếu checked`);
      if (hosts.size < 2 && ![...hosts].some((h) => h.endsWith('.gov.vn'))) e.push(`${at}: mốc tự đăng cần 2 báo khác nhau hoặc nguồn .gov.vn`);
    } else if (!ISO.test(m.reviewed || '')) e.push(`${at}: chưa duyệt (thiếu reviewed YYYY-MM-DD)`);
  }
  return e;
}

// Hiện ở trang chủ: mốc trong 12 tháng qua và mọi mốc sắp tới, tối đa `max` mốc gần hôm nay nhất (khung trang chủ tự cuộn khi dài).
// Đã áp dụng khi ngày hiệu lực ≤ hôm nay (giờ Việt Nam).
export function list(today, d = data, max = 30) {
  const from = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
  const items = d.items.filter((m) => m.date >= from);
  const dist = (m) => Math.abs(Date.parse(m.date) - Date.parse(today));
  const keep = new Set([...items].sort((a, b) => dist(a) - dist(b)).slice(0, max));
  return items.filter((m) => keep.has(m)).sort((a, b) => a.date.localeCompare(b.date)).map((m) => ({ ...m, done: m.date <= today }));
}

export const vnToday = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
