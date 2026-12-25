// API trang quản trị: Số liệu (giá xăng, giá xe) và Trợ lý chat.
// Sửa số = một commit vào main (ghi kèm link nguồn, ngày tra), hoàn tác được lần sửa gần nhất.
// Trợ lý: chỉ đọc bộ đếm đã có trong KV (lượt hỏi hôm nay, 👍/👎 theo ngày, chi tiết 👎). Không ghi thêm bộ đếm mới
// (KV miễn phí 1.000 lần ghi/ngày, trợ lý đã dùng 2 lần ghi mỗi câu hỏi).
import { json, fail, gh, mainHead, commitFiles, readText, toB64, vnNow, commitInfo } from './admin-core.js';
import { validate as validateXe } from '../app/models/xe.model.js';
import { TABLES, TABLE_PATHS, scan, editableFields, editTable } from './data-tables.js';

export const DATA_FILES = { xang: ['data/xang.json', 'data/lich-su-xang.json'], xe: ['data/xe.json'] };
const JOB = { xang: 'cap-nhat-xang.yml', xe: 'cap-nhat-xe.yml' };
const DAY = 864e5;
const vnDay = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
export const daysBetween = (fromIso, toDay) => Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${String(fromIso).slice(0, 10)}T00:00:00Z`)) / DAY);
const fmt = (n) => Number(n).toLocaleString('vi-VN');
const dmy = (iso) => String(iso).slice(0, 10).split('-').reverse().join('/');
const text = (d) => `${JSON.stringify(d, null, 2)}\n`;
const httpsUrl = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
const host = (u) => new URL(u).hostname.replace(/^www\./, '');

// ---------- Cảnh báo số liệu cũ / việc cập nhật lỗi ----------
export const STALE = { xangWarn: 8, xangDanger: 15, xeUpdated: 14, xeSource: 45 };
export function warnings({ xang, xe, runs }, today = vnDay()) {
  const w = [];
  const age = daysBetween(xang.ron95.effective, today);
  if (age > STALE.xangWarn) {
    w.push({ level: age > STALE.xangDanger ? 'danger' : 'warning', area: 'xang', text: `Giá xăng ${age} ngày chưa đổi (từ ${dmy(xang.ron95.effective)}). Giá thường điều chỉnh thứ Năm hằng tuần: xem việc “Cập nhật giá xăng” có chạy không.` });
  }
  if (xang.dau && xang.dau.effective < xang.ron95.effective) w.push({ level: 'warning', area: 'xang', text: `Giá dầu còn ở kỳ ${dmy(xang.dau.effective)}, giá xăng đã sang kỳ ${dmy(xang.ron95.effective)}. Lượt cập nhật sau sẽ đọc lại, hoặc sửa tay.` });
  const xeAge = daysBetween(xe.updated, today);
  if (xeAge > STALE.xeUpdated) w.push({ level: 'warning', area: 'xe', text: `Giá xe ${xeAge} ngày chưa cập nhật (lần cuối ${dmy(xe.updated)}).` });
  const old = xe.models.filter((m) => m.status === 'dang-ban' && staleSource(m, today));
  if (old.length) w.push({ level: 'warning', area: 'xe', text: `${old.length} xe đang bán có nguồn tra hơn ${STALE.xeSource} ngày: ${old.slice(0, 5).map((m) => m.name).join(', ')}${old.length > 5 ? '…' : ''}` });
  for (const [k, list] of Object.entries(runs)) {
    const done = list.filter((r) => r.status === 'completed');
    if (done.length >= 2 && done[0].conclusion === 'failure' && done[1].conclusion === 'failure') {
      w.push({ level: 'danger', area: k, text: `Việc “${k === 'xang' ? 'Cập nhật giá xăng' : 'Cập nhật giá xe'}” lỗi 2 lần liền. Mở lần chạy gần nhất để xem lỗi.`, url: done[0].html_url });
    }
  }
  return w;
}
const newestSource = (m) => (m.sources || []).map((s) => s.accessed).sort().pop() || '';
const staleSource = (m, today) => daysBetween(newestSource(m) || '2000-01-01', today) > STALE.xeSource;

// ---------- Đọc ----------
async function load(env, kind, ref) {
  const files = await Promise.all(DATA_FILES[kind].map((p) => readText(env, p, ref)));
  return files.map((f) => ({ data: JSON.parse(f.text), sha: f.sha }));
}
async function overview(env) {
  const head = await mainHead(env);
  const [[xang, lich], [xe], runsXang, runsXe, histXang, histXe] = await Promise.all([
    load(env, 'xang', head), load(env, 'xe', head),
    gh(env, `/actions/workflows/${JOB.xang}/runs?per_page=5`).catch(() => ({ workflow_runs: [] })),
    gh(env, `/actions/workflows/${JOB.xe}/runs?per_page=5`).catch(() => ({ workflow_runs: [] })),
    gh(env, '/commits?sha=main&path=data/xang.json&per_page=10'),
    gh(env, '/commits?sha=main&path=data/xe.json&per_page=10'),
  ]);
  const runs = { xang: runsXang.workflow_runs, xe: runsXe.workflow_runs };
  const today = vnDay();
  const run = (r) => ({ status: r.status, conclusion: r.conclusion, at: r.run_started_at || r.created_at, url: r.html_url, event: r.event });
  return {
    today,
    tables: Object.entries(TABLES).map(([id, t]) => ({ id, title: t.title })),
    warnings: warnings({ xang: xang.data, xe: xe.data, runs }, today),
    xang: { sha: xang.sha, lichSha: lich.sha, current: xang.data.ron95, dau: xang.data.dau || null, history: lich.data.items, runs: runs.xang.map(run), commits: histXang.map(commitInfo) },
    xe: {
      sha: xe.sha, updated: xe.data.updated, runs: runs.xe.map(run), commits: histXe.map(commitInfo),
      models: xe.data.models.map((m) => ({
        slug: m.slug, brand: m.brand, name: m.name, status: m.status, price: m.price || null,
        versions: m.versions || [], sources: m.sources || [], accessed: newestSource(m), stale: m.status === 'dang-ban' && staleSource(m, today),
      })),
    },
  };
}

// ---------- Sửa tay ----------
const intIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
export const LIMITS = { xang: [10000, 60000], xe: [5e6, 3e9] };

// Giá xăng mới: kỳ khác thì kỳ đang dùng thành “kỳ trước”; ghi lại lịch sử
export function editXang(xang, lich, input, today) {
  const price = Number(input.price), region2 = input.priceRegion2 === '' || input.priceRegion2 == null ? null : Number(input.priceRegion2);
  const dau = input.dau && xang.dau ? Number(input.dau) : null, dau2 = input.dauRegion2 ? Number(input.dauRegion2) : null; // bỏ trống: giữ giá dầu cũ
  const effective = String(input.effective || ''), url = String(input.url || '').trim();
  const errors = [];
  if ([dau, dau2].some((n) => n != null && !intIn(n, ...LIMITS.xang))) errors.push('Giá dầu không hợp lệ.');
  if (!intIn(price, ...LIMITS.xang)) errors.push(`Giá vùng 1 phải là số nguyên ${fmt(LIMITS.xang[0])}–${fmt(LIMITS.xang[1])} đ/lít.`);
  if (region2 != null && !intIn(region2, ...LIMITS.xang)) errors.push('Giá vùng 2 không hợp lệ.');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(effective) || effective.slice(0, 10) > today) errors.push('Thời điểm áp dụng không hợp lệ (không được ở tương lai).');
  if (!httpsUrl(url)) errors.push('Cần link nguồn https (thông cáo giá xăng).');
  if (errors.length) return { errors };
  const next = (cur, p, p2) => {
    const r = {
      ...cur, price: p, example: false, effective,
      source: { name: host(url) === host(cur.source?.url || 'https://x') ? cur.source.name : host(url), url, accessed: today },
      previous: cur.effective === effective ? cur.previous : { price: cur.price, priceRegion2: cur.priceRegion2, effective: cur.effective, url: cur.source?.url },
    };
    if (p2 == null) delete r.priceRegion2; else r.priceRegion2 = p2;
    return r;
  };
  const ron95 = next(xang.ron95, price, region2);
  const item = { ...lich.items.find((x) => x.effective === effective), ...(dau ? { dau, ...(dau2 != null ? { dauRegion2: dau2 } : {}) } : {}), effective, price, ...(ron95.priceRegion2 ? { priceRegion2: ron95.priceRegion2 } : {}), url };
  const items = [item, ...lich.items.filter((x) => x.effective !== effective)].sort((a, b) => b.effective.localeCompare(a.effective));
  return { xang: { ...xang, ron95, ...(dau ? { dau: next(xang.dau, dau, dau2 ?? null) } : {}) }, lich: { ...lich, items }, message: `Sửa giá xăng: ${fmt(price)} đ từ ${dmy(effective)}` };
}

// Giá xe: sửa giá từng phiên bản (hoặc giá thấp/cao nếu xe không chia bản); ghi nguồn + ngày tra
export function editXe(data, input, today) {
  const m = data.models.find((x) => x.slug === input.slug);
  if (!m) return { errors: ['Không có xe này.'] };
  const url = String(input.url || '').trim();
  const errors = [];
  if (!httpsUrl(url)) errors.push('Cần link nguồn https (trang giá của hãng hoặc đại lý).');
  let versions = m.versions || [];
  let price;
  if (versions.length) {
    const vals = (input.versions || []).map(Number);
    if (vals.length !== versions.length || vals.some((v) => !intIn(v, ...LIMITS.xe))) errors.push(`Giá mỗi phiên bản phải là số nguyên ${fmt(LIMITS.xe[0])}–${fmt(LIMITS.xe[1])} đ.`);
    versions = versions.map((v, i) => ({ ...v, price: vals[i] }));
    price = { min: Math.min(...vals), max: Math.max(...vals) };
  } else {
    price = { min: Number(input.min), max: Number(input.max) };
    if (!intIn(price.min, ...LIMITS.xe) || !intIn(price.max, ...LIMITS.xe) || price.max < price.min) errors.push('Giá thấp nhất / cao nhất không hợp lệ.');
  }
  if (errors.length) return { errors };
  const sources = (m.sources || []).some((s) => s.url === url)
    ? m.sources.map((s) => (s.url === url ? { ...s, accessed: today } : s))
    : [...(m.sources || []), { name: String(input.sourceName || '').trim().slice(0, 80) || host(url), url, accessed: today }];
  const next = { ...m, price: { ...m.price, ...price }, ...(m.versions ? { versions } : {}), sources };
  const out = { ...data, updated: today, models: data.models.map((x) => (x.slug === m.slug ? next : x)) };
  const verr = validateXe(out);
  if (verr.length) return { errors: verr };
  return { xe: out, message: `Sửa giá xe: ${m.brand} ${m.name} (${fmt(price.min)}${price.max !== price.min ? `–${fmt(price.max)}` : ''} đ)` };
}

async function save(env, body) {
  const kind = String(body?.kind || '');
  if (!DATA_FILES[kind]) return fail(400, 'Loại số liệu không hợp lệ.');
  const head = await mainHead(env);
  const files = await load(env, kind, head);
  if (body.sha && body.sha !== files[0].sha) return fail(409, 'Số liệu vừa được cập nhật (việc tự động hoặc người khác). Tải lại trang rồi sửa lại.');
  const today = vnDay();
  const r = kind === 'xang' ? editXang(files[0].data, files[1].data, body, today) : editXe(files[0].data, body, today);
  if (r.errors) return fail(422, r.errors[0], { errors: r.errors });
  const out = kind === 'xang' ? [text(r.xang), text(r.lich)] : [text(r.xe)];
  const sha = await commitFiles(env, head, `${r.message}\n\nSửa tay từ trang quản trị. Nguồn: ${String(body.url).trim()}`,
    DATA_FILES[kind].map((p, i) => ({ path: p, content: toB64(out[i]) })));
  return json({ ok: true, commit: sha.slice(0, 7) });
}

// Hoàn tác một lần sửa tay: chỉ khi sau đó chưa có thay đổi nào khác ở các tệp đó
async function undo(env, body) {
  const sha = String(body?.commit || '');
  if (!/^[0-9a-f]{40}$/.test(sha)) return fail(400, 'Phiên bản không hợp lệ.');
  const c = await gh(env, `/commits/${sha}`);
  const info = commitInfo(c);
  if (!/^Sửa (giá (xăng|xe)|số liệu):/.test(info.message)) return fail(400, 'Chỉ hoàn tác được lần sửa tay từ trang quản trị.');
  const paths = info.message.startsWith('Sửa số liệu')
    ? (c.files || []).map((f) => f.filename).filter((f) => TABLE_PATHS.includes(f))
    : DATA_FILES[info.message.startsWith('Sửa giá xăng') ? 'xang' : 'xe'];
  if (!paths.length) return fail(400, 'Không thấy tệp số liệu trong lần sửa này.');
  const head = await mainHead(env);
  const [now, then, before] = await Promise.all([head, sha, c.parents[0].sha].map((ref) => Promise.all(paths.map((p) => gh(env, `/contents/${p}?ref=${ref}`)))));
  if (now.some((f, i) => f.sha !== then[i].sha)) return fail(409, 'Sau lần sửa này đã có cập nhật khác (việc tự động hoặc sửa tay), không hoàn tác được. Sửa lại số bằng tay.');
  const done = await commitFiles(env, head, `Hoàn tác: ${info.message}\n\nHoàn tác từ trang quản trị (commit ${sha.slice(0, 7)}).`, paths.map((p, i) => ({ path: p, sha: before[i].sha })));
  return json({ ok: true, commit: done.slice(0, 7) });
}

// ---------- Bảng phí, mức phạt, giá điện… (sửa từng số, giữ nguyên cách viết tệp) ----------
async function table(env, id) {
  const t = TABLES[id];
  if (!t) return fail(404, 'Không có bảng này.');
  const head = await mainHead(env);
  const [f, hist] = await Promise.all([readText(env, t.path, head), gh(env, `/commits?sha=main&path=${t.path}&per_page=8`)]);
  const { data } = scan(f.text);
  return json({
    id, title: t.title, page: t.page, path: t.path, sha: f.sha, updated: data.updated || '', note: data.note || '',
    records: editableFields(data), commits: hist.map(commitInfo),
  });
}
async function saveTable(env, body) {
  const id = String(body?.id || '');
  const t = TABLES[id];
  if (!t) return fail(404, 'Không có bảng này.');
  const head = await mainHead(env);
  const f = await readText(env, t.path, head);
  if (body.sha && body.sha !== f.sha) return fail(409, 'Bảng vừa được sửa ở nơi khác. Tải lại rồi sửa lại.');
  const url = String(body.url || '').trim();
  const r = editTable(f.text, Array.isArray(body.changes) ? body.changes.slice(0, 200) : [], { url, sourceName: body.sourceName, today: vnDay(), title: t.title });
  if (r.errors) return fail(422, r.errors[0], { errors: r.errors });
  const sha = await commitFiles(env, head, `${r.message}\n\nSửa tay từ trang quản trị. Nguồn: ${url}`, [{ path: t.path, content: toB64(r.text) }]);
  return json({ ok: true, commit: sha.slice(0, 7), changed: r.changed, notes: r.notes });
}

// ---------- Trợ lý chat ----------
const FB_DAYS = 14;
async function troLy(env, now = Date.now()) {
  const kv = env.CHAT_KV;
  const providers = [
    env.GEMINI_API_KEY && { name: 'Gemini', model: env.GEMINI_MODEL || 'gemini-flash-lite-latest', fallback: 'gemini-flash-latest' },
    env.GROQ_API_KEY && { name: 'Groq', model: env.GROQ_MODEL || 'openai/gpt-oss-20b', fallback: 'openai/gpt-oss-120b' },
  ].filter(Boolean);
  const limits = { perUser: Number(env.LIMIT_PER_USER || 20), total: Number(env.LIMIT_TOTAL || 400) };
  if (!kv) return { kv: false, providers, limits };
  const today = vnDay(now);
  const days = Array.from({ length: FB_DAYS }, (_, i) => vnDay(now - i * DAY));
  const [used, votes, list] = await Promise.all([
    kv.get(`rl:${today}:tong`),
    Promise.all(days.map((d) => Promise.all([kv.get(`fb:${d}:up`), kv.get(`fb:${d}:down`)]))),
    kv.list({ prefix: 'fb:chi-tiet:', limit: 100 }),
  ]);
  const details = await Promise.all(list.keys.map(async (k) => ({ id: k.name.slice('fb:chi-tiet:'.length), expires: k.expiration ? new Date(k.expiration * 1000).toISOString() : null, ...((await kv.get(k.name, 'json')) || {}) })));
  details.sort((a, b) => String(b.expires).localeCompare(String(a.expires)));
  return {
    kv: true, providers, limits, today, used: Number(used) || 0,
    feedback: days.map((d, i) => ({ day: d, up: Number(votes[i][0]) || 0, down: Number(votes[i][1]) || 0 })),
    details: details.map((x) => ({ id: x.id, q: String(x.q || ''), a: String(x.a || ''), at: x.expires ? new Date(Date.parse(x.expires) - 90 * DAY).toISOString() : null })),
  };
}
async function troLyXong(env, body) {
  const id = String(body?.id || '');
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail(400, 'Mã không hợp lệ.');
  if (!env.CHAT_KV) return fail(503, 'Chưa gắn KV.');
  await env.CHAT_KV.delete(`fb:chi-tiet:${id}`);
  return json({ ok: true });
}

// Trả Response nếu là đường dẫn của file này, không thì null
export async function dataRoute(route, request, env) {
  const m = request.method;
  if (route === 'data' && m === 'GET') return json(await overview(env));
  if (route === 'data' && m === 'POST') return save(env, await request.json());
  if (route === 'data/bang' && m === 'GET') return table(env, new URL(request.url).searchParams.get('id') || '');
  if (route === 'data/bang' && m === 'POST') return saveTable(env, await request.json());
  if (route === 'data/undo' && m === 'POST') return undo(env, await request.json());
  if (route === 'tro-ly' && m === 'GET') return json(await troLy(env));
  if (route === 'tro-ly/xong' && m === 'POST') return troLyXong(env, await request.json());
  return null;
}
export { vnNow };
