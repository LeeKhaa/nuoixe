// Ảnh bài viết trong trình soạn: tải ảnh từ máy (cắt 3:2, thu về rộng ≤ 1200px, làm bản WebP), xoá ảnh, lấy ảnh Wikimedia.
// Cắt ảnh làm ngay trong trình duyệt (canvas), máy chủ chỉ kiểm tra rồi ghi lên GitHub.
import { api, esc, toast, openDialog } from './app.js';

export const RULES = { max: 4, alt: [15, 125], minWidth: 800, width: 1200, ratio: 3 / 2, webp: [480, 800, 1200], maxBytes: 1.5e6 };

const b64 = (dataUrl) => dataUrl.slice(dataUrl.indexOf(',') + 1);
const size = (dataUrl) => Math.floor(b64(dataUrl).length * 3 / 4);

// Đọc ảnh, cắt 3:2 (giữ phần trên / giữa / dưới), trả JPEG + WebP dạng base64
export async function prepare(file, pos = 'center') {
  if (!/^image\//.test(file.type)) throw new Error('Tệp này không phải ảnh.');
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Không đọc được ảnh này (thử ảnh JPG hoặc PNG).'); });
  let sw = bmp.width, sh = bmp.height, sx = 0, sy = 0;
  if (sw / sh > RULES.ratio) { sw = Math.round(sh * RULES.ratio); sx = Math.round((bmp.width - sw) / 2); }
  else { sh = Math.round(sw / RULES.ratio); sy = pos === 'top' ? 0 : pos === 'bottom' ? bmp.height - sh : Math.round((bmp.height - sh) / 2); }
  const w = Math.min(RULES.width, sw), h = Math.round(w / RULES.ratio);
  if (w < RULES.minWidth) throw new Error(`Ảnh nhỏ quá: sau khi cắt 3:2 chỉ rộng ${w}px, cần ít nhất ${RULES.minWidth}px.`);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);
  let q = 0.84, jpg = c.toDataURL('image/jpeg', q);
  while (size(jpg) > RULES.maxBytes && q > 0.5) { q -= 0.08; jpg = c.toDataURL('image/jpeg', q); }
  const webp = {};
  for (const ww of RULES.webp.filter((v) => v <= w)) {
    const s = document.createElement('canvas');
    s.width = ww; s.height = Math.round(ww / RULES.ratio);
    const sx2 = s.getContext('2d');
    sx2.imageSmoothingQuality = 'high';
    sx2.drawImage(c, 0, 0, s.width, s.height);
    const url = s.toDataURL('image/webp', 0.78);
    if (url.startsWith('data:image/webp')) webp[ww] = b64(url); // trình duyệt không làm được WebP thì bỏ, web dùng bản JPEG
  }
  return { preview: jpg, width: w, height: h, image: { jpg: b64(jpg), webp }, bytes: size(jpg), original: `${bmp.width}×${bmp.height}` };
}

