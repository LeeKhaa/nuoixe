// API trang quản trị: Việc tự động (#/viec) — xem các lần chạy GitHub Actions như tab Actions:
// danh sách lần chạy, từng job/bước, nhật ký bước lỗi, chạy lại phần lỗi, huỷ lần đang chạy.
import { json, fail, gh } from './admin-core.js';
import { REPO } from './nhac-gio.js';

const PER = 25;
const LOG_LINES = 300;
const dur = (a, b) => (a && b ? Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 1000)) : null);
export const runInfo = (r) => ({
  id: r.id, name: r.name, title: r.display_title, event: r.event, branch: r.head_branch, status: r.status, conclusion: r.conclusion,
  at: r.run_started_at || r.created_at, updated: r.updated_at, secs: r.status === 'completed' ? dur(r.run_started_at || r.created_at, r.updated_at) : null,
  attempt: r.run_attempt, url: r.html_url, sha: (r.head_sha || '').slice(0, 7), workflow: (r.path || '').split('/').pop(),
});
const jobInfo = (j) => ({
  id: j.id, name: j.name, status: j.status, conclusion: j.conclusion, at: j.started_at, secs: dur(j.started_at, j.completed_at), url: j.html_url,
  steps: (j.steps || []).map((s) => ({ n: s.number, name: s.name, status: s.status, conclusion: s.conclusion, secs: dur(s.started_at, s.completed_at) })),
});

// Nhật ký: bỏ dấu thời gian đầu dòng, giữ phần cuối (dòng lỗi thường ở cuối) — thuần, có test
export function tailLog(text, max = LOG_LINES) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map((l) => l.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z ?/, '').replace(/\x1b\[[0-9;]*m/g, ''));
  while (lines.length && !lines.at(-1).trim()) lines.pop();
  return { lines: lines.slice(-max), cut: Math.max(0, lines.length - max) };
}

export async function actionsRoute(route, request, env) {
  if (!route.startsWith('viec/')) return null;
  if (!env.GH_TOKEN) return fail(503, 'Web chưa có GH_TOKEN nên chưa xem được việc tự động.');
  const url = new URL(request.url);
  const q = (k) => url.searchParams.get(k) || '';
  const what = route.slice(5);
  if (what === 'ds' && request.method === 'GET') {
    const page = Math.max(1, Number(q('page')) || 1);
    const wf = /^[a-z0-9-]+\.yml$/.test(q('wf')) ? q('wf') : '';
    const st = ['failure', 'success', 'in_progress', 'queued'].includes(q('st')) ? `&status=${q('st')}` : '';
    const [runs, wfs] = await Promise.all([
      gh(env, `${wf ? `/actions/workflows/${wf}` : '/actions'}/runs?per_page=${PER}&page=${page}${st}`),
      page === 1 ? gh(env, '/actions/workflows?per_page=100') : null,
    ]);
    return json({
      runs: (runs.workflow_runs || []).map(runInfo), total: runs.total_count || 0, page, per: PER,
      workflows: wfs ? wfs.workflows.filter((w) => w.state === 'active' && w.path.startsWith('.github/workflows/')).map((w) => ({ file: w.path.split('/').pop(), name: w.name })) : null,
    });
  }
  const id = Number(q('id') || 0);
  if (what === 'chi-tiet' && request.method === 'GET') {
    if (!id) return fail(400, 'Thiếu mã lần chạy.');
    const [r, jobs] = await Promise.all([gh(env, `/actions/runs/${id}`), gh(env, `/actions/runs/${id}/jobs?per_page=50`)]);
    return json({ run: runInfo(r), jobs: (jobs.jobs || []).map(jobInfo) });
  }
  if (what === 'log' && request.method === 'GET') {
    const job = Number(q('job') || 0);
    if (!job) return fail(400, 'Thiếu mã job.');
    // API trả chuyển hướng tới tệp nhật ký (link ký sẵn): fetch tự theo
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/jobs/${job}/logs`, { headers: { authorization: `Bearer ${env.GH_TOKEN}`, 'user-agent': 'nuoixe-admin', accept: 'application/vnd.github+json' } });
    if (r.status === 404 || r.status === 410) return fail(404, 'Nhật ký chưa có (job chưa chạy xong) hoặc đã hết hạn lưu.');
    if (!r.ok) return fail(502, `GitHub báo lỗi ${r.status} khi tải nhật ký.`);
    return json(tailLog(await r.text()));
  }
  if (request.method === 'POST' && id) {
    if (what === 'chay-lai') { await gh(env, `/actions/runs/${id}/rerun-failed-jobs`, { method: 'POST' }); return json({ ok: true }); }
    if (what === 'chay-lai-het') { await gh(env, `/actions/runs/${id}/rerun`, { method: 'POST' }); return json({ ok: true }); }
    if (what === 'huy') { await gh(env, `/actions/runs/${id}/cancel`, { method: 'POST' }); return json({ ok: true }); }
  }
  return fail(404, 'Không có.');
}
