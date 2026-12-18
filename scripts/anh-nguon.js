// Các nguồn ảnh cho bài blog (dùng trong scripts/anh-bai.js, chạy ở GitHub Actions):
//   Pexels, Pixabay  ảnh chụp mới, giấy phép cho dùng thương mại, cần API key miễn phí (secret PEXELS_API_KEY, PIXABAY_API_KEY)
//   Wikimedia Commons  ảnh giấy phép tự do (CC0/CC BY/CC BY-SA/PD), không cần key
//   url:  ảnh báo chí / press kit của hãng (chỉ khi điều khoản cho phép), bắt buộc ghi_cong:
//   ai:   ảnh minh họa tạo bằng AI (Cloudflare Workers AI hoặc Gemini), chỉ dùng khi không có ảnh thật hợp
// Mỗi hàm trả { buf?, url, width, height, credit, artist, license, source, moTa, key } để anh-bai.js cắt và ghi anh.json.
const UA = 'nuoixe-anh-bai/1.1 (GitHub Actions; static blog image fetcher)';
const env = (k) => process.env[k] || '';

// Giấy phép Commons cho dùng lại kể cả thương mại (có ghi công)
export const FREE = /^(cc0|cc[ -]by(-sa)?[ -][\d.]+|cc[ -]by(-sa)?$|public domain|pd\b|pd-|attribution$|attribution-sharealike)/i;
const strip = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
// Ảnh ngang (3:2 cắt được), đủ rộng
export const landscape = (w, h, minW = 1200) => (w || 0) >= minW && w / (h || 1) >= 1.2 && w / (h || 1) <= 2.2;

async function getJson(url, headers = {}, fetchFn = fetch) {
  const r = await fetchFn(url, { headers: { 'user-agent': UA, ...headers } });
  if (!r.ok) throw new Error(`${new URL(url).host} trả ${r.status}`);
  return r.json();
}