// Hộp tải ảnh lên. onDone(result) khi đã ghi xong.
export function uploadDialog({ slug, sha, n, onDone }) {
  const d = openDialog(`
    <div class="ad-dlg__head"><h2>Tải ảnh lên · ảnh ${n + 1}${n === 0 ? ' (ảnh đầu bài)' : ''}</h2><button class="ad-x" type="button" data-close aria-label="Đóng">×</button></div>
    <p class="ad-muted">Ảnh tự cắt khung 3:2, thu về rộng 1200px và làm bản nhẹ cho điện thoại. Chỉ dùng ảnh tự chụp hoặc ảnh được phép dùng lại.</p>
    <div class="ad-up">
      <div class="ad-up__pic">
        <label class="ad-drop" id="up-drop"><input type="file" accept="image/jpeg,image/png,image/webp" id="up-file" hidden><span>Bấm để chọn ảnh<br><small>hoặc kéo thả ảnh vào đây · JPG, PNG, WebP · rộng ≥ 800px</small></span></label>
        <img id="up-img" alt="" hidden>
        <div class="ad-up__bar" id="up-bar" hidden>
          <div class="segmented ad-seg" role="radiogroup" aria-label="Giữ phần nào khi cắt">
            ${[['top', 'Giữ phần trên'], ['center', 'Giữa'], ['bottom', 'Phần dưới']].map(([k, t]) => `<button class="segmented__item" type="button" role="radio" data-pos="${k}" aria-checked="${k === 'center'}" aria-selected="${k === 'center'}">${t}</button>`).join('')}
          </div>
          <span class="ad-muted" id="up-info"></span>
          <button class="btn btn--ghost btn--sm" type="button" id="up-change">Chọn ảnh khác</button>
        </div>
      </div>
      <div class="ad-up__form">
        <label class="ad-lbl" for="up-alt">Mô tả ảnh (alt) <span class="ad-count" id="up-alt-c">0/${RULES.alt[1]}</span></label>
        <textarea class="ad-input" id="up-alt" rows="2" placeholder="Tả đúng nội dung ảnh, ví dụ: Người đổ xăng cho xe tay ga tại cây xăng"></textarea>
        <label class="ad-lbl" for="up-cap">Chú thích dưới ảnh <span class="ad-muted">không bắt buộc</span></label>
        <input class="ad-input" id="up-cap" placeholder="Ví dụ: Giá xăng điều chỉnh vào chiều thứ Năm hằng tuần">
        <fieldset class="ad-fs"><legend class="ad-lbl">Nguồn ảnh</legend>
          <label class="ad-radio"><input type="radio" name="up-src" value="own" checked> Ảnh tôi tự chụp / tự làm</label>
          <label class="ad-radio"><input type="radio" name="up-src" value="other"> Ảnh của người khác (được phép dùng)</label>
        </fieldset>
        <div id="up-own"><label class="ad-lbl" for="up-credit-own">Ghi công</label><input class="ad-input" id="up-credit-own" value="Ảnh: Cẩm Nang Xe Việt"></div>
        <div id="up-other" hidden>
          <label class="ad-lbl" for="up-credit">Tác giả / nguồn</label><input class="ad-input" id="up-credit" placeholder="Ví dụ: Ảnh: Nguyễn Văn A / Honda Việt Nam">
          <label class="ad-lbl" for="up-link">Link trang gốc của ảnh</label><input class="ad-input" id="up-link" type="url" placeholder="https://…">
          <label class="ad-lbl" for="up-lic">Giấy phép</label>
          <input class="ad-input" id="up-lic" list="up-lic-list" placeholder="Ví dụ: CC BY-SA 4.0"><datalist id="up-lic-list"><option value="CC0"><option value="CC BY 4.0"><option value="CC BY-SA 4.0"><option value="CC BY-SA 3.0"><option value="Ảnh báo chí của hãng"><option value="Tác giả cho phép"></datalist>
          <label class="ad-radio"><input type="checkbox" id="up-ok"> Tôi đã kiểm tra ảnh này được phép dùng trên web</label>
        </div>
        <ul class="ad-errs" id="up-errs"></ul>
      </div>
    </div>
    <div class="ad-dlg__foot">
      <button class="btn btn--secondary btn--sm" type="button" data-close>Huỷ</button>
      <button class="btn btn--primary btn--sm" type="button" id="up-go" disabled>Tải lên</button>
    </div>`, { wide: true });
  const $ = (s) => d.querySelector(s);
  let file = null, pos = 'center', prepared = null;
  const pick = () => $('#up-file').click();
  const load = async () => {
    if (!file) return;
    try {
      prepared = await prepare(file, pos);
      $('#up-img').src = prepared.preview; $('#up-img').hidden = false; $('#up-drop').hidden = true; $('#up-bar').hidden = false;
      $('#up-info').textContent = `Gốc ${prepared.original} → ${prepared.width}×${prepared.height} · ${Math.round(prepared.bytes / 1024)} KB${Object.keys(prepared.image.webp).length ? '' : ' · trình duyệt không làm được bản WebP'}`;
    } catch (e) { prepared = null; toast(e.message, 'danger'); }
    validate();
  };
  $('#up-file').addEventListener('change', (e) => { file = e.target.files[0] || null; load(); });
  $('#up-change').addEventListener('click', pick);
  $('#up-drop').addEventListener('dragover', (e) => { e.preventDefault(); });
  $('#up-drop').addEventListener('drop', (e) => { e.preventDefault(); file = e.dataTransfer.files[0] || null; load(); });
  d.querySelectorAll('[data-pos]').forEach((b) => b.addEventListener('click', () => {
    pos = b.dataset.pos;
    d.querySelectorAll('[data-pos]').forEach((x) => { x.setAttribute('aria-checked', String(x === b)); x.setAttribute('aria-selected', String(x === b)); });
    load();
  }));
  const src = () => d.querySelector('[name="up-src"]:checked').value;
  d.querySelectorAll('[name="up-src"]').forEach((r) => r.addEventListener('change', () => { $('#up-own').hidden = src() !== 'own'; $('#up-other').hidden = src() === 'own'; validate(); }));
  const form = () => {
    const own = src() === 'own';
    return {
      alt: $('#up-alt').value.trim(), chu_thich: $('#up-cap').value.trim(),
      credit: (own ? $('#up-credit-own') : $('#up-credit')).value.trim(),
      source: own ? '' : $('#up-link').value.trim(), license: own ? '' : $('#up-lic').value.trim(),
    };
  };
  function validate() {
    const f = form(), e = [];
    const own = src() === 'own';
    $('#up-alt-c').textContent = `${f.alt.length}/${RULES.alt[1]}`;
    $('#up-alt-c').classList.toggle('is-bad', f.alt.length > 0 && (f.alt.length < RULES.alt[0] || f.alt.length > RULES.alt[1]));
    if (!prepared) e.push('Chọn ảnh.');
    if (f.alt.length < RULES.alt[0] || f.alt.length > RULES.alt[1]) e.push(`Mô tả ảnh cần ${RULES.alt[0]}–${RULES.alt[1]} ký tự.`);
    if (!f.credit) e.push('Ghi công tác giả / nguồn.');
    if (!own) {
      if (!/^https:\/\//.test(f.source)) e.push('Link trang gốc của ảnh (https://…).');
      if (!f.license) e.push('Ghi giấy phép của ảnh.');
      if (!$('#up-ok').checked) e.push('Xác nhận ảnh được phép dùng.');
    }
    $('#up-errs').innerHTML = prepared || f.alt ? e.map((x) => `<li>${esc(x)}</li>`).join('') : '';
    $('#up-go').disabled = e.length > 0;
    return !e.length;
  }
  d.addEventListener('input', validate);
  d.addEventListener('change', validate);
  $('#up-go').addEventListener('click', async () => {
    if (!validate()) return;
    const go = $('#up-go');
    go.disabled = true; go.setAttribute('aria-busy', 'true'); go.textContent = 'Đang tải lên…';
    try {
      const r = await api('image', { method: 'POST', body: { slug, sha: sha(), image: prepared.image, ...form() } });
      const file = r.images.items[r.images.items.length - 1].file;
      d.close();
      onDone(r, { [file]: prepared.preview });
      toast('Đã thêm ảnh. Ảnh hiện trên web sau khi dựng xong (1–2 phút).', 'success');
    } catch (e) {
      go.disabled = false; go.removeAttribute('aria-busy'); go.textContent = 'Tải lên';
      $('#up-errs').innerHTML = (e.data?.errors || [e.message]).map((x) => `<li>${esc(x)}</li>`).join('');
    }
  });
  return d;
}
