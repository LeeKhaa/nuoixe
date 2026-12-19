// Trình soạn bài: tiêu đề, nội dung soạn trực quan như Word (lưu xuống vẫn là Markdown, có tab xem mã), chèn ô số,
// thông tin bài, xem trước đúng giao diện blog, lưu nháp / đăng / ẩn, lịch sử và khôi phục bản cũ.
// Bài admin tự viết (tu_viet) đăng thẳng; bài AI viết nháp vẫn kiểm tra theo luật lúc build.
import { api, meta, esc, when, ago, toast, errorBox, setGuard, openDialog } from './core.js';
import {
  fillSafe, unknownKeys, validate, autoDescription, guessCategory, cleanPasted, render, placeImages, postImages, checkPost, slugify, dropImageRef, POST_LIMITS, humanChecks,
} from '../models/blog.rules.js';
import { uploadDialog, RULES as IMG } from './anh.js';
import { deletePost } from './xoa.js';
import { seoCard } from './hieuqua.js';
import { toHtml, toMd, cleanPaste, chip } from './soan.js';

const EMPTY = { title: '', category: '', description: '', summary: '', trai_nghiem: '', tool: '', cars: [], faq: [], draft: true, tu_viet: false, date: '', updated: '', reviewed: '', anh: [], body: '' };
const vnNow = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16);

// Kiểm tra như lúc build: errors chặn đăng, notes là gợi ý
export function check(post, slug, m, { publish, manifest = m.images[slug] || null }) {
  const errors = [], notes = [];
  const all = [post.title, post.description, post.summary, post.trai_nghiem || '', post.body, ...post.faq.flatMap((x) => [x.q, x.a])].join('\n');
  for (const k of unknownKeys(all, m.numbers)) errors.push(`Ô số {{${k}}} không có. Bấm “Chèn số liệu” để chọn ô có sẵn.`);
  const f = (s) => fillSafe(s, m.numbers);
  const front = {
    title: f(post.title), category: post.category, description: f(post.description), summary: f(post.summary),
    tool: post.tool || undefined, cars: post.cars, faq: post.faq.map((x) => ({ q: f(x.q), a: f(x.a) })), date: post.date || vnNow(), anh: post.anh,
    tu_viet: post.tu_viet || undefined,
  };
  const body = f(cleanPasted(post.body));
  if (!front.description) { front.description = autoDescription(body); front.descriptionAuto = true; }
  if (!front.category) front.category = guessCategory(`${front.title} ${body}`);
  const vErrors = validate(front, '', { cums: m.cums }).map((x) => x.replace(/^: /, ''));
  errors.push(...vErrors);
  const images = postImages(slug || 'moi', front.anh, manifest);
  const { html, toc } = render(placeImages(body, images));
  const p = { ...front, html, body, images, imagesMissing: front.anh?.length > 0 && !manifest };
  if (publish && !vErrors.length) errors.push(...checkPost(p, { paths: new Set(m.paths), carSlugs: new Set(m.cars.map((c) => c.slug)) }));
  // Bài tự viết: chỉ chặn lỗi làm hỏng bản dựng (thiếu tiêu đề, ô số sai), không gợi ý, không chấm "giống người viết"
  if (post.tu_viet) return { errors, notes, human: [], html, toc, front, images };
  if (!post.faq.length) notes.push('Chưa có hỏi đáp (FAQ): Google và trợ lý AI hay lấy phần này.');
  if (!post.summary.trim()) notes.push('Chưa có sapo (đoạn dẫn ở đầu bài).');
  if (front.description.length < 120) notes.push(`Mô tả trên Google mới ${front.description.length} ký tự, nên 120–160.`);
  if (!front.anh?.length) notes.push('Bài chưa có ảnh minh hoạ.');
  if (/\]\((?!https:\/\/|\/|anh-)/.test(post.body)) notes.push('Có link không bắt đầu bằng / hoặc https://');
  return { errors, notes, human: humanChecks(post, front), html, toc, front, images };
}

// Giờ Việt Nam dạng ô datetime-local: 2026-12-20T08:00
const vnLocal = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 16);
const henMin = () => vnLocal(Date.now() + 10 * 60e3);
// Mặc định: 8:00 sáng mai
const henDefault = () => `${vnLocal(Date.now() + 86400e3).slice(0, 10)}T08:00`;
function henQuick() {
  const day = (n) => vnLocal(Date.now() + n * 86400e3).slice(0, 10);
  const out = [];
  const today8pm = `${day(0)}T20:00`;
  if (Date.parse(`${today8pm}:00+07:00`) > Date.now() + 15 * 60e3) out.push({ label: '20:00 hôm nay', at: today8pm });
  out.push({ label: '8:00 sáng mai', at: `${day(1)}T08:00` }, { label: '8:00 ngày kia', at: `${day(2)}T08:00` });
  return out;
}
export function untilText(at, now = Date.now()) {
  const m = Math.round((Date.parse(`${at}:00+07:00`) - now) / 60e3);
  if (m <= 0) return 'đang đăng';
  if (m < 60) return `còn ${m} phút`;
  if (m < 48 * 60) return `còn ${Math.floor(m / 60)} giờ ${m % 60 ? `${m % 60} phút` : ''}`.trim();
  return `còn ${Math.round(m / 1440)} ngày`;
}
export const henBadge = (h) => (h.error ? '<span class="badge badge--danger">Hẹn giờ lỗi</span>' : `<span class="badge badge--primary">Hẹn ${esc(when(h.at).slice(0, 5))} ${esc(h.at.slice(11, 16))}</span>`);

