// Đếm lượt dùng công cụ và link lỗi 404, ẩn danh: không cookie, không lưu IP, không lưu nội dung người dùng nhập.
// Trình duyệt gửi { n: 'xem:chi-phi-nuoi-xe' } hoặc { n: '404', path, ref } tới POST /api/dem (public/js/nuoixe.js).
// Số đếm nằm trong một Durable Object dùng SQLite (gói miễn phí), không dùng KV vì KV miễn phí chỉ ghi được 1.000 lần/ngày.

export const NAME = /^(xem|dung|ev):[a-z0-9][a-z0-9.-]{1,59}$/;
export const PATH = /^\/[a-z0-9\-/._%]{0,150}$/i;
export const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|inspectiontool|pagespeed|curl|wget|python|axios|node-fetch/i;
export const KEEP_DAYS = 120;
export const MAX_NAMES_PER_DAY = 200; // chặn ai đó gửi tên rác làm phình bảng
export const MAX_404_PER_DAY = 300;
const RATE = { max: 40, windowMs: 60e3 };

export const vnDay = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);

// Kiểm và làm sạch một lượt gửi. Trả null nếu không hợp lệ.
export function parseHit(body) {
  let d;
  try { d = typeof body === 'string' ? JSON.parse(body) : body; } catch { return null; }
  if (!d || typeof d !== 'object') return null;
  if (d.n === '404') {
    const path = String(d.path || '').split(/[?#]/)[0].slice(0, 151);
    if (!PATH.test(path) || path.startsWith('/api/')) return null;
    // Trang dẫn tới: chỉ giữ tên miền (trang ngoài) hoặc đường dẫn (trang trong web), bỏ tham số
    let ref = '';
    try { if (d.ref) { const u = new URL(d.ref); ref = d.same ? u.pathname.slice(0, 150) : u.hostname.slice(0, 100); } } catch { ref = ''; }
    return { kind: '404', path, ref };
  }
  const n = String(d.n || '');
  return NAME.test(n) ? { kind: 'ev', name: n } : null;
}

// Giới hạn mỗi IP trong bộ nhớ của một bản worker (chỉ để chặn gửi dồn dập, không lưu đi đâu)
const seen = new Map();
export function rateOk(ip, now = Date.now()) {
  if (!ip) return true;
  const r = seen.get(ip);
  if (!r || now > r.reset) { if (seen.size > 5000) seen.clear(); seen.set(ip, { n: 1, reset: now + RATE.windowMs }); return true; }
  r.n++;
  return r.n <= RATE.max;
}

// POST /api/dem: trả 204 ngay, ghi sau (ctx.waitUntil)
export async function dem(request, env, ctx) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  if (BOT.test(request.headers.get('user-agent') || '')) return new Response(null, { status: 204 });
  const text = await request.text();
  if (text.length > 600) return new Response(null, { status: 413 });
  const hit = parseHit(text);
  if (!hit) return new Response(null, { status: 400 });
  if (!env.SO_LIEU || !rateOk(request.headers.get('cf-connecting-ip'))) return new Response(null, { status: 204 });
  const job = stub(env).fetch('https://so-lieu/ghi', { method: 'POST', body: JSON.stringify({ ...hit, day: vnDay() }) }).catch((e) => console.log('dem lỗi', e?.message));
  if (ctx?.waitUntil) ctx.waitUntil(job); else await job;
  return new Response(null, { status: 204 });
}

export const stub = (env) => env.SO_LIEU.get(env.SO_LIEU.idFromName('chinh'));

// Phần lưu trữ, tách khỏi Durable Object để test bằng node:sqlite
export class Store {
  constructor(sql) {
    this.sql = sql;
    sql.exec('CREATE TABLE IF NOT EXISTS ev (day TEXT NOT NULL, name TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, name))');
    sql.exec('CREATE TABLE IF NOT EXISTS nf (day TEXT NOT NULL, path TEXT NOT NULL, ref TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, path, ref))');
  }
  count(q, ...a) { return Number(this.sql.exec(q, ...a).toArray()[0]?.c || 0); }
  add(hit) {
    const { day } = hit;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) return false;
    if (hit.kind === '404') {
      if (this.sql.exec('UPDATE nf SET n = n + 1 WHERE day = ? AND path = ? AND ref = ?', day, hit.path, hit.ref).rowsWritten) return true;
      if (this.count('SELECT COUNT(*) AS c FROM nf WHERE day = ?', day) >= MAX_404_PER_DAY) return false;
      this.sql.exec('INSERT INTO nf (day, path, ref, n) VALUES (?, ?, ?, 1)', day, hit.path, hit.ref);
      return true;
    }
    if (this.sql.exec('UPDATE ev SET n = n + 1 WHERE day = ? AND name = ?', day, hit.name).rowsWritten) return true;
    if (this.count('SELECT COUNT(*) AS c FROM ev WHERE day = ?', day) >= MAX_NAMES_PER_DAY) return false;
    this.sql.exec('INSERT INTO ev (day, name, n) VALUES (?, ?, 1)', day, hit.name);
    return true;
  }
  prune(today) {
    const cut = vnDay(Date.parse(`${today}T00:00:00Z`) - KEEP_DAYS * 864e5 - 7 * 3600e3);
    this.sql.exec('DELETE FROM ev WHERE day < ?', cut);
    this.sql.exec('DELETE FROM nf WHERE day < ?', cut);
  }
  read(from) {
    return {
      ev: this.sql.exec('SELECT day, name, n FROM ev WHERE day >= ? ORDER BY day', from).toArray().map((r) => ({ day: r.day, name: r.name, n: Number(r.n) })),
      nf: this.sql.exec('SELECT path, ref, SUM(n) AS n, MAX(day) AS last FROM nf WHERE day >= ? GROUP BY path, ref ORDER BY n DESC LIMIT 300', from).toArray().map((r) => ({ path: r.path, ref: r.ref, n: Number(r.n), last: r.last })),
    };
  }
  forget404(path) { this.sql.exec('DELETE FROM nf WHERE path = ?', path); }
}

// Durable Object (khai báo trong wrangler.jsonc: SO_LIEU / SoLieu)
export class SoLieu {
  constructor(state) { this.store = new Store(state.storage.sql); }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/ghi') {
      const hit = await request.json();
      this.store.add(hit);
      if (Math.random() < 0.01) this.store.prune(hit.day);
      return new Response(null, { status: 204 });
    }
    if (url.pathname === '/doc') return Response.json(this.store.read(url.searchParams.get('from') || '0000-00-00'));
    if (url.pathname === '/quen-404' && request.method === 'POST') { this.store.forget404((await request.json()).path); return new Response(null, { status: 204 }); }
    return new Response('Không có', { status: 404 });
  }
}
