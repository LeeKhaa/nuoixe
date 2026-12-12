// Cửa vào Cloudflare Worker: /api/* đi qua controller, còn lại là file tĩnh trong dist/.
import { handle, feedback } from '../app/controllers/chat.controller.js';
import { nhacGio, trangThai } from './nhac-gio.js';
import { admin, publishScheduled } from './admin.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/chat') return handle(request, env);
    if (pathname === '/api/feedback') return feedback(request, env);
    if (pathname === '/api/nhac-gio') return trangThai(env);
    if (pathname === '/api/admin' || pathname.startsWith('/api/admin/')) return admin(request, env);
    if (pathname.startsWith('/api/')) return new Response('Không có', { status: 404 });
    return env.ASSETS.fetch(request);
  },
  // Mỗi 5 phút: nhắc giờ dự phòng cho các việc tự động trên GitHub (worker/nhac-gio.js)
  // và đăng các bài đã đến giờ hẹn (worker/admin-flow.js)
  async scheduled(event, env, ctx) {
    const now = new Date(event.scheduledTime);
    ctx.waitUntil(nhacGio(now, env));
    ctx.waitUntil(publishScheduled(now, env).catch((e) => console.log('hen-dang lỗi', e?.stack || e)));
  },
};
