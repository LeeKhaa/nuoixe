// Canh web sập (chạy trong GitHub Actions mỗi 30 phút, .github/workflows/canh-web.yml).
// Mở vài trang chính + một API của worker; lỗi 2 lần liền (cách nhau 1 phút) thì mở issue "Web đang lỗi"
// (GitHub gửi email cho chủ repo). Web chạy lại thì tự ghi chú và đóng issue đó.
import { fileURLToPath } from 'node:url';

export const SITE = process.env.SITE || 'https://camnangxeviet.com';
export const CHECKS = [
  { path: '/', expect: '<title>' },
  { path: '/chi-phi-nuoi-xe', expect: 'chi-phi' },
  { path: '/thi-bang-lai-xe-may/thi-thu', expect: 'gx-start' },
  { path: '/api/nhac-gio', expect: 'coToken' }, // worker (/api/*) còn chạy
];
export const LABEL = 'web-loi';
export const TITLE = 'Web đang lỗi (canh web tự động)';

export async function probe(site = SITE, fetchFn = fetch) {
  const out = [];
  for (const c of CHECKS) {
    const t = Date.now();
    try {
      const r = await fetchFn(`${site}${c.path}`, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'canh-web (GitHub Actions)' } });
      const text = await r.text();
      const ok = r.ok && text.includes(c.expect);
      out.push({ path: c.path, ok, status: r.status, ms: Date.now() - t, why: ok ? '' : r.ok ? `thiếu "${c.expect}" trong trang` : `mã ${r.status}` });
    } catch (e) { out.push({ path: c.path, ok: false, status: 0, ms: Date.now() - t, why: e.name === 'TimeoutError' ? 'quá 20 giây không trả lời' : e.message }); }
  }
  return out;
}

export const report = (rows) => rows.map((r) => `- ${r.ok ? '✅' : '❌'} \`${r.path}\` ${r.ok ? `${r.ms} ms` : r.why}`).join('\n');

async function gh(path, init = {}) {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, { ...init, headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

export async function main() {
  let rows = await probe();
  if (rows.some((r) => !r.ok)) { await new Promise((ok) => setTimeout(ok, 60000)); rows = await probe(); } // lỗi thoáng qua thì bỏ qua
  const down = rows.some((r) => !r.ok);
  console.log(report(rows));
  if (!process.env.GITHUB_TOKEN) { process.exitCode = down ? 1 : 0; return; }
  const open = (await gh(`/issues?state=open&labels=${LABEL}&per_page=5`))[0];
  const now = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
  if (down && !open) {
    await gh('/issues', { method: 'POST', body: JSON.stringify({ title: TITLE, labels: [LABEL], body: `Lúc ${now} (giờ Việt Nam) ${SITE} không trả lời đúng ở lần kiểm thứ hai:\n\n${report(rows)}\n\nXem bản dựng mới nhất trong Cloudflare → Workers → nuoixe → Deployments, hoặc trang quản trị → Tổng quan. Issue này tự đóng khi web chạy lại.` }) });
    console.log('Đã mở issue báo lỗi.');
  } else if (!down && open) {
    await gh(`/issues/${open.number}/comments`, { method: 'POST', body: JSON.stringify({ body: `Web chạy lại lúc ${now} (giờ Việt Nam):\n\n${report(rows)}` }) });
    await gh(`/issues/${open.number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed', state_reason: 'completed' }) });
    console.log('Web chạy lại: đã đóng issue.');
  }
  if (down) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