export async function editor(main, slug) {
  let m, data;
  try {
    [m, data] = await Promise.all([meta(), slug ? api(`post?slug=${encodeURIComponent(slug)}`) : { post: { ...EMPTY, tu_viet: true }, sha: null }]);
  } catch (e) { main.innerHTML = errorBox(e); return; }
  // Lịch hẹn đăng của bài nháp (KV); lỗi đọc lịch thì coi như chưa hẹn
  const hen = slug && data.post.draft ? await api('schedule').then((r) => r.items?.[slug] || null, () => null) : null;
  const st = { hen, slug, sha: data.sha, post: { ...EMPTY, ...data.post }, saved: '', restoredFrom: null, tab: 'write', busy: false, lastField: null, serverErrors: null,
    images: slug ? (data.images ?? null) : null, local: {} };
  const snapshot = () => JSON.stringify([st.post.title, st.post.category, st.post.description, st.post.summary, st.post.trai_nghiem, st.post.tool, st.post.cars, st.post.faq, st.post.body, st.newSlug]);
  st.saved = snapshot();
  const dirty = () => snapshot() !== st.saved;
  setGuard(dirty);
  const isNew = () => !st.slug;

  main.innerHTML = `
  <header class="ad-head ad-head--ed">
    <div class="ad-head__l">
      <a class="ad-back" href="#/bai">← Bài viết</a>
      <h1 id="ed-h"></h1>
      <span id="ed-status"></span>
      <span class="ad-muted ad-saved" id="ed-dirty"></span>
    </div>
    <div class="ad-head__actions" id="ed-actions"></div>
  </header>
  <div class="ad-ed">
    <div class="ad-ed__main">
      <div class="ad-card ad-ed__title">
        <label class="ad-lbl" for="ed-title">Tiêu đề <span class="ad-count" id="c-title"></span></label>
        <input class="ad-title-input" id="ed-title" type="text" placeholder="Ví dụ: Chi phí nuôi xe máy 1 tháng hết bao nhiêu?" autocomplete="off">
        <p class="ad-slug" id="ed-slug"></p>
      </div>
      <div class="ad-card ad-ed__body">
        <div class="ad-ed__tabs">
          <div class="segmented ad-seg" role="tablist">
            <button class="segmented__item" type="button" role="tab" data-tab="write">Soạn</button>
            <button class="segmented__item" type="button" role="tab" data-tab="preview">Xem trước</button>
            <button class="segmented__item" type="button" role="tab" data-tab="md" title="Mã Markdown của bài, cho ai quen viết Markdown">Mã</button>
          </div>
          <div class="ad-tools" id="ed-tools" role="toolbar" aria-label="Định dạng">
            <select class="ad-tools__fmt" id="ed-fmt" aria-label="Kiểu đoạn" title="Kiểu đoạn">
              <option value="p">Đoạn văn</option><option value="h2">Tiêu đề mục</option><option value="h3">Tiêu đề mục nhỏ</option>
            </select>
            <span class="ad-tools__sep"></span>
            <button type="button" data-cmd="bold" title="Chữ đậm (Ctrl+B)"><b>B</b></button>
            <button type="button" data-cmd="italic" title="Chữ nghiêng (Ctrl+I)"><i>I</i></button>
            <button type="button" data-cmd="link" title="Chèn link (Ctrl+K)">Link</button>
            <button type="button" data-cmd="unlink" title="Bỏ link ở chữ đang chọn">Bỏ link</button>
            <span class="ad-tools__sep"></span>
            <button type="button" data-cmd="ul" title="Danh sách chấm">• Danh sách</button>
            <button type="button" data-cmd="ol" title="Danh sách số">1. Danh sách</button>
            <button type="button" data-cmd="quote" title="Trích dẫn">Trích dẫn</button>
            <button type="button" data-cmd="table" title="Chèn bảng">Bảng</button>
            <span class="ad-tools__tbl" id="ed-tbl" hidden>
              <button type="button" data-cmd="row" title="Thêm dòng dưới ô đang chọn">+ Dòng</button>
              <button type="button" data-cmd="col" title="Thêm cột bên phải ô đang chọn">+ Cột</button>
              <button type="button" data-cmd="rmrow" title="Xoá dòng đang chọn">− Dòng</button>
              <button type="button" data-cmd="rmcol" title="Xoá cột đang chọn">− Cột</button>
            </span>
            <span class="ad-tools__sep"></span>
            <button type="button" data-cmd="undo" title="Hoàn tác (Ctrl+Z)" aria-label="Hoàn tác">↶</button>
            <button type="button" data-cmd="redo" title="Làm lại (Ctrl+Y)" aria-label="Làm lại">↷</button>
            <span class="ad-tools__sep"></span>
            <button type="button" class="ad-tools__num" data-cmd="num" title="Chèn số tự cập nhật (giá xăng, giá xe, phí…)">{{ }} Chèn số liệu</button>
          </div>
        </div>
        <div class="ad-rte post__body" id="ed-rte" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Nội dung bài" spellcheck="true"
          data-ph="Gõ nội dung bài ở đây, như trong Word. Chọn “Tiêu đề mục” cho mỗi phần lớn của bài. Có thể dán thẳng từ Word hoặc Google Docs."></div>
        <textarea class="ad-body-input" id="ed-body" spellcheck="false" hidden placeholder="Mã Markdown của bài: ## mục lớn, ### mục nhỏ, **đậm**, [chữ](link). Ô số {{khóa}} tự cập nhật."></textarea>
        <div class="ad-preview" id="ed-preview" hidden></div>
      </div>
    </div>
    <aside class="ad-ed__side">
      <section class="ad-card ad-check" id="ed-check" aria-live="polite"></section>
      <section class="ad-card ad-hen" id="ed-hen" hidden></section>
      <section class="ad-card" id="ed-img"></section>
      ${slug && !data.post.draft ? '<section class="ad-card ad-seo-card"><h2 class="ad-card__t">Trên Google · 28 ngày</h2><div id="ed-seo"><p class="ad-muted">Đang tải…</p></div></section>' : ''}
      <section class="ad-card">
        <h2 class="ad-card__t">Thông tin bài</h2>
        <label class="ad-lbl" for="ed-cat">Chuyên mục</label>
        <select class="select" id="ed-cat"><option value="">Tự đoán từ nội dung</option>${Object.entries(m.categories).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>
        <label class="ad-lbl" for="ed-tool">Công cụ dẫn tới</label>
        <select class="select" id="ed-tool"><option value="">Không có</option>${Object.entries(m.tools).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>
        <label class="ad-lbl" for="ed-car">Xe nhắc tới</label>
        <div class="ad-cars" id="ed-cars"></div>
        <input class="ad-input" id="ed-car" list="ed-car-list" placeholder="Gõ tên xe rồi chọn" autocomplete="off">
        <datalist id="ed-car-list">${m.cars.map((c) => `<option value="${esc(c.name)}"></option>`).join('')}</datalist>
      </section>
      <section class="ad-card">
        <h2 class="ad-card__t">Mô tả trên Google <span class="ad-count" id="c-desc"></span></h2>
        <textarea class="ad-input ad-ta" id="ed-desc" rows="3" data-field placeholder="Để trống thì lấy đoạn mở đầu bài."></textarea>
        <h2 class="ad-card__t">Sapo</h2>
        <textarea class="ad-input ad-ta" id="ed-sum" rows="3" data-field placeholder="2–3 câu dẫn ở đầu bài: nêu đúng điều người đọc đang băn khoăn, chưa nói đáp án, kết bằng lời mời đọc tiếp."></textarea>
        <h2 class="ad-card__t">Trải nghiệm của mình <span class="ad-count">không bắt buộc</span></h2>
        <textarea class="ad-input ad-ta" id="ed-exp" rows="3" data-field placeholder="Vài câu thật: xe bạn đi, mỗi lần đổ bao nhiêu tiền, gặp chuyện gì. Để trống thì bài không hiện khung này."></textarea>
      </section>
      <section class="ad-card">
        <div class="ad-card__row"><h2 class="ad-card__t">Hỏi đáp (FAQ)</h2><button class="btn btn--ghost btn--sm" type="button" id="ed-faq-add">+ Thêm câu</button></div>
        <div id="ed-faq"></div>
      </section>
    </aside>
  </div>
  <dialog class="ad-dlg" id="ed-num" aria-labelledby="ed-num-h">
    <div class="ad-dlg__head"><h2 id="ed-num-h">Chèn ô số liệu</h2><button class="ad-x" type="button" data-close aria-label="Đóng">×</button></div>
    <p class="ad-muted">Ô số tự cập nhật khi giá xăng, giá xe, phí thay đổi. Bấm một dòng để chèn vào chỗ con trỏ.</p>
    <div class="ad-dlg__bar">
      <label class="field__control ad-search"><input class="field__input" id="num-q" type="search" placeholder="Tìm: giá xăng, trả góp, Vision…" aria-label="Tìm ô số"></label>
      <select class="select ad-select" id="num-car" aria-label="Xe"><option value="">Số chung</option>${m.cars.map((c) => `<option value="${c.slug}">${esc(c.name)}</option>`).join('')}</select>
    </div>
    <div class="ad-dlg__list" id="num-list"></div>
  </dialog>
  <dialog class="ad-dlg ad-dlg--wide" id="ed-hist" aria-labelledby="ed-hist-h">
    <div class="ad-dlg__head"><h2 id="ed-hist-h">Lịch sử bài</h2><button class="ad-x" type="button" data-close aria-label="Đóng">×</button></div>
    <div class="ad-hist"><ol class="ad-hist__list" id="hist-list"></ol><div class="ad-hist__view" id="hist-view"><p class="ad-muted">Chọn một phiên bản để xem.</p></div></div>
  </dialog>`;

  const $ = (s) => main.querySelector(s);
  if ($('#ed-seo')) seoCard($('#ed-seo'), slug);
  const rte = $('#ed-rte');
  const title = $('#ed-title'), body = $('#ed-body'), desc = $('#ed-desc'), sum = $('#ed-sum'), exp = $('#ed-exp'), cat = $('#ed-cat'), tool = $('#ed-tool');
  // Ô chữ ở cột phải tự cao theo nội dung
  const grow = (el) => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; };
  const growAll = () => main.querySelectorAll('.ad-ta').forEach(grow);
  main.addEventListener('input', (e) => { if (e.target.classList?.contains('ad-ta')) grow(e.target); });
  const fillForm = () => {
    title.value = st.post.title; body.value = st.post.body; if (!rte.firstElementChild || toMd(rte) !== st.post.body) drawRte(); desc.value = st.post.description; sum.value = st.post.summary; exp.value = st.post.trai_nghiem || '';
    cat.value = st.post.category || ''; tool.value = st.post.tool || '';
    drawCars(); drawFaq(); requestAnimationFrame(growAll);
  };

  // ----- Xe nhắc tới -----
  const carName = (s) => m.cars.find((c) => c.slug === s)?.name || s;
  const drawCars = () => {
    $('#ed-cars').innerHTML = st.post.cars.map((s) => `<span class="ad-tag">${esc(carName(s))}<button type="button" data-rm="${esc(s)}" aria-label="Bỏ ${esc(carName(s))}">×</button></span>`).join('') || '<span class="ad-muted">Chưa chọn xe</span>';
  };
  $('#ed-cars').addEventListener('click', (e) => { const s = e.target.dataset.rm; if (s) { st.post.cars = st.post.cars.filter((x) => x !== s); drawCars(); changed(); } });
  $('#ed-car').addEventListener('change', (e) => {
    const c = m.cars.find((x) => x.name === e.target.value || x.slug === e.target.value);
    if (c && !st.post.cars.includes(c.slug)) { st.post.cars = [...st.post.cars, c.slug]; drawCars(); changed(); }
    e.target.value = '';
  });

  // ----- Hỏi đáp -----
  const drawFaq = () => {
    $('#ed-faq').innerHTML = st.post.faq.map((f, i) => `<div class="ad-faq">
      <div class="ad-card__row"><span class="ad-faq__n">Câu ${i + 1}</span><button class="ad-x" type="button" data-faq-rm="${i}" aria-label="Xoá câu ${i + 1}">×</button></div>
      <input class="ad-input" data-faq="${i}" data-k="q" data-field value="${esc(f.q)}" placeholder="Câu hỏi">
      <textarea class="ad-input ad-ta" data-faq="${i}" data-k="a" data-field rows="3" placeholder="Trả lời">${esc(f.a)}</textarea>
    </div>`).join('') || '<p class="ad-muted">Chưa có câu nào. Nên có 2–4 câu hỏi người đọc hay tìm.</p>';
  };
  $('#ed-faq').addEventListener('input', (e) => { const i = e.target.dataset.faq; if (i != null) { st.post.faq[i][e.target.dataset.k] = e.target.value; changed(); } });
  $('#ed-faq').addEventListener('click', (e) => { const i = e.target.dataset.faqRm; if (i != null) { st.post.faq.splice(Number(i), 1); drawFaq(); growAll(); changed(); } });
  $('#ed-faq-add').addEventListener('click', () => { st.post.faq.push({ q: '', a: '' }); drawFaq(); growAll(); changed(); main.querySelector(`[data-faq="${st.post.faq.length - 1}"]`)?.focus(); });

  // ----- Ô nhập chung -----
  const bind = (el, k) => el.addEventListener('input', () => { st.post[k] = el.value; changed(); });
  bind(title, 'title'); bind(body, 'body'); bind(desc, 'description'); bind(sum, 'summary'); bind(exp, 'trai_nghiem');
  cat.addEventListener('change', () => { st.post.category = cat.value; changed(); });
  tool.addEventListener('change', () => { st.post.tool = tool.value; changed(); });
  // Ô đang gõ cuối cùng: nơi chèn ô số
  main.addEventListener('focusin', (e) => { if (e.target === rte || e.target === body || e.target === title || e.target.hasAttribute?.('data-field')) st.lastField = e.target; });

  // ----- Kiểm tra, đầu trang, nút -----
  let result;
  let timer;
  function changed() { clearTimeout(timer); timer = setTimeout(update, 150); drawHead(); }
  const effSlug = () => st.slug || st.newSlug || slugify(st.post.title || '').slice(0, 80).replace(/-$/, '');
  function update() {
    result = check(st.post, effSlug(), m, { publish: true, manifest: st.images });
    st.serverErrors = null;
    drawCheck();
    if (st.tab === 'preview') drawPreview();
    drawHead();
  }
  function drawCheck() {
    const errs = st.serverErrors || result.errors;
    const ok = !errs.length;
    if (st.post.tu_viet) {
      $('#ed-check').innerHTML = `<h2 class="ad-card__t">Đăng bài</h2>
        ${ok ? '<p class="ad-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>Bài tự viết: bấm Đăng là lên web, không qua bước kiểm tra.</p>' : `<p class="ad-bad">Cần sửa trước khi đăng:</p><ul class="ad-errs">${errs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`}`;
      return;
    }
    $('#ed-check').innerHTML = `
      <h2 class="ad-card__t">Kiểm tra trước khi đăng</h2>
      ${ok ? '<p class="ad-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>Đạt, đăng được.</p>' : `<p class="ad-bad">${errs.length} lỗi cần sửa trước khi đăng:</p><ul class="ad-errs">${errs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`}
      ${result.notes.length ? `<p class="ad-note-h">Gợi ý</p><ul class="ad-notes">${result.notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <p class="ad-note-h">Bài có đọc như người viết không?</p>
      <ul class="ad-human">${result.human.map((x) => `<li class="${x.ok ? 'is-ok' : 'is-warn'}"><span aria-hidden="true">${x.ok ? '✓' : '!'}</span>${esc(x.text)}</li>`).join('')}</ul>`;
  }
  const counter = (el, n, [a, b], opt = '') => { el.textContent = `${n}/${b}${opt}`; el.classList.toggle('is-bad', n > 0 && (n < a || n > b)); };
  function drawHead() {
    // Đếm ký tự sau khi điền ô số (đúng độ dài Google thấy)
    counter($('#c-title'), fillSafe(st.post.title.trim(), m.numbers).length, POST_LIMITS.title);
    const dl = fillSafe(st.post.description.trim(), m.numbers).length;
    if (dl) counter($('#c-desc'), dl, POST_LIMITS.description); else { $('#c-desc').textContent = 'tự lấy'; $('#c-desc').classList.remove('is-bad'); }
    $('#ed-h').textContent = st.post.title.trim() || (isNew() ? 'Bài mới' : st.slug);
    $('#ed-status').innerHTML = isNew() ? '<span class="badge badge--neutral">Chưa lưu</span>' : st.post.draft ? `<span class="badge badge--warning">Nháp</span>${st.hen ? ` ${henBadge(st.hen)}` : ''}` : '<span class="badge badge--success">Đã đăng</span>';
    drawHen();
    $('#ed-dirty').textContent = dirty() ? (st.restoredFrom ? `Đang dùng bản cũ ${st.restoredFrom.slice(0, 7)}, chưa lưu` : 'Có thay đổi chưa lưu') : '';
    const s = effSlug();
    $('#ed-slug').innerHTML = isNew()
      ? `Đường dẫn: <code>/blog/${esc(s || '…')}</code> <button class="btn btn--ghost btn--sm" type="button" id="ed-slug-edit">Đổi</button>`
      : `Đường dẫn: <a href="/blog/${esc(st.slug)}" target="_blank" rel="noopener"><code>/blog/${esc(st.slug)}</code></a>${st.post.draft ? ' <span class="ad-muted">(chưa lên web)</span>' : ''}`;
    $('#ed-slug-edit')?.addEventListener('click', () => {
      const v = prompt('Đường dẫn bài (chữ thường không dấu, số, gạch ngang):', s);
      if (v != null) { st.newSlug = slugify(v); drawHead(); }
    });
    const pub = !isNew() && !st.post.draft;
    const blocked = !!(result?.errors.length);
    $('#ed-actions').innerHTML = `
      ${isNew() ? '' : '<button class="btn btn--ghost btn--sm ad-del" type="button" data-act="delete">Xoá bài</button><button class="btn btn--secondary btn--sm" type="button" data-act="history">Lịch sử</button>'}
      ${pub ? '<button class="btn btn--secondary btn--sm" type="button" data-act="hide">Ẩn bài</button>' : '<button class="btn btn--secondary btn--sm" type="button" data-act="draft">Lưu nháp</button>'}
      ${pub ? '' : `<button class="btn btn--secondary btn--sm" type="button" data-act="schedule"${blocked ? ' aria-disabled="true" title="Sửa lỗi ở khung Kiểm tra trước"' : ''}>${st.hen ? 'Đổi giờ hẹn' : 'Hẹn giờ đăng'}</button>`}
      <button class="btn btn--primary btn--sm" type="button" data-act="publish"${blocked ? ' aria-disabled="true" title="Sửa lỗi ở khung Kiểm tra trước"' : ''}>${pub ? 'Cập nhật' : 'Đăng bài'}</button>`;
  }
  $('#ed-actions').addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'history') openHistory();
    else if (a === 'schedule') scheduleDialog();
    else if (a === 'delete') removePost();
    else if (a) save(a);
  });

  // ----- Lưu -----
  async function save(action, { quiet = false } = {}) {
    if (st.busy) return false;
    if (action === 'publish' && result.errors.length) { toast('Bài còn lỗi, xem khung Kiểm tra bên phải.', 'danger'); return false; }
    if (action === 'draft' && !st.post.title.trim()) { toast('Cần có tiêu đề trước khi lưu.', 'danger'); title.focus(); return false; }
    if (action === 'hide' && !confirm('Ẩn bài này khỏi web? Bài chuyển về nháp, vẫn sửa và đăng lại được.')) return false;
    if (action === 'publish' && (isNew() || st.post.draft) && !confirm(`Đăng bài lên web ngay?${st.hen ? ' Lịch hẹn giờ sẽ bị bỏ.' : ''} Web cập nhật sau khoảng 1–2 phút.`)) return false;
    let ok = false;
    st.busy = true;
    main.querySelectorAll('[data-act]').forEach((b) => b.setAttribute('aria-busy', 'true'));
    try {
      const r = await api('post', { method: 'PUT', body: { slug: st.slug, newSlug: st.newSlug, sha: st.sha, action, post: st.post, restoredFrom: st.restoredFrom } });
      const was = st.slug;
      st.slug = r.slug; st.sha = r.sha; st.post = { ...EMPTY, ...r.post }; st.restoredFrom = null; st.newSlug = undefined;
      drawImages();
      st.saved = snapshot();
      if (action === 'publish') st.hen = null;
      if (!quiet) toast({ draft: 'Đã lưu nháp.', publish: 'Đã lưu. Web cập nhật sau khoảng 1–2 phút.', hide: 'Đã ẩn bài, bài chuyển về nháp.' }[action], 'success');
      if (!was) { history.replaceState(null, '', `#/bai/${r.slug}`); }
      fillForm(); update();
      ok = true;
    } catch (e) {
      if (e.data?.errors) { st.serverErrors = e.data.errors; drawCheck(); }
      toast(e.message, 'danger');
    } finally {
      st.busy = false;
      main.querySelectorAll('[data-act]').forEach((b) => b.removeAttribute('aria-busy'));
    }
    return ok;
  }

  // ----- Hẹn giờ đăng (bài nháp) -----
  function drawHen() {
    const box = $('#ed-hen');
    if (!box) return;
    box.hidden = !st.hen || !st.post.draft;
    if (box.hidden) return;
    box.innerHTML = `<h2 class="ad-card__t">Hẹn giờ đăng</h2>
      ${st.hen.error
    ? `<p class="ad-bad">Tới giờ hẹn nhưng chưa đăng được: ${esc(st.hen.error)}</p><p class="ad-muted">Sửa bài rồi hẹn lại giờ khác.</p>`
    : `<p><b>${esc(when(st.hen.at))}</b> <span class="ad-muted">(${esc(untilText(st.hen.at))})</span></p><p class="ad-muted">Đến giờ, bài tự đăng lên web (chậm nhất 5 phút), web cập nhật thêm 1–2 phút. Sửa bài thì nhớ <b>Lưu nháp</b>: lúc đăng sẽ lấy bản nháp đã lưu.</p>`}
      <button class="btn btn--ghost btn--sm" type="button" data-unhen>Huỷ hẹn giờ</button>`;
    box.querySelector('[data-unhen]').addEventListener('click', async (e) => {
      if (!confirm('Huỷ hẹn giờ? Bài vẫn là nháp.')) return;
      e.target.setAttribute('aria-busy', 'true');
      try { await api('schedule/cancel', { method: 'POST', body: { slug: st.slug } }); st.hen = null; drawHead(); toast('Đã huỷ hẹn giờ.', 'success'); } catch (err) { toast(err.message, 'danger'); e.target.removeAttribute('aria-busy'); }
    });
  }
  function scheduleDialog() {
    if (result.errors.length) { toast('Bài còn lỗi, xem khung Kiểm tra bên phải. Sửa xong mới hẹn giờ được.', 'danger'); return; }
    const d = openDialog(`
      <div class="ad-dlg__head"><h2>Hẹn giờ đăng bài</h2><button class="ad-x" type="button" data-close aria-label="Đóng">×</button></div>
      <p class="ad-dlg__lead"><b>${esc(st.post.title.trim() || 'Bài mới')}</b></p>
      <label class="ad-lbl ad-lbl--plain" for="hen-at">Ngày giờ đăng (giờ Việt Nam)</label>
      <input class="ad-input" id="hen-at" type="datetime-local" step="300" min="${henMin()}" value="${esc(st.hen?.at || henDefault())}">
      <div class="ad-chips" role="group" aria-label="Chọn nhanh">${henQuick().map((q) => `<button class="chip" type="button" data-at="${q.at}">${q.label}</button>`).join('')}</div>
      <ul class="ad-list">
        <li>${dirty() || isNew() ? 'Bài sẽ được <b>lưu nháp</b> trước, rồi hẹn giờ.' : 'Đến giờ, bản nháp đã lưu sẽ được đăng.'}</li>
        <li>Đăng chậm nhất 5 phút sau giờ hẹn; web cập nhật thêm 1–2 phút.</li>
        <li>Đổi ý: bấm <b>Huỷ hẹn giờ</b>, hoặc <b>Đăng bài</b> để đăng ngay.</li>
      </ul>
      <p class="ad-bad" data-err hidden></p>
      <div class="ad-dlg__foot">
        <button class="btn btn--secondary btn--sm" type="button" data-close>Huỷ</button>
        <button class="btn btn--primary btn--sm" type="button" data-go>Hẹn giờ</button>
      </div>`);
    const input = d.querySelector('#hen-at'), go = d.querySelector('[data-go]'), err = d.querySelector('[data-err]');
    d.querySelectorAll('[data-at]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.at; }));
    go.addEventListener('click', async () => {
      err.hidden = true;
      const at = input.value.slice(0, 16);
      if (!at) { err.textContent = 'Chọn ngày giờ đăng.'; err.hidden = false; return; }
      go.setAttribute('aria-busy', 'true'); go.disabled = true;
      try {
        if ((dirty() || isNew()) && !(await save('draft', { quiet: true }))) throw new Error('Chưa lưu được bản nháp, chưa hẹn giờ.');
        const r = await api('schedule', { method: 'POST', body: { slug: st.slug, at } });
        st.hen = r.items[st.slug];
        drawHead();
        d.close();
        toast(`Đã hẹn đăng lúc ${when(at)}.`, 'success');
      } catch (e) {
        err.innerHTML = esc(e.message) + (e.data?.errors ? `<br>${e.data.errors.map(esc).join('<br>')}` : '');
        err.hidden = false;
        go.removeAttribute('aria-busy'); go.disabled = false;
      }
    });
    input.focus();
  }
  main.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(!isNew() && !st.post.draft ? 'publish' : 'draft'); }
  });

  // ----- Tab soạn / xem trước -----
  const setTab = (t) => {
    const prev = st.tab;
    st.tab = t;
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    // Từ tab Mã quay lại Soạn: dựng lại khung soạn từ Markdown vừa sửa
    if (t === 'write' && prev === 'md') drawRte();
    rte.hidden = t !== 'write'; body.hidden = t !== 'md'; $('#ed-tools').hidden = t !== 'write'; $('#ed-preview').hidden = t !== 'preview';
    if (t === 'md') body.value = st.post.body;
    if (t === 'preview') drawPreview();
  };
  main.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  function previewHtml(r, p) {
    const t = m.tools[r.front.tool];
    return `<article class="bl-art ad-art">
      <header class="bn-art__head">
        <h1 class="bl-art__title">${esc(r.front.title || 'Chưa có tiêu đề')}</h1>
        <p class="bn-by"><b>Admin</b> · <time>${esc(when(p.updated || p.date || vnNow()))}</time></p>
        <p class="bn-art__sapo">${esc(r.front.summary || r.front.description)}</p>
      </header>
      <div class="post__body">${r.html}</div>
      ${String(p.trai_nghiem || '').trim() ? `<aside class="bn-exp"><b>Trải nghiệm của mình</b><p>${esc(fillSafe(p.trai_nghiem.trim(), m.numbers))}</p></aside>` : ''}
      ${t ? `<div class="bn-cta"><span><small>Tự tính với số của bạn</small><b>${esc(t)}</b></span><span class="btn btn--primary">Mở công cụ</span></div>` : ''}
      ${r.front.faq.length ? `<section class="bl-faq"><h2 class="t-h2">Câu hỏi thường gặp</h2><div class="accordion">${r.front.faq.map((f) => `<details class="accordion__item" open><summary>${esc(f.q)}</summary><div class="accordion__body"><p>${esc(f.a)}</p></div></details>`).join('')}</div></section>` : ''}
    </article>`;
  }
  function drawPreview() {
    $('#ed-preview').innerHTML = previewHtml(result, st.post);
    $('#ed-preview').querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', '-1'));
    localImages($('#ed-preview'));
  }
  // Ảnh vừa tải lên chưa có trên web (đợi dựng lại): xem trước bằng bản trong máy
  const localImages = (root) => root.querySelectorAll('img').forEach((img) => {
    const f = img.getAttribute('src').split('/').pop();
    if (st.local[f]) { img.src = st.local[f]; img.closest('picture')?.querySelectorAll('source').forEach((x) => x.remove()); }
  });

  // ----- Khung soạn trực quan -----
  const imgSrc = (n) => {
    const it = st.images?.items?.[n - 1];
    return it ? (st.local[it.file] || `/img/blog/${st.slug}/${it.file}`) : '';
  };
  function drawRte() {
    rte.innerHTML = toHtml(st.post.body, { imgSrc, numbers: m.numbers });
    rte.classList.toggle('is-empty', !st.post.body.trim());
  }
  const syncRte = () => {
    st.post.body = toMd(rte);
    rte.classList.toggle('is-empty', !st.post.body.trim() && !rte.querySelector('img, table, li'));
    changed();
  };
  rte.addEventListener('input', syncRte);
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { /* trình duyệt cũ */ }

  // Vị trí con trỏ trong khung soạn: giữ lại để chèn ô số, ảnh sau khi bấm nút / mở hộp thoại
  let range = null;
  const inRte = (n) => n && (n === rte || rte.contains(n));
  document.addEventListener('selectionchange', () => {
    const sel = getSelection();
    if (!sel.rangeCount || !inRte(sel.anchorNode)) return;
    range = sel.getRangeAt(0).cloneRange();
    drawToolState();
  });
  const restore = () => {
    rte.focus();
    if (!range || !inRte(range.startContainer)) { range = document.createRange(); range.selectNodeContents(rte); range.collapse(false); }
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
  };
  const insertHtml = (html) => { restore(); document.execCommand('insertHTML', false, html); syncRte(); };
  const here = (sel) => { const n = range?.startContainer; return (n?.nodeType === 1 ? n : n?.parentElement)?.closest(sel); };
  function drawToolState() {
    const h = here('h2, h3, h1, h4');
    $('#ed-fmt').value = h ? (h.tagName === 'H3' || h.tagName === 'H4' ? 'h3' : 'h2') : 'p';
    $('#ed-tbl').hidden = !(here('td, th') && inRte(here('td, th')));
  }

  const escAttr = (s) => esc(s).replace(/"/g, '&quot;');
  function addLink() {
    const sel = getSelection();
    const text = sel.rangeCount && inRte(sel.anchorNode) ? sel.toString() : '';
    const url = prompt('Link tới đâu? Trang trong web bắt đầu bằng / (ví dụ /chi-phi-nuoi-xe), trang ngoài bắt đầu bằng https://', here('a')?.getAttribute('href') || '/');
    if (!url || !url.trim()) return;
    const u = url.trim();
    if (!/^(\/|https:\/\/)/.test(u)) { toast('Link phải bắt đầu bằng / hoặc https://', 'danger'); return; }
    restore();
    if (text) document.execCommand('createLink', false, u);
    else {
      const t = prompt('Chữ hiện ra cho link:', '');
      if (!t) return;
      document.execCommand('insertHTML', false, `<a href="${escAttr(u)}">${esc(t)}</a>`);
    }
    syncRte();
  }
  const emptyRow = (n, cell = 'td') => `<tr>${`<${cell}><br></${cell}>`.repeat(n)}</tr>`;
  function tableOp(op) {
    const c = here('td, th'); if (!c) return;
    const tr = c.closest('tr'), tbl = c.closest('table');
    const idx = [...tr.children].indexOf(c);
    const rows = [...tbl.querySelectorAll('tr')];
    if (op === 'row') {
      const r = document.createElement('tbody'); r.innerHTML = emptyRow(tr.children.length);
      if (tr.parentElement.tagName === 'THEAD') (tbl.tBodies[0] || tbl.appendChild(document.createElement('tbody'))).prepend(r.firstChild);
      else tr.after(r.firstChild);
    } else if (op === 'col') {
      for (const r of rows) { const ref = r.children[idx]; const x = document.createElement(ref?.tagName === 'TH' ? 'th' : 'td'); x.innerHTML = '<br>'; (ref ? ref.after(x) : r.append(x)); }
    } else if (op === 'rmrow') {
      if (rows.length <= 2 || tr.parentElement.tagName === 'THEAD') { if (confirm('Xoá cả bảng?')) tbl.remove(); } else tr.remove();
    } else if (op === 'rmcol') {
      if (tr.children.length <= 1) { if (confirm('Xoá cả bảng?')) tbl.remove(); } else for (const r of rows) r.children[idx]?.remove();
    }
    syncRte(); drawToolState();
  }
  const CMD = {
    bold: () => document.execCommand('bold'),
    italic: () => document.execCommand('italic'),
    unlink: () => document.execCommand('unlink'),
    ul: () => document.execCommand('insertUnorderedList'),
    ol: () => document.execCommand('insertOrderedList'),
    quote: () => (here('blockquote') ? document.execCommand('outdent') : document.execCommand('formatBlock', false, '<blockquote>')),
    table: () => document.execCommand('insertHTML', false, `<table><thead>${emptyRow(2, 'th').replace('<th><br></th><th><br></th>', '<th>Cột 1</th><th>Cột 2</th>')}</thead><tbody>${emptyRow(2)}${emptyRow(2)}</tbody></table><p><br></p>`),
    undo: () => document.execCommand('undo'),
    redo: () => document.execCommand('redo'),
  };
  // Bấm nút không làm mất chỗ con trỏ trong khung soạn
  $('#ed-tools').addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  $('#ed-tools').addEventListener('click', (e) => {
    const k = e.target.closest('[data-cmd]')?.dataset.cmd;
    if (!k) return;
    if (k === 'num') { openNumbers(); return; }
    if (k === 'link') { addLink(); return; }
    if (['row', 'col', 'rmrow', 'rmcol'].includes(k)) { tableOp(k); return; }
    restore();
    CMD[k]();
    syncRte();
  });
  $('#ed-fmt').addEventListener('change', (e) => { restore(); document.execCommand('formatBlock', false, `<${e.target.value}>`); syncRte(); });
  rte.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); addLink(); }
  });
  // Dán: giữ mục, đậm, nghiêng, link, danh sách, bảng; bỏ màu, cỡ chữ, ảnh. Chữ thường (kể cả Markdown) thì dựng thành đoạn.
  rte.addEventListener('paste', (e) => {
    const html = e.clipboardData.getData('text/html'), text = e.clipboardData.getData('text/plain');
    if (!html && !text) return;
    e.preventDefault();
    document.execCommand('insertHTML', false, html ? cleanPaste(html) : toHtml(text, { imgSrc, numbers: m.numbers }));
    syncRte();
  });
  // Kéo thả tệp ảnh vào bài: dùng nút "Tải ảnh lên" (ảnh cần alt, được nén và đặt tên đúng)
  rte.addEventListener('drop', (e) => { if (e.dataTransfer?.files?.length) { e.preventDefault(); toast('Thêm ảnh bằng nút “+ Tải ảnh lên” ở khung Ảnh minh hoạ, rồi bấm “Chèn vào bài”.', 'info'); } });
  // Tab Mã: sửa thẳng Markdown
  body.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'i')) {
      e.preventDefault();
      const mk = e.key === 'b' ? '**' : '*';
      const { selectionStart: a, selectionEnd: b2, value: v } = body;
      body.setRangeText(`${mk}${v.slice(a, b2) || 'chữ'}${mk}`, a, b2, 'select');
      st.post.body = body.value; changed();
    }
  });

  // ----- Chèn ô số -----
  const dlg = $('#ed-num');
  const general = m.groups.flatMap((g) => g.rows.map((r) => ({ ...r, group: g.name })));
  const drawNums = () => {
    const q = $('#num-q').value.trim().toLowerCase();
    const car = $('#num-car').value;
    const rows = car ? m.carKeys.map(({ k, note }) => ({ key: `${car}.${k}`, note, group: carName(car) })) : general;
    const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase();
    const list = rows.filter((r) => r.key in m.numbers && (!q || fold(`${r.key} ${r.note} ${r.group}`).includes(fold(q))));
    let g = '';
    $('#num-list').innerHTML = list.map((r) => {
      const head = r.group !== g ? `<p class="ad-dlg__g">${esc((g = r.group))}</p>` : '';
      return `${head}<button type="button" class="ad-num" data-key="${esc(r.key)}"><code>{{${esc(r.key)}}}</code><span>${esc(r.note)}</span><b>${esc(m.numbers[r.key])}</b></button>`;
    }).join('') || '<p class="ad-muted">Không có ô số khớp.</p>';
  };
  function openNumbers() { drawNums(); dlg.showModal(); $('#num-q').focus(); }
  $('#num-q').addEventListener('input', drawNums);
  $('#num-car').addEventListener('change', drawNums);
  $('#num-list').addEventListener('click', (e) => {
    const k = e.target.closest('[data-key]')?.dataset.key;
    if (!k) return;
    dlg.close();
    const el = st.lastField || rte;
    if (el === rte) {
      // Chèn thẳng vào vị trí con trỏ (insertHTML hay đẩy ô không sửa được ra ngoài đoạn)
      restore();
      const c = chip(document, k, m.numbers), sp = document.createTextNode('\u00a0');
      range.deleteContents(); range.insertNode(sp); range.insertNode(c);
      range.setStartAfter(sp); range.collapse(true);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
      syncRte();
      return;
    }
    el.focus();
    el.setRangeText(`{{${k}}}`, el.selectionStart, el.selectionEnd, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  main.querySelectorAll('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

  // ----- Ảnh minh hoạ -----
  function drawImages() {
    const anh = st.post.anh || [];
    const items = st.images?.items || [];
    const ready = anh.length === items.length;
    const commons = anh.some((a) => a.from === 'commons');
    const src = (it) => (it && (st.local[it.file] || `/img/blog/${st.slug}/${it.file}`));
    $('#ed-img').innerHTML = `
      <div class="ad-card__row"><h2 class="ad-card__t">Ảnh minh hoạ <span class="ad-count">${anh.length}/${IMG.max}</span></h2>
        ${isNew() ? '' : `<button class="btn btn--ghost btn--sm" type="button" data-img="up"${anh.length >= IMG.max || !ready ? ' disabled' : ''}>+ Tải ảnh lên</button>`}</div>
      ${isNew() ? '<p class="ad-muted">Lưu nháp trước rồi thêm ảnh.</p>' : ''}
      ${!isNew() && !ready ? `<div class="alert alert--warning ad-img-warn"><p>Bài ghi ${anh.length} ảnh nhưng mới có tệp cho ${items.length} ảnh (ảnh Wikimedia chưa tải). Bấm “Lấy ảnh Wikimedia”, đợi 2–3 phút rồi tải lại trang.</p></div>` : ''}
      <ol class="ad-imgs">${anh.map((a, i) => {
        const it = ready ? items[i] : null;
        return `<li class="ad-img">
          ${it ? `<img src="${esc(src(it))}" alt="" loading="lazy" width="96" height="64">` : '<span class="ad-img__none">Chưa có tệp</span>'}
          <div class="ad-img__t"><b>Ảnh ${i + 1}${i === 0 ? ' · thumbnail' : ''}</b>
            <span class="badge badge--${a.from === 'tai-len' ? 'primary' : 'neutral'}">${a.from === 'tai-len' ? 'Tải lên' : 'Wikimedia'}</span>
            <small title="${esc(a.alt)}">${esc(a.alt)}</small>
            ${it?.credit ? `<small class="ad-img__cr">${esc(it.credit)}</small>` : ''}
            <span class="ad-img__act">${i > 0 ? `<button type="button" data-img="ins" data-n="${i + 1}" title="Chèn ảnh vào chỗ con trỏ trong bài">Chèn vào bài</button>` : '<span class="ad-muted">Chỉ hiện ở danh sách blog và khi chia sẻ link</span>'}
              ${ready ? `<button type="button" class="ad-img__rm" data-img="rm" data-n="${i + 1}">Xoá</button>` : ''}</span>
          </div></li>`;
      }).join('')}</ol>
      ${!isNew() && !anh.length ? '<p class="ad-muted">Chưa có ảnh. Ảnh 1 là thumbnail (danh sách blog, chia sẻ link), không hiện trong bài; ảnh 2, 3 chèn vào các mục ##.</p>' : ''}
      ${!isNew() && commons ? '<button class="btn btn--secondary btn--sm ad-img-wm" type="button" data-img="wm" title="Chạy việc “Ảnh bài viết” trên GitHub cho bài này">Lấy ảnh Wikimedia</button>' : ''}`;
  }
  $('#ed-img').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-img]');
    if (!b || b.disabled) return;
    const k = b.dataset.img, n = Number(b.dataset.n);
    if (k === 'up') {
      uploadDialog({ slug: st.slug, sha: () => st.sha, n: st.post.anh.length, onDone: (r, local) => { Object.assign(st.local, local); applyImages(r, null); } });
    } else if (k === 'ins') {
      const a = st.post.anh[n - 1];
      setTab('write');
      insertHtml(`<p><img data-anh="${n}" src="${escAttr(imgSrc(n))}" alt="${escAttr(a.alt)}"></p><p><br></p>`);
    } else if (k === 'rm') {
      if (!confirm(`Xoá ảnh ${n} khỏi bài? Tệp ảnh bị xoá, các dòng ![…](anh-${n}) trong bài cũng bỏ đi.${n === 1 ? ' Ảnh 2 (nếu có) thành thumbnail.' : ''}`)) return;
      b.setAttribute('aria-busy', 'true');
      try {
        const r = await api('image/remove', { method: 'POST', body: { slug: st.slug, sha: st.sha, n } });
        applyImages(r, n);
        toast(`Đã xoá ảnh ${n}.`, 'success');
      } catch (err) { toast(err.message, 'danger'); b.removeAttribute('aria-busy'); }
    } else if (k === 'wm') {
      b.setAttribute('aria-busy', 'true');
      try {
        await api('run', { method: 'POST', body: { file: 'anh-bai.yml', inputs: { slug: st.slug } } });
        toast('Đã gửi lệnh tải ảnh Wikimedia. Đợi 2–3 phút rồi tải lại trang.', 'success');
      } catch (err) { toast(err.message, 'danger'); }
      b.removeAttribute('aria-busy');
    }
  });
  // Ghi ảnh xong: máy chủ đã đổi phần anh: (và bỏ dòng ảnh đã xoá). Giữ nguyên chữ đang soạn chưa lưu.
  function applyImages(r, removed) {
    st.sha = r.sha;
    st.images = r.images;
    st.post.anh = r.post.anh;
    if (removed) {
      st.post.body = dropImageRef(st.post.body, removed); body.value = st.post.body; drawRte();
      const saved = JSON.parse(st.saved); saved[7] = dropImageRef(saved[7], removed); st.saved = JSON.stringify(saved);
    }
    drawImages(); update();
  }

  // ----- Xoá bài -----
  async function removePost() {
    if (dirty() && !confirm('Bài có thay đổi chưa lưu, xoá bài sẽ bỏ luôn. Tiếp tục?')) return;
    if (await deletePost({ slug: st.slug, title: st.post.title || st.slug, sha: st.sha, draft: st.post.draft })) {
      setGuard(null); location.hash = '#/bai';
    }
  }

  // ----- Lịch sử, khôi phục -----
  const hist = $('#ed-hist');
  async function openHistory() {
    hist.showModal();
    $('#hist-list').innerHTML = '<li class="ad-muted">Đang tải…</li>';
    try {
      const { versions } = await api(`history?slug=${encodeURIComponent(st.slug)}`);
      $('#hist-list').innerHTML = versions.map((v, i) => `<li><button type="button" data-ver="${esc(v.sha)}"><b>${esc(v.message)}</b><small>${esc(v.author)} · ${esc(when(v.at))}${i === 0 ? ' · bản hiện tại' : ''}</small></button></li>`).join('');
    } catch (e) { $('#hist-list').innerHTML = `<li>${errorBox(e)}</li>`; }
  }
  $('#hist-list').addEventListener('click', async (e) => {
    const sha = e.target.closest('[data-ver]')?.dataset.ver;
    if (!sha) return;
    $('#hist-list').querySelectorAll('[data-ver]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.ver === sha)));
    $('#hist-view').innerHTML = '<p class="ad-muted">Đang tải…</p>';
    try {
      const v = await api(`post?slug=${encodeURIComponent(st.slug)}&ref=${sha}`);
      const p = { ...EMPTY, ...v.post };
      $('#hist-view').innerHTML = `<div class="ad-hist__bar"><span>Bản <code>${sha.slice(0, 7)}</code> · ${esc(ago(p.updated || p.date))}</span><button class="btn btn--primary btn--sm" type="button" data-restore>Khôi phục bản này</button></div><div class="ad-preview">${previewHtml(check(p, st.slug, m, { publish: false, manifest: v.images }), p)}</div>`;
      $('#hist-view [data-restore]').addEventListener('click', () => {
        st.post = { ...st.post, ...p, anh: st.post.anh, draft: st.post.draft, date: st.post.date, updated: st.post.updated, reviewed: st.post.reviewed };
        st.restoredFrom = sha;
        fillForm(); update(); hist.close();
        toast('Đã đưa bản cũ vào trình soạn. Bấm Lưu để ghi lại thành bản mới.', 'info');
      });
    } catch (err) { $('#hist-view').innerHTML = errorBox(err); }
  });

  fillForm();
  setTab('write');
  update();
  drawImages();
  if (isNew()) title.focus();
}
