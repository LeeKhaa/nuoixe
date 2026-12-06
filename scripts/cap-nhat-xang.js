// Cập nhật giá xăng RON 95-III (vùng 1) từ nguồn chính thức vào data/xang.json.
//   node scripts/cap-nhat-xang.js          lấy giá, kiểm tra, ghi file nếu giá đổi
//   node scripts/cap-nhat-xang.js --do     chỉ dò: in đoạn chữ quanh "RON 95" của từng nguồn (để viết bộ đọc)
// Không dùng AI. Số không qua kiểm tra thì không ghi (giữ giá cũ) và thoát mã 2 để Action báo lỗi.
import fs from 'node:fs';

export const SOURCES = [
  { name: 'Petrolimex', url: 'https://www.petrolimex.com.vn/' },
  { name: 'Petrolimex (trang giá)', url: 'https://www.petrolimex.com.vn/ndi/thong-cao-bao-chi.html' },
  { name: 'PVOIL', url: 'https://www.pvoil.com.vn/' },
  { name: 'PVOIL (giá bán lẻ)', url: 'https://www.pvoil.com.vn/tin-gia-xang-dau' },
];

const UA = 'Mozilla/5.0 (compatible; NuoiXeBot/1.0; +https://nuoixe.dieuphoixe.workers.dev/gioi-thieu)';
export const text = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');

// Thử lại 4 lần (chờ 5, 15, 30 giây): trang Petrolimex đôi khi không phản hồi
export async function get(url, { tries = 4, fetchFn = fetch, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetchFn(url, { headers: { 'user-agent': UA, 'accept-language': 'vi' }, signal: AbortSignal.timeout(30000) });
      if (r.status >= 500) throw new Error(`HTTP ${r.status}`);
      return { status: r.status, body: await r.text() };
    } catch (e) { last = e; if (i < tries - 1) await wait([5000, 15000, 30000][i]); }
  }
  throw new Error(`Không tải được ${url}: ${last?.cause?.code || last?.message}`);
}

async function probe() {
  const list = await get('https://www.petrolimex.com.vn/ndi/thong-cao-bao-chi.html');
  const links = [...new Set(list.body.match(/\/ndi\/thong-cao-bao-chi\/petrolimex-dieu-chinh-gia-xang-dau-[^"']+\.html/g) || [])];
  console.log('Thông cáo:', links.slice(0, 3).join(' | '));
  if (links[0]) {
    const a = await get('https://www.petrolimex.com.vn' + links[0]);
    const t = text(a.body);
    const i = t.search(/RON\s*95/i);
    console.log(`\n=== BÀI ${links[0]} HTTP ${a.status}\n${t.slice(Math.max(0, i - 1500), i + 2500)}`);
    const j = a.body.indexOf('mức giá mới như sau');
    console.log(`\nHTML sau "mức giá mới như sau":\n${a.body.slice(j, j + 2500).replace(/\s+/g, ' ')}`);
    const menu = [...a.body.matchAll(/<a[^>]*href="([^"]+)"[^>]*>\s*Giá bán lẻ xăng dầu/gi)].map((m) => m[1]);
    console.log('\nLink "Giá bán lẻ xăng dầu":', menu.join(' | '));
    const pr = a.body.indexOf('pricePetrol');
    console.log('\nQuanh pricePetrol:', a.body.slice(Math.max(0, pr - 300), pr + 1500).replace(/\s+/g, ' '));
    for (const u of menu.slice(0, 1)) {
      const g = await get(u.startsWith('http') ? u : u.startsWith('//') ? 'https:' + u : 'https://www.petrolimex.com.vn' + u);
      const gt = text(g.body);
      const k = gt.search(/RON\s*95/i);
      console.log(`\n=== TRANG GIÁ ${u} HTTP ${g.status}: ${k < 0 ? 'không thấy RON 95' : gt.slice(Math.max(0, k - 300), k + 800)}`);
    }
  }
  return;
  for (const s of SOURCES) {
    try {
      const { status, body } = await get(s.url);
      const t = text(body);
      const hits = [...t.matchAll(/RON\s*95/gi)].slice(0, 3).map((m) => t.slice(Math.max(0, m.index - 80), m.index + 220));
      console.log(`\n=== ${s.name} ${s.url} → HTTP ${status}, ${body.length} byte, ${hits.length} chỗ "RON 95"`);
      for (const h of hits) console.log(`  … ${h}`);
      const apis = [...new Set((body.match(/["'(][^"'()\s]*(?:api|apis|json|gia|price|cms)[^"'()\s]*["')]/gi) || []))].slice(0, 25);
      if (apis.length) console.log('  chuỗi nghi là API:', apis.join(' | '));
      const scripts = [...body.matchAll(/<script[^>]*src="([^"]+)"/gi)].map((m) => m[1]);
      console.log('  script:', scripts.join(' | '));
      if (process.env.DUMP && s.url === process.env.DUMP) console.log(body.slice(0, 20000));
    } catch (e) { console.log(`\n=== ${s.name} ${s.url} → lỗi ${e.message}`); }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--do')) await probe();
}
