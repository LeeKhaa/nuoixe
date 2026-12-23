// Cửa vào Cloudflare Worker: /api/* đi qua controller, còn lại là file tĩnh trong dist/.
import { handle, feedback } from '../app/controllers/chat.controller.js';
import { nhacGio, trangThai } from './nhac-gio.js';
import { admin, publishScheduled } from './admin.js';
import { dem } from './so-lieu.js';
import { saoLuu } from './sao-luu.js';
import { zaloWebhook, zaloCron } from './zalo.js';
import { botCron } from './bot-viec.js';

// Durable Object đếm lượt dùng (wrangler.jsonc → durable_objects)
export { SoLieu } from './so-lieu.js';

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/chat') return handle(request, env);
    if (pathname === '/api/feedback') return feedback(request, env);
    if (pathname === '/api/nhac-gio') return trangThai(env);
    if (pathname === '/api/dem') return dem(request, env, ctx);
    if (pathname === '/api/zalo') return zaloWebhook(request, env);
    if (pathname === '/api/admin' || pathname.startsWith('/api/admin/')) return admin(request, env);
    if (pathname.startsWith('/api/')) return new Response('Không có', { status: 404 });
    return env.ASSETS.fetch(request);
  },
  // Mỗi 5 phút: nhắc giờ dự phòng cho các việc tự động trên GitHub (worker/nhac-gio.js)
  // đăng các bài đã đến giờ hẹn (worker/admin-flow.js), báo bài viết theo lệnh Zalo đã lên web (worker/zalo.js), mỗi ngày một lần sao lưu dữ liệu KV (worker/sao-luu.js)
  async scheduled(event, env, ctx) {
    const now = new Date(event.scheduledTime);
    ctx.waitUntil(nhacGio(now, env));
    // Bài hẹn giờ đăng xong (hoặc lỗi) thì bot Zalo báo chủ web
    const hen = publishScheduled(now, env).catch((e) => { console.log('hen-dang lỗi', e?.stack || e); return []; });
    ctx.waitUntil(hen.then((r) => zaloCron(now, env, r)).catch((e) => console.log('zalo lỗi', e?.stack || e)));
    ctx.waitUntil(botCron(now, env).catch((e) => console.log('giao bot lỗi', e?.stack || e)));
    ctx.waitUntil(saoLuu(now, env).catch((e) => console.log('sao-luu lỗi', e?.stack || e)));
  },
};