// ---------- Wikimedia Commons ----------
export function commonsCredit(info) {
  const em = info.extmetadata || {};
  const artist = strip(em.Artist?.value).slice(0, 80) || 'Không rõ tác giả';
  const license = strip(em.LicenseShortName?.value) || '';
  return { artist, license, text: `Ảnh: ${artist} · ${license} · Wikimedia Commons` };
}
const IIPROP = { prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1600' };
async function commonsApi(params, fetchFn) {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', formatversion: '2', ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
  return getJson(u, {}, fetchFn);
}
export const commonsUsable = (info, minW = 1200) => FREE.test(commonsCredit(info).license) && /image\/(jpeg|png)/.test(info.mime || '') && landscape(info.width, info.height, minW);
function fromCommons(title, info) {
  const c = commonsCredit(info);
  return { nguon: 'commons', key: `commons:${title}`, commons: title, url: info.thumburl || info.url, width: info.width, height: info.height,
    credit: c.text, artist: c.artist, license: c.license, source: info.descriptionurl, moTa: strip(info.extmetadata?.ImageDescription?.value).slice(0, 300) };
}
export async function commonsFile(file, fetchFn = fetch) {
  const info = (await commonsApi({ titles: file, ...IIPROP }, fetchFn)).query?.pages?.[0]?.imageinfo?.[0];
  if (!info) throw new Error(`${file}: không có trên Wikimedia Commons (kiểm tra lại tên tệp)`);
  const c = commonsCredit(info);
  if (!FREE.test(c.license)) throw new Error(`${file}: giấy phép "${c.license}" không cho dùng lại tự do. Chọn ảnh CC0, CC BY hoặc CC BY-SA.`);
  if ((info.width || 0) < 800) throw new Error(`${file}: ảnh gốc chỉ rộng ${info.width}px, cần ít nhất 800px`);
  return fromCommons(file, info);
}
export async function commonsSearch(q, fetchFn = fetch) {
  const j = await commonsApi({ generator: 'search', gsrsearch: `${q} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '40', ...IIPROP }, fetchFn);
  const pages = (j.query?.pages || []).sort((a, b) => a.index - b.index).filter((p) => p.imageinfo?.[0]);
  const ok = pages.filter((p) => commonsUsable(p.imageinfo[0], 1200));
  const more = pages.filter((p) => !ok.includes(p) && commonsUsable(p.imageinfo[0], 800));
  return [...ok, ...more].map((p) => fromCommons(p.title, p.imageinfo[0]));
}

// ---------- Pexels (https://www.pexels.com/api/) ----------
// Giấy phép Pexels: dùng miễn phí kể cả thương mại; API yêu cầu ghi công nhiếp ảnh gia + Pexels khi có thể
const pexelsSrc = (p) => `${p.src?.original}?auto=compress&cs=tinysrgb&w=1600`;
export function fromPexels(p) {
  const artist = String(p.photographer || 'Không rõ').slice(0, 80);
  return { nguon: 'pexels', key: `pexels:${p.id}`, pexels: String(p.id), url: pexelsSrc(p), width: p.width, height: p.height,
    credit: `Ảnh: ${artist} · Pexels`, artist, license: 'Giấy phép Pexels', source: p.url, moTa: String(p.alt || '').slice(0, 300) };
}
const pexelsHeaders = () => {
  if (!env('PEXELS_API_KEY')) throw new Error('chưa có secret PEXELS_API_KEY');
  return { authorization: env('PEXELS_API_KEY') };
};
export async function pexelsPhoto(id, fetchFn = fetch) {
  try {
    return fromPexels(await getJson(`https://api.pexels.com/v1/photos/${encodeURIComponent(id)}`, pexelsHeaders(), fetchFn));
  } catch (e) {
    // API hết lượt trong giờ (429): ảnh đã ghim thì tải thẳng từ CDN của Pexels, ghi công chung "Pexels"
    if (!/ 429$/.test(e.message) || !/^\d+$/.test(String(id))) throw e;
    return { nguon: 'pexels', key: `pexels:${id}`, pexels: String(id), url: `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1600`,
      credit: 'Ảnh: Pexels', artist: 'Pexels', license: 'Giấy phép Pexels', source: `https://www.pexels.com/photo/${id}/`, moTa: '' };
  }
}
export async function pexelsSearch(q, fetchFn = fetch) {
  const u = new URL('https://api.pexels.com/v1/search');
  Object.entries({ query: q, orientation: 'landscape', per_page: '20' }).forEach(([k, v]) => u.searchParams.set(k, v));
  const j = await getJson(u, pexelsHeaders(), fetchFn);
  return (j.photos || []).filter((p) => landscape(p.width, p.height)).map(fromPexels);
}

// ---------- Pixabay (https://pixabay.com/api/docs/) ----------
// Giấy phép Pixabay: dùng miễn phí kể cả thương mại; API yêu cầu tải ảnh về máy chủ mình (không hotlink lâu dài)
export function fromPixabay(h) {
  const artist = String(h.user || 'Không rõ').slice(0, 80);
  return { nguon: 'pixabay', key: `pixabay:${h.id}`, pixabay: String(h.id), url: h.largeImageURL, width: h.imageWidth, height: h.imageHeight,
    credit: `Ảnh: ${artist} · Pixabay`, artist, license: 'Giấy phép Pixabay', source: h.pageURL, moTa: String(h.tags || '').slice(0, 300) };
}
async function pixabayApi(params, fetchFn) {
  if (!env('PIXABAY_API_KEY')) throw new Error('chưa có secret PIXABAY_API_KEY');
  const u = new URL('https://pixabay.com/api/');
  Object.entries({ key: env('PIXABAY_API_KEY'), image_type: 'photo', safesearch: 'true', ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
  return getJson(u, {}, fetchFn);
}
export async function pixabayPhoto(id, fetchFn = fetch) {
  const h = (await pixabayApi({ id }, fetchFn)).hits?.[0];
  if (!h) throw new Error(`pixabay ${id}: không tìm thấy ảnh`);
  return fromPixabay(h);
}
export async function pixabaySearch(q, fetchFn = fetch) {
  const j = await pixabayApi({ q, orientation: 'horizontal', per_page: '20', min_width: '1200' }, fetchFn);
  return (j.hits || []).filter((h) => landscape(h.imageWidth, h.imageHeight)).map(fromPixabay);
}

// ---------- Ảnh báo chí / press kit (url:) ----------
// Chỉ dùng khi trang nguồn cho phép đăng lại (press kit, tin báo chí của hãng). Bắt buộc ghi_cong; trang: là link trang gốc.
export function fromUrl(a) {
  if (!/^https:\/\//.test(a.url || '')) throw new Error('url: phải là link https tới tệp ảnh');
  if (!String(a.ghi_cong || '').trim()) throw new Error(`url: ${a.url} cần ghi_cong: (vd "Honda Việt Nam") để ghi nguồn cuối bài`);
  const who = String(a.ghi_cong).trim().slice(0, 80);
  return { nguon: 'url', key: `url:${a.url}`, url: a.url, credit: `Ảnh: ${who}`, artist: who, license: 'Ảnh báo chí của hãng', source: a.trang || a.url, moTa: '' };
}

// ---------- Ảnh AI (ai:) ----------
// Lời nhắc tiếng Anh tả cảnh; tự thêm yêu cầu ảnh chụp thật, không chữ/logo (AI hay viết chữ sai, vẽ logo hãng là sai lệch)
export const AI_STYLE = 'Realistic documentary photo, natural light, Vietnam setting when relevant. No text, no letters, no logos, no watermark, no readable license plates, no recognizable faces.';
export const aiCredit = { credit: 'Ảnh minh họa tạo bằng AI', artist: 'AI', license: 'Ảnh tạo bằng AI' };
const fromB64 = (b64) => ({ buf: Buffer.from(b64, 'base64') });
async function cloudflareAi(prompt, seed, fetchFn) {
  const acc = env('CLOUDFLARE_ACCOUNT_ID'), tok = env('CLOUDFLARE_AI_TOKEN');
  if (!acc || !tok) throw new Error('chưa có secret CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_AI_TOKEN');
  const model = env('CLOUDFLARE_AI_MODEL') || '@cf/black-forest-labs/flux-1-schnell';
  const r = await fetchFn(`https://api.cloudflare.com/client/v4/accounts/${acc}/ai/run/${model}`, {
    method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' },
    // flux-1-schnell không nhận seed: đổi seed: trong bài chỉ để tạo lại ảnh khác
    body: JSON.stringify({ prompt, steps: 8, ...(/flux-1-schnell/.test(model) ? {} : { seed }) }),
  });
  const j = await r.json().catch(() => ({}));
  const img = j.result?.image || j.image;
  if (!r.ok || !img) throw new Error(`Cloudflare AI trả ${r.status}: ${JSON.stringify(j.errors || j).slice(0, 200)}`);
  return { ...fromB64(img), model };
}
async function geminiAi(prompt, fetchFn) {
  const key = env('GEMINI_API_KEY');
  if (!key) throw new Error('chưa có secret GEMINI_API_KEY');
  const model = env('GEMINI_IMAGE_MODEL') || 'gemini-2.5-flash-image';
  const r = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: `${prompt} Landscape 3:2 photo.` }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '3:2' } } }),
  });
  const j = await r.json().catch(() => ({}));
  const part = (j.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData?.data);
  if (!r.ok || !part) throw new Error(`Gemini ảnh trả ${r.status}: ${JSON.stringify(j.error || j).slice(0, 200)}`);
  return { ...fromB64(part.inlineData.data), model };
}
// Ưu tiên Cloudflare (gói miễn phí hằng ngày), rồi Gemini (thường cần bật trả phí cho model ảnh)
export async function aiImage(a, fetchFn = fetch) {
  const prompt = `${String(a.ai).trim()} ${AI_STYLE}`;
  const seed = Number(a.seed) || 1;
  const errs = [];
  for (const run of [() => cloudflareAi(prompt, seed, fetchFn), () => geminiAi(prompt, fetchFn)]) {
    try {
      const { buf, model } = await run();
      return { nguon: 'ai', key: `ai:${a.ai}:${seed}`, buf, ...aiCredit, source: '', moTa: `AI (${model}): ${a.ai}`.slice(0, 300) };
    } catch (e) { errs.push(e.message); }
  }
  throw new Error(`không tạo được ảnh AI: ${errs.join(' | ')}`);
}

