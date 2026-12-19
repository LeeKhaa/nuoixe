// Soạn bài kiểu Word / WordPress: gõ trong khung chữ đã định dạng sẵn (contenteditable), không cần biết Markdown.
// Lưu xuống vẫn là Markdown như cũ (content/blog/*.md), nên build, xem trước, bài cũ không phải đổi gì.
// toHtml: Markdown → HTML cho khung soạn; toMd: khung soạn → Markdown; cleanPaste: dán từ Word, Google Docs, web.
import { Marked } from 'marked';

const md = new Marked({ gfm: true });
const KEY = /\{\{\s*([\w.-]+)\s*\}\}/g;
const HAS_KEY = /\{\{\s*[\w.-]+\s*\}\}/;

// Ô số {{khóa}} trong khung soạn: một "viên" không sửa được, hiện số hiện tại
export function chip(doc, key, numbers = {}) {
  const s = doc.createElement('span');
  s.className = 'ad-numchip';
  s.contentEditable = 'false';
  s.dataset.key = key;
  s.title = `Ô số {{${key}}}: tự cập nhật`;
  s.textContent = key in numbers ? String(numbers[key]) : `{{${key}}}`;
  if (!(key in numbers)) s.classList.add('is-bad');
  return s;
}

// imgSrc(n): đường dẫn để hiện ảnh anh-n trong khung soạn
export function toHtml(text, { doc = document, imgSrc = () => '', numbers = {} } = {}) {
  const box = doc.createElement('div');
  box.innerHTML = md.parse(String(text || ''));
  // Ô số trong chữ (không đụng thuộc tính href)
  const walker = doc.createTreeWalker(box, 4);
  const texts = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (HAS_KEY.test(n.nodeValue)) texts.push(n);
  for (const t of texts) {
    const parts = [];
    let last = 0;
    for (const m of t.nodeValue.matchAll(KEY)) {
      parts.push(doc.createTextNode(t.nodeValue.slice(last, m.index)), chip(doc, m[1], numbers));
      last = m.index + m[0].length;
    }
    parts.push(doc.createTextNode(t.nodeValue.slice(last)));
    t.replaceWith(...parts);
  }
  box.querySelectorAll('img').forEach((img) => {
    const n = img.getAttribute('src')?.match(/^anh-(\d+)$/)?.[1];
    if (!n) return;
    img.dataset.anh = n;
    img.setAttribute('src', imgSrc(Number(n)) || '');
  });
  box.querySelectorAll('[align]').forEach((c) => { c.dataset.align = c.getAttribute('align'); c.removeAttribute('align'); });
  return box.innerHTML || '<p><br></p>';
}

