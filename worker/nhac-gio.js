// Nhắc giờ dự phòng cho GitHub Actions: lịch "schedule" của GitHub hay trễ, có hôm bỏ hẳn.
// Cloudflare chạy hàm này mỗi giờ (phút 50, Cron Trigger đặt trong trang Cloudflare, xem wrangler.jsonc). Việc nào đã quá giờ hẹn ~1 tiếng
// mà GitHub chưa chạy lần nào (kể cả đang chạy) thì bấm chạy (workflow_dispatch). Đã chạy rồi thì thôi → không chạy 2 lần.
// Cần secret GH_TOKEN (Cloudflare → Worker nuoixe → Settings → Variables and Secrets):
// token GitHub loại fine-grained, chỉ repo nuoixe, quyền Actions: Read and write. Không có token thì bỏ qua.

export const REPO = 'LeeKhaa/nuoixe';
// Giờ UTC, giống cron trong .github/workflows/*.yml. days: thứ trong tuần (0 = Chủ nhật), bỏ trống = mỗi ngày.
// only: việc chỉ Cloudflare hẹn giờ (workflow không có schedule), vì chạy 2 lần sẽ hỏng (vd 2 bài nháp).
export const JOBS = [
  { file: 'cap-nhat-xang.yml', at: '00:23' },
  { file: 'cap-nhat-xang.yml', at: '09:23' },
  { file: 'viet-nhap.yml', at: '01:17', days: [1], only: true },
  { file: 'cap-nhat-xe.yml', at: '01:41', days: [1] },
  { file: 'cap-nhat-moc.yml', at: '02:13' },
];

// Việc đến hạn kiểm tra ở lần chạy này: giờ hẹn thuộc giờ liền trước (vd lần 01:50 xét việc hẹn 00:00–00:59).
export function dueJobs(now, jobs = JOBS) {
  const prev = new Date(now.getTime() - 3600e3);
  return jobs.filter((j) => Number(j.at.slice(0, 2)) === prev.getUTCHours() && (!j.days || j.days.includes(prev.getUTCDay())))
    .map((j) => ({ ...j, since: `${prev.toISOString().slice(0, 10)}T${j.at}:00Z` }));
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
  if (!env.GH_TOKEN) { console.log('nhac-gio: chưa có GH_TOKEN, bỏ qua'); await remember(env, now, []); return []; }
  const out = [];
  for (const j of dueJobs(now)) {
    // Có lần chạy nào tạo sau giờ hẹn trừ 10 phút (GitHub đôi khi chạy sớm vài phút)?
    const since = new Date(Date.parse(j.since) - 600e3).toISOString().replace(/\.\d+Z$/, 'Z');
    const r = await gh(env, `/actions/workflows/${j.file}/runs?per_page=1&created=${encodeURIComponent(`>=${since}`)}`);
    if (!r.ok) { out.push({ file: j.file, at: j.at, result: `lỗi đọc ${r.status}` }); continue; }
    if ((await r.json()).total_count > 0) { out.push({ file: j.file, at: j.at, result: 'đã chạy' }); continue; }
    const d = await gh(env, `/actions/workflows/${j.file}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main' }) });
    out.push({ file: j.file, at: j.at, result: d.status === 204 ? 'đã bấm chạy' : `lỗi bấm chạy ${d.status}` });
  }
  for (const o of out) console.log(`nhac-gio: ${o.file} (${o.at} UTC): ${o.result}`);
  await remember(env, now, out);
  return out;
}