// ---------- Tìm nhiều nguồn ----------
// Thứ tự: ảnh chụp mới (Pexels, Pixabay) trước, Commons sau. nguon: ép một nguồn. Nguồn thiếu key thì bỏ qua.
export const SEARCH = { pexels: pexelsSearch, pixabay: pixabaySearch, commons: commonsSearch };
export async function searchAll(q, { nguon, fetchFn = fetch, log = () => {} } = {}) {
  const order = nguon ? [nguon] : ['pexels', 'pixabay', 'commons'];
  const out = [];
  for (const n of order) {
    if (!SEARCH[n]) throw new Error(`nguon: "${n}" không có (pexels, pixabay, commons)`);
    try { out.push(...(await SEARCH[n](q, fetchFn)).slice(0, 8)); } catch (e) { log(`  (bỏ qua ${n}: ${e.message})`); }
  }
  return out;
}

// Một mục anh: → ảnh. Trả thêm ungVien (ứng viên khác) khi là tim:
export async function resolve(a, { fetchFn = fetch, log = () => {} } = {}) {
  if (a.commons) return { img: await commonsFile(a.commons, fetchFn) };
  if (a.pexels) return { img: await pexelsPhoto(a.pexels, fetchFn) };
  if (a.pixabay) return { img: await pixabayPhoto(a.pixabay, fetchFn) };
  if (a.url) return { img: fromUrl(a) };
  if (a.ai) return { img: await aiImage(a, fetchFn) };
  if (a.tim) {
    const all = await searchAll(a.tim, { nguon: a.nguon, fetchFn, log });
    const pick = Number(a.chon) || 1;
    if (all.length < pick) throw new Error(`tìm "${a.tim}" không ra ảnh đạt (ngang, đủ rộng, giấy phép dùng được). Đổi từ tìm tiếng Anh ngắn hơn, hoặc dùng ai:.`);
    return { img: all[pick - 1], all };
  }
  throw new Error('cần một trong: tim:, pexels:, pixabay:, commons:, url:, ai: hoặc tai_len:');
}

export async function download(url, fetchFn = fetch) {
  for (let i = 0; i < 3; i++) {
    const r = await fetchFn(url, { headers: { 'user-agent': UA } });
    if (r.ok) return { buf: Buffer.from(await r.arrayBuffer()), mime: r.headers.get('content-type') || 'image/jpeg' };
    await new Promise((s) => setTimeout(s, 2000 * (i + 1)));
  }
  throw new Error(`không tải được ${url}`);
}
