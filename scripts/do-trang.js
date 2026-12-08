// Dò trang nguồn (chạy trên GitHub Actions, nơi mở được trang hãng). Chỉ đọc và in ra, không ghi gì.
//   node scripts/do-trang.js links <url> [mẫu-link]   in các link trong trang (lọc theo mẫu)
//   node scripts/do-trang.js text <url> [từ-khóa]      in chữ của trang (quanh từ khóa nếu có; * = các đoạn văn dài)
//   node scripts/do-trang.js raw <url> <regex>         in mã HTML quanh chỗ khớp (dữ liệu nằm trong script)
//   node scripts/do-trang.js file <url> [từ-khóa]      tải file .docx/.pdf (văn bản luật), in chữ từ từ khóa (tối đa 40.000 ký tự)
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'vi' }, signal: AbortSignal.timeout(30000) });
      return { status: r.status, url: r.url, body: await r.text() };
    } catch (e) { if (i === 2) return { status: 0, url, body: '', error: e.cause?.code || e.message }; await new Promise((r) => setTimeout(r, 5000)); }
  }
}

export function toText(html) {
  return html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h\d|\/td|\/th|\/dt|\/dd)[^>]*>/gi, (m) => (/td|th|dt|dd/i.test(m) ? ' | ' : '\n'))
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n))
    .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l && l !== '|').join('\n');
}

const [mode, url, arg] = process.argv.slice(2);
if (mode === 'file') {
  const { execFileSync } = await import('node:child_process');
  const fs = await import('node:fs');
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60000) });
  const buf = Buffer.from(await r.arrayBuffer());
  console.log(`=== ${url} → HTTP ${r.status} · ${buf.length} byte`);
  const f = '/tmp/do-trang-file';
  fs.writeFileSync(f, buf);
  let text = '';
  if (buf.subarray(0, 2).toString() === 'PK') {
    const xml = execFileSync('unzip', ['-p', f, 'word/document.xml'], { maxBuffer: 1e8 }).toString();
    text = xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, ' ').replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  } else if (buf.subarray(0, 4).toString() === '%PDF') {
    text = execFileSync('pdftotext', ['-layout', f, '-'], { maxBuffer: 1e8 }).toString();
  } else { console.log('(không phải .docx hay .pdf)'); process.exit(0); }
  text = text.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
  const i = arg ? text.search(new RegExp(arg, 'i')) : 0;
  console.log(i < 0 ? `(không thấy "${arg}")` : text.slice(i, i + 40000));
  process.exit(0);
}
const r = await get(url);
console.log(`=== ${url} → HTTP ${r.status} ${r.url !== url ? `(chuyển tới ${r.url})` : ''} ${r.error || ''} · ${r.body.length} byte`);
if (mode === 'raw') {
  for (const m of r.body.matchAll(new RegExp(`.{0,300}${arg}.{0,300}`, 'gis'))) console.log('---', m[0].replace(/\s+/g, ' '));
} else if (mode === 'links') {
  const links = [...new Set([...r.body.matchAll(/href="([^"#]+)"/g)].map((m) => new URL(m[1], r.url).href))];
  console.log(links.filter((l) => !arg || l.includes(arg)).join('\n'));
} else {
  const text = toText(r.body).replace(/&([a-z]+);/gi, (m, n) => ({ ocirc: "ô", acirc: "â", ecirc: "ê", aacute: "á", agrave: "à", iacute: "í", oacute: "ó", ograve: "ò", uacute: "ú", ugrave: "ù", eacute: "é", egrave: "è", otilde: "õ", atilde: "ã", igrave: "ì", yacute: "ý", ndash: "–", quot: "\"" })[n] || m);
  if (!arg) console.log(text.slice(0, 12000));
  else if (arg === "*") console.log(text.split("\n").filter((l) => l.length > 200).join("\n"));
  else {
    const i = text.search(new RegExp(arg, 'i'));
    console.log(i < 0 ? `(không thấy "${arg}") ${text.slice(0, 1500)}` : text.slice(Math.max(0, i - 200), i + 6000));
  }
}