// ----- Khung soạn → Markdown -----
const esc = (t) => t.replace(/\u00a0/g, ' ').replace(/\\/g, '\\\\').replace(/([*_`[\]<])/g, '\\$1').replace(/\{\{/g, '\\{\\{');
// Dòng bắt đầu bằng ký hiệu Markdown (#, >, -, 1.) mà người viết gõ như chữ thường
const escStart = (t) => t.replace(/^(\s*)([#>+-])/, '$1\\$2').replace(/^(\s*\d+)\.(\s)/, '$1\\.$2');
const mark = (m, inner) => {
  const core = inner.trim();
  if (!core) return inner;
  return `${inner.match(/^\s*/)[0]}${m}${core}${m}${inner.match(/\s*$/)[0]}`;
};

function inline(n, ctx = {}) {
  if (n.nodeType === 3) return esc(n.nodeValue.replace(/\s+/g, ' '));
  if (n.nodeType !== 1) return '';
  const kids = () => [...n.childNodes].map((c) => inline(c, ctx)).join('');
  const tag = n.tagName;
  if (n.classList.contains('ad-numchip')) return `{{${n.dataset.key}}}`;
  if (tag === 'B' || tag === 'STRONG') return mark('**', kids());
  if (tag === 'I' || tag === 'EM') return mark('*', kids());
  if (tag === 'CODE') return `\`${n.textContent}\``;
  if (tag === 'SUP' || tag === 'SUB') return `<${tag.toLowerCase()}>${kids()}</${tag.toLowerCase()}>`; // số mũ trong công thức
  if (tag === 'BR') return ctx.list ? ' ' : '\n\n';
  if (tag === 'A') {
    const h = n.getAttribute('href') || '';
    const t = kids().trim();
    return h && t ? `[${t}](${h})` : t;
  }
  if (tag === 'IMG') {
    const alt = (n.getAttribute('alt') || '').replace(/[[\]]/g, '');
    if (n.dataset.anh) return `\n\n![${alt}](anh-${n.dataset.anh})\n\n`;
    return '';
  }
  return kids();
}

// Đoạn chữ: chữ thường + ảnh (ảnh luôn đứng riêng 1 dòng)
const para = (n, ctx) => inline(n, ctx).split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => (p.startsWith('![') ? p : escStart(p)));

function list(n, depth) {
  const ol = n.tagName === 'OL';
  const out = [];
  let i = 0;
  for (const li of n.children) {
    if (li.tagName !== 'LI') continue;
    i += 1;
    const subs = [];
    const text = [...li.childNodes].map((c) => {
      if (c.nodeType === 1 && (c.tagName === 'UL' || c.tagName === 'OL')) { subs.push(c); return ''; }
      return c.nodeType === 1 && c.tagName === 'P' ? ` ${inline(c, { list: true })} ` : inline(c, { list: true });
    }).join('').replace(/\s+/g, ' ').trim();
    out.push(`${'   '.repeat(depth)}${ol ? `${i}.` : '-'} ${escStart(text)}`);
    for (const s of subs) out.push(list(s, depth + 1));
  }
  return out.join('\n');
}

function table(n) {
  const rows = [...n.querySelectorAll('tr')];
  if (!rows.length) return '';
  const cells = (tr) => [...tr.children].filter((c) => c.tagName === 'TH' || c.tagName === 'TD');
  const width = Math.max(...rows.map((r) => cells(r).length));
  const cellText = (c) => (c ? inline(c, { list: true }).replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim() : '');
  const line = (r) => `| ${Array.from({ length: width }, (_, i) => cellText(cells(r)[i]) || ' ').join(' | ')} |`;
  const head = cells(rows[0]);
  const sep = Array.from({ length: width }, (_, i) => {
    const a = head[i]?.dataset.align || cells(rows[1] || rows[0])[i]?.dataset.align;
    return a === 'right' ? '---:' : a === 'center' ? ':---:' : '---';
  });
  return [line(rows[0]), `|${sep.join('|')}|`, ...rows.slice(1).map(line)].join('\n');
}

function blocks(parent) {
  const out = [];
  let run = []; // chữ, thẻ inline nằm thẳng trong khung (không trong <p>)
  const flush = () => {
    if (!run.length) return;
    const p = parent.ownerDocument.createElement('p');
    run.forEach((x) => p.append(x.cloneNode(true)));
    out.push(...para(p));
    run = [];
  };
  for (const n of parent.childNodes) {
    const tag = n.nodeType === 1 ? n.tagName : '';
    if (!/^(P|DIV|H[1-6]|UL|OL|BLOCKQUOTE|TABLE|HR|PRE|FIGURE)$/.test(tag)) { run.push(n); continue; }
    flush();
    if (tag === 'H1' || tag === 'H2') { const t = inline(n, { list: true }).trim(); if (t) out.push(`## ${t}`); }
    else if (/^H[3-6]$/.test(tag)) { const t = inline(n, { list: true }).trim(); if (t) out.push(`### ${t}`); }
    else if (tag === 'UL' || tag === 'OL') out.push(list(n, 0));
    else if (tag === 'TABLE') out.push(table(n));
    else if (tag === 'HR') out.push('---');
    else if (tag === 'PRE') out.push(`\`\`\`\n${n.textContent.replace(/\n$/, '')}\n\`\`\``);
    else if (tag === 'BLOCKQUOTE') {
      const inner = blocks(n).join('\n\n');
      if (inner) out.push(inner.split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n'));
    } else if ((tag === 'DIV' || tag === 'FIGURE' || tag === 'P') && [...n.children].some((c) => /^(P|DIV|H[1-6]|UL|OL|BLOCKQUOTE|TABLE)$/.test(c.tagName))) out.push(...blocks(n));
    else out.push(...para(n));
  }
  flush();
  return out.filter(Boolean);
}

export function toMd(root) {
  const t = blocks(root).join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  return t ? `${t}\n` : '';
}

// ----- Dán từ Word, Google Docs, trang web: chỉ giữ mục, đậm, nghiêng, link, danh sách, bảng -----
const DROP = /^(SCRIPT|STYLE|META|LINK|TITLE|HEAD|IMG|PICTURE|SVG|IFRAME|OBJECT|EMBED|VIDEO|AUDIO|CANVAS|BUTTON|INPUT|SELECT|TEXTAREA|NOSCRIPT|FORM)$/;
const BLOCK = { P: 'p', DIV: 'p', H1: 'h2', H2: 'h2', H3: 'h3', H4: 'h3', H5: 'h3', H6: 'h3', UL: 'ul', OL: 'ol', LI: 'li', BLOCKQUOTE: 'blockquote', TABLE: 'table', THEAD: 'thead', TBODY: 'tbody', TR: 'tr', TH: 'th', TD: 'td', BR: 'br' };

export function cleanPaste(html, doc = document) {
  const src = new DOMParser().parseFromString(html, 'text/html');
  const make = (t) => doc.createElement(t);
  const wrap = (t, nodes) => { const e = make(t); e.append(...nodes); return e; };
  const walk = (n) => {
    if (n.nodeType === 3) return [doc.createTextNode(n.nodeValue.replace(/\s+/g, ' '))];
    if (n.nodeType !== 1) return [];
    const tag = n.tagName.toUpperCase();
    if (DROP.test(tag) || tag.includes(':')) return [];
    const kids = () => [...n.childNodes].flatMap(walk);
    const style = n.getAttribute('style') || '';
    let el;
    if (tag === 'A') {
      const h = (n.getAttribute('href') || '').trim();
      if (!/^(https:\/\/|\/)/.test(h)) return kids();
      el = make('a'); el.setAttribute('href', h);
    } else if (tag === 'B' || tag === 'STRONG') {
      // Google Docs bọc cả đoạn trong <b style="font-weight:normal">
      if (/font-weight:\s*(normal|[1-5]00)/.test(style)) return kids();
      el = make('strong');
    } else if (tag === 'I' || tag === 'EM') el = make('em');
    else if (tag === 'SUP' || tag === 'SUB') el = make(tag.toLowerCase());
    else if (tag === 'SPAN') {
      let k = kids();
      if (/font-style:\s*italic/.test(style)) k = [wrap('em', k)];
      if (/font-weight:\s*(bold|[6-9]00)/.test(style)) k = [wrap('strong', k)];
      return k;
    } else if (BLOCK[tag]) {
      el = make(BLOCK[tag]);
      if (tag === 'TH' || tag === 'TD') {
        const a = n.getAttribute('align') || (style.match(/text-align:\s*(right|center)/) || [])[1];
        if (a === 'right' || a === 'center') el.dataset.align = a;
      }
    } else return kids();
    el.append(...kids());
    return [el];
  };
  const box = make('div');
  box.append(...[...src.body.childNodes].flatMap(walk));
  return box.innerHTML;
}
