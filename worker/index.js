// Cửa vào Cloudflare Worker: /api/* đi qua controller, còn lại là file tĩnh trong dist/.
import { handle, feedback } from '../app/controllers/chat.controller.js';
import { nhacGio, trangThai } from './nhac-gio.js';
import { admin } from './admin.js';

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
  // Nhắc giờ dự phòng cho các việc tự động trên GitHub (worker/nhac-gio.js)
  async scheduled(event, env, ctx) {
    ctx.waitUntil(nhacGio(new Date(event.scheduledTime), env));
  },
};
