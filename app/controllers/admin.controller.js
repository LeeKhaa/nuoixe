// Trang quản trị /admin: một trang tĩnh (giao diện chạy bằng JS, gọi /api/admin/*) + dữ liệu build cho trình soạn bài.
// Trang được Cloudflare Access chặn (chỉ email được cấp mới vào), không vào sitemap, có noindex.
import fs from 'node:fs';
import { site } from '../config.js';
import * as blog from '../models/blog.model.js';
import * as xe from '../models/xe.model.js';
import { POST_LIMITS } from '../models/blog.rules.js';
import { soLieu } from './blog.controller.js';
import * as oto from '../models/oto.model.js';
import * as otoAnh from '../models/oto-anh.model.js';
import * as loc from '../models/oto-loc.model.js';
import { specView, specSource } from './oto-view.js';
import * as cum from '../models/cum.model.js';
import { numbers as allNumbers } from '../models/blog.numbers.js';
import { hubNumbers } from './cum.controller.js';

export const page = () => ({ view: 'admin/index', data: { site, pageTitle: `Quản trị · ${site.name}` } });

// dist/admin/meta.json: ô số (khóa → số đang dùng), xe, đường dẫn có trên web, ảnh đã tải.
// Trình soạn và API dùng file này để kiểm tra bài giống hệt lúc build.
// Mã nguồn, dữ liệu có link cứng tới bài blog (bài đó không xoá được từ trang quản trị cho tới khi bỏ link)
const CODE_DIRS = ['../../app/', '../../data/', '../../public/js/'];
export function codeRefs(slugs) {
  const out = {};
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = new URL(e.name + (e.isDirectory() ? '/' : ''), dir);
      if (e.isDirectory()) { if (e.name !== 'vendor') walk(f); continue; }
      if (!/\.(js|json|html)$/.test(e.name)) continue;
      const text = fs.readFileSync(f, 'utf8');
      for (const [, s] of text.matchAll(/\/blog\/([a-z0-9-]+)/g)) {
        if (!slugs.includes(s)) continue;
        const rel = f.pathname.slice(new URL('../../', import.meta.url).pathname.length);
        (out[s] ||= []).includes(rel) || out[s].push(rel);
      }
    }
  };
  for (const d of CODE_DIRS) walk(new URL(d, import.meta.url));
  return out;
}

export function meta(paths) {
  const sl = soLieu().data;
  const numbers = allNumbers();
  const groups = sl.groups.map((g) => ({ name: g.name, rows: g.rows.map((r) => ({ key: r.key, note: r.note })) }));
  const slugs = fs.readdirSync(new URL('../../content/blog/', import.meta.url)).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, ''));
  return {
    builtAt: new Date().toISOString(),
    numbers,
    hubNumbers: hubNumbers(), // ô số trang trụ cột (thêm top.*, phat.*, khithai.*): màn Nội dung kiểm trước khi lưu
    groups,
    carKeys: sl.carKeys,
    cars: xe.withPage().map((c) => ({ slug: c.slug, name: c.fullName })),
    categories: blog.CATEGORIES,
    cums: cum.all().map((h) => h.slug),
    // Xoá bài: link cũ chuyển 301 về trang trụ cột của cụm (worker/admin-flow.js → hubPathOf)
    categoryHub: cum.CATEGORY_HUB,
    cumPaths: Object.fromEntries(cum.all().map((h) => [h.slug, h.path])),
    tools: Object.fromEntries(Object.entries(blog.TOOLS).map(([k, v]) => [k, v.title])),
    limits: POST_LIMITS,
    paths: [...paths].sort(),
    codeRefs: codeRefs(slugs),
    images: Object.fromEntries(slugs.map((s) => [s, blog.imageManifest(s)]).filter(([, m]) => m)),
  };
}

// dist/admin/o-to.json: tình trạng dữ liệu từng mẫu ô tô (thông số, ảnh, số chỗ) để màn Nội dung → Ô tô chỉ ra mẫu còn thiếu
export function otoStatus() {
  return Object.fromEntries(oto.all().map((m) => {
    const spec = specView(m), src = specSource(m.slug), img = otoAnh.bySlug(m.slug);
    return [m.slug, {
      thumb: otoAnh.thumbOf(m.slug), colors: img?.colors.length || 0, spin: !!img?.colors.some((c) => c.spin),
      spec: spec ? spec.versions.length : 0, missing: spec?.missing || [], specUrl: src?.url || null,
      seats: loc.seatsOf(m), kieu: loc.bodyOf(m),
    }];
  }));
}
