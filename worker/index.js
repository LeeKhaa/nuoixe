// Cửa vào Cloudflare Worker: /api/* đi qua controller, còn lại là file tĩnh trong dist/.
import { handle, feedback } from '../app/controllers/chat.controller.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/chat') return handle(request, env);
    if (pathname === '/api/feedback') return feedback(request, env);
    if (pathname.startsWith('/api/')) return new Response('Không có', { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
