// Nhắc giờ dự phòng cho GitHub Actions: lịch "schedule" của GitHub hay trễ, có hôm bỏ hẳn.
// Cloudflare chạy hàm này mỗi 5 phút (lịch ghi trong wrangler.jsonc). Việc nào đã quá giờ hẹn ~1 tiếng
// mà GitHub chưa chạy lần nào (kể cả đang chạy) thì bấm chạy (workflow_dispatch). Đã chạy rồi thì thôi → không chạy 2 lần.
// Cần secret GH_TOKEN (Cloudflare → Worker nuoixe → Settings → Variables and Secrets):
// token GitHub loại fine-grained, chỉ repo nuoixe, quyền Actions: Read and write. Không có token thì bỏ qua.

export const REPO = 'LeeKhaa/nuoixe';
// Giờ UTC, giống cron trong .github/workflows/*.yml. days: thứ trong tuần (0 = Chủ nhật), bỏ trống = mỗi ngày.
// only: việc chỉ Cloudflare hẹn giờ (workflow không có schedule), vì chạy 2 lần sẽ hỏng (vd 2 bài nháp).
export const JOBS = [
  { file: 'cap-nhat-xang.yml', at: '00:23' },
  { file: 'cap-nhat-xang.yml', at: '09:23' },
  { file: 'cap-nhat-xe.yml', at: '01:41', days: [1] },
  { file: 'cap-nhat-moc.yml', at: '02:13' },
  { file: 'doi-ngay.yml', at: '17:07' }, // dựng lại web ngày đổi quy định (0:07 giờ VN)
];

// Cloudflare gọi mỗi 5 phút. Việc đến hạn: đã quá giờ hẹn từ GRACE (5 phút) đến WINDOW (6 tiếng).
// Trong khoảng đó, lần nào thấy GitHub chưa chạy thì bấm chạy; đã có lần chạy (của GitHub hoặc do mình bấm) thì thôi.
export const GRACE = 5 * 60e3;
export const WINDOW = 6 * 3600e3;
export function dueJobs(now, jobs = JOBS) {
  const out = [];
  for (const back of [1, 0]) { // hôm qua (việc hẹn gần nửa đêm) rồi hôm nay
    const day = new Date(now.getTime() - back * 86400e3).toISOString().slice(0, 10);
    for (const j of jobs) {
      const t = Date.parse(`${day}T${j.at}:00Z`);
      const late = now.getTime() - t;
      if (late < GRACE || late >= WINDOW) continue;
      if (j.days && !j.days.includes(new Date(t).getUTCDay())) continue;
      out.push({ ...j, since: `${day}T${j.at}:00Z` });
    }
  }
  return out;
}

const gh = (env, path, init = {}) => fetch(`https://api.github.com/repos/${REPO}${path}`, {
  ...init,
  headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'nuoixe-nhac-gio', 'x-github-api-version': '2022-11-28', ...(init.body ? { 'content-type': 'application/json' } : {}) },
});

// Ghi lại lần chạy gần nhất vào KV để xem từ xa qua /api/nhac-gio (không ghi token)
const LAST = 'nhac-gio:last';
async function remember(env, now, out) {
  try { await env.CHAT_KV?.put(LAST, JSON.stringify({ at: now.toISOString(), coToken: !!env.GH_TOKEN, ketQua: out })); } catch {}
}

// GET /api/nhac-gio: lần chạy gần nhất + có token hay không (chỉ có/không, không lộ giá trị)
export async function trangThai(env) {
  const last = env.CHAT_KV ? await env.CHAT_KV.get(LAST, 'json') : null;
  return Response.json({ coToken: !!env.GH_TOKEN, lanChayGanNhat: last }, { headers: { 'cache-control': 'no-store' } });
}

export async function nhacGio(now, env) {
  if (!env.GH_TOKEN) { console.log('nhac-gio: chưa có GH_TOKEN, bỏ qua'); if (now.getUTCMinutes() < 5) await remember(env, now, []); return []; }
  const out = [];
  const kv = env.CHAT_KV;
  for (const j of dueJobs(now)) {
    // Việc này hôm nay đã xong (đã thấy chạy hoặc đã bấm chạy) thì không hỏi GitHub nữa
    const doneKey = `nhac-gio:xong:${j.file}@${j.since}`;
    if (kv && await kv.get(doneKey)) continue;
    const markDone = async () => { try { await kv?.put(doneKey, '1', { expirationTtl: 2 * 86400 }); } catch {} };
    // Có lần chạy nào tạo sau giờ hẹn trừ 10 phút (GitHub đôi khi chạy sớm vài phút)?
    const since = new Date(Date.parse(j.since) - 600e3).toISOString().replace(/\.\d+Z$/, 'Z');
    const r = await gh(env, `/actions/workflows/${j.file}/runs?per_page=1&created=${encodeURIComponent(`>=${since}`)}`);
    if (!r.ok) { out.push({ file: j.file, at: j.at, result: `lỗi đọc ${r.status}` }); continue; }
    if ((await r.json()).total_count > 0) { out.push({ file: j.file, at: j.at, result: 'đã chạy' }); await markDone(); continue; }
    const d = await gh(env, `/actions/workflows/${j.file}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main' }) });
    out.push({ file: j.file, at: j.at, result: d.status === 204 ? 'đã bấm chạy' : `lỗi bấm chạy ${d.status}` });
    if (d.status === 204) await markDone();
  }
  for (const o of out) console.log(`nhac-gio: ${o.file} (${o.at} UTC): ${o.result}`);
  // Ghi KV khi có bấm chạy/lỗi, hoặc mỗi giờ 1 lần (KV miễn phí giới hạn số lần ghi mỗi ngày)
  if (now.getUTCMinutes() < 5 || out.length) await remember(env, now, out);
  return out;
}
