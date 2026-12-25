// Ảnh ô tô: đọc data/o-to-anh.json (scripts/tai-anh-o-to.js tải ảnh từ trang hãng/đại lý về public/img/o-to/).
// Mỗi mẫu: nguồn ảnh (tên, link, ngày tra), phiên bản lấy ảnh, các màu. Mỗi màu có ảnh tĩnh (img)
// và nếu nguồn có ảnh xoay: ảnh ghép các khung (spin, frames khung, cols cột). Màu đầu có thêm ảnh nhỏ <img>-nho.webp.
import fs from 'node:fs';
import raw from '../../data/o-to-anh.json' with { type: 'json' };

export const bySlug = (slug) => raw.models[slug] || null;
export const thumbOf = (slug) => raw.models[slug]?.colors[0].img.replace(/\.webp$/, '-nho.webp') || null; // ảnh nhỏ 240px

// Trả về danh sách lỗi (rỗng = hợp lệ). checkFiles: kiểm cả tệp ảnh có trong public/
export function validate(data, { checkFiles = false } = {}) {
  const errors = [];
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const exists = (p) => fs.existsSync(new URL(`../../public${p}`, import.meta.url));
  for (const [slug, m] of Object.entries(data.models || {})) {
    if (!m.src?.name || !/^https:\/\//.test(m.src?.url || '')) errors.push(`${slug}: thiếu nguồn ảnh`);
    if (!isDate(m.src?.accessed)) errors.push(`${slug}: thiếu ngày tra ảnh`);
    if (!m.colors?.length) errors.push(`${slug}: không có ảnh`);
    if (checkFiles && m.colors?.length && !exists(m.colors[0].img.replace(/\.webp$/, '-nho.webp'))) errors.push(`${slug}: thiếu ảnh nhỏ`);
    for (const c of m.colors || []) {
      if (!c.name) errors.push(`${slug}: màu thiếu tên`);
      if (c.hex != null && !/^#[0-9a-f]{6}$/i.test(c.hex)) errors.push(`${slug} ${c.name}: mã màu sai`);
      if (c.hex2 != null && !/^#[0-9a-f]{6}$/i.test(c.hex2)) errors.push(`${slug} ${c.name}: mã màu thứ 2 sai`);
      if (!/^\/img\/o-to\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(c.img || '')) errors.push(`${slug} ${c.name}: đường dẫn ảnh sai`);
      if (!(c.w > 0 && c.h > 0)) errors.push(`${slug} ${c.name}: thiếu kích thước`);
      if (c.spin && !(c.frames > 1 && c.cols > 0)) errors.push(`${slug} ${c.name}: ảnh xoay thiếu số khung`);
      if (checkFiles) for (const p of [c.img, c.spin].filter(Boolean)) if (!exists(p)) errors.push(`${slug}: thiếu tệp ${p}`);
    }
  }
  return errors;
}
