// Ảnh bài viết: tải ảnh từ máy (cắt 3:2, thu về rộng ≤ 1200px, làm bản WebP). Cắt ngay trong trình duyệt (canvas),
// máy chủ chỉ kiểm tra rồi ghi lên GitHub.
import { useEffect, useState } from 'react';
import { api, toast } from '../lib';
import { Dialog, DlgHead, ErrList } from '../ui';

export const RULES = { max: 4, alt: [15, 125], minWidth: 800, width: 1200, ratio: 3 / 2, webp: [480, 800, 1200], maxBytes: 1.5e6 };
const b64 = (u: string) => u.slice(u.indexOf(',') + 1);
const size = (u: string) => Math.floor(b64(u).length * 3 / 4);
type Prepared = { preview: string; width: number; height: number; image: { jpg: string; webp: Record<number, string> }; bytes: number; original: string };

export async function prepare(file: File, pos = 'center'): Promise<Prepared> {
  if (!/^image\//.test(file.type)) throw new Error('Tệp này không phải ảnh.');
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Không đọc được ảnh này (thử ảnh JPG hoặc PNG).'); });
  let sw = bmp.width, sh = bmp.height, sx = 0, sy = 0;
  if (sw / sh > RULES.ratio) { sw = Math.round(sh * RULES.ratio); sx = Math.round((bmp.width - sw) / 2); }
  else { sh = Math.round(sw / RULES.ratio); sy = pos === 'top' ? 0 : pos === 'bottom' ? bmp.height - sh : Math.round((bmp.height - sh) / 2); }
  const w = Math.min(RULES.width, sw), h = Math.round(w / RULES.ratio);
  if (w < RULES.minWidth) throw new Error(`Ảnh nhỏ quá: sau khi cắt 3:2 chỉ rộng ${w}px, cần ít nhất ${RULES.minWidth}px.`);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);
  let q = 0.84, jpg = c.toDataURL('image/jpeg', q);
  while (size(jpg) > RULES.maxBytes && q > 0.5) { q -= 0.08; jpg = c.toDataURL('image/jpeg', q); }
  const webp: Record<number, string> = {};
  for (const ww of RULES.webp.filter((v) => v <= w)) {
    const s = document.createElement('canvas');
    s.width = ww; s.height = Math.round(ww / RULES.ratio);
    const sx2 = s.getContext('2d')!;
    sx2.imageSmoothingQuality = 'high';
    sx2.drawImage(c, 0, 0, s.width, s.height);
    const url = s.toDataURL('image/webp', 0.78);
    if (url.startsWith('data:image/webp')) webp[ww] = b64(url); // không làm được WebP thì web dùng bản JPEG
  }
  return { preview: jpg, width: w, height: h, image: { jpg: b64(jpg), webp }, bytes: size(jpg), original: `${bmp.width}×${bmp.height}` };
}

const LIC = ['CC0', 'CC BY 4.0', 'CC BY-SA 4.0', 'CC BY-SA 3.0', 'Ảnh báo chí của hãng', 'Tác giả cho phép'];

export function UploadDialog({ slug, sha, n, onDone, onClose }: { slug: string; sha: string; n: number; onDone: (r: any, local: Record<string, string>) => void; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [pos, setPos] = useState('center');
  const [prep, setPrep] = useState<Prepared | null>(null);
  const [f, setF] = useState({ alt: '', cap: '', own: true, creditOwn: 'Ảnh: Cẩm Nang Xe Việt', credit: '', link: '', lic: '', ok: false });
  const [busy, setBusy] = useState(false);
  const [serverErr, setServerErr] = useState<string[] | null>(null);
  useEffect(() => { if (file) prepare(file, pos).then(setPrep, (e) => { setPrep(null); toast(e.message, 'danger'); }); }, [file, pos]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setServerErr(null); setF({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }); };
  const body = {
    alt: f.alt.trim(), chu_thich: f.cap.trim(), credit: (f.own ? f.creditOwn : f.credit).trim(),
    source: f.own ? '' : f.link.trim(), license: f.own ? '' : f.lic.trim(),
  };
  const errs: string[] = [];
  if (!prep) errs.push('Chọn ảnh.');
  if (body.alt.length < RULES.alt[0] || body.alt.length > RULES.alt[1]) errs.push(`Mô tả ảnh cần ${RULES.alt[0]}–${RULES.alt[1]} ký tự.`);
  if (!body.credit) errs.push('Ghi công tác giả / nguồn.');
  if (!f.own) {
    if (!/^https:\/\//.test(body.source)) errs.push('Link trang gốc của ảnh (https://…).');
    if (!body.license) errs.push('Ghi giấy phép của ảnh.');
    if (!f.ok) errs.push('Xác nhận ảnh được phép dùng.');
  }
  const altBad = body.alt.length > 0 && (body.alt.length < RULES.alt[0] || body.alt.length > RULES.alt[1]);
  const pickFile = (fl?: FileList | null) => setFile(fl?.[0] || null);
  return <Dialog mid onClose={onClose} label="Tải ảnh lên">
    <DlgHead>Tải ảnh lên · ảnh {n + 1}{n === 0 ? ' (thumbnail)' : ''}</DlgHead>
    <p className="ad-muted">Ảnh tự cắt khung 3:2, thu về rộng 1200px và làm bản nhẹ cho điện thoại. Chỉ dùng ảnh tự chụp hoặc ảnh được phép dùng lại.</p>
    <div className="ad-up">
      <div className="ad-up__pic">
        <label className="ad-drop" hidden={!!prep} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files); }}>
          <input type="file" accept="image/jpeg,image/png,image/webp" id="up-file" hidden onChange={(e) => pickFile(e.target.files)} />
          <span>Bấm để chọn ảnh<br /><small>hoặc kéo thả ảnh vào đây · JPG, PNG, WebP · rộng ≥ 800px</small></span></label>
        {prep ? <><img src={prep.preview} alt="" />
          <div className="ad-up__bar">
            <div className="segmented ad-seg" role="radiogroup" aria-label="Giữ phần nào khi cắt">{[['top', 'Giữ phần trên'], ['center', 'Giữa'], ['bottom', 'Phần dưới']].map(([k, t]) =>
              <button key={k} className="segmented__item" type="button" role="radio" aria-checked={pos === k} aria-selected={pos === k} onClick={() => setPos(k)}>{t}</button>)}</div>
            <span className="ad-muted">Gốc {prep.original} → {prep.width}×{prep.height} · {Math.round(prep.bytes / 1024)} KB{Object.keys(prep.image.webp).length ? '' : ' · trình duyệt không làm được bản WebP'}</span>
            <button className="btn btn--ghost btn--sm" type="button" onClick={() => (document.getElementById('up-file') as HTMLInputElement).click()}>Chọn ảnh khác</button>
          </div></> : null}
      </div>
      <div className="ad-up__form">
        <label className="ad-lbl" htmlFor="up-alt">Mô tả ảnh (alt) <span className={`ad-count${altBad ? ' is-bad' : ''}`}>{body.alt.length}/{RULES.alt[1]}</span></label>
        <textarea className="ad-input" id="up-alt" rows={2} value={f.alt} onChange={set('alt')} placeholder="Tả đúng nội dung ảnh, ví dụ: Người đổ xăng cho xe tay ga tại cây xăng" />
        <label className="ad-lbl" htmlFor="up-cap">Chú thích dưới ảnh <span className="ad-muted">không bắt buộc</span></label>
        <input className="ad-input" id="up-cap" value={f.cap} onChange={set('cap')} placeholder="Ví dụ: Giá xăng điều chỉnh vào chiều thứ Năm hằng tuần" />
        <fieldset className="ad-fs"><legend className="ad-lbl">Nguồn ảnh</legend>
          <label className="ad-radio"><input type="radio" name="up-src" checked={f.own} onChange={() => setF({ ...f, own: true })} /> Ảnh tôi tự chụp / tự làm</label>
          <label className="ad-radio"><input type="radio" name="up-src" checked={!f.own} onChange={() => setF({ ...f, own: false })} /> Ảnh của người khác (được phép dùng)</label>
        </fieldset>
        {f.own ? <div><label className="ad-lbl" htmlFor="up-credit-own">Ghi công</label><input className="ad-input" id="up-credit-own" value={f.creditOwn} onChange={set('creditOwn')} /></div>
          : <div>
            <label className="ad-lbl" htmlFor="up-credit">Tác giả / nguồn</label><input className="ad-input" id="up-credit" value={f.credit} onChange={set('credit')} placeholder="Ví dụ: Ảnh: Nguyễn Văn A / Honda Việt Nam" />
            <label className="ad-lbl" htmlFor="up-link">Link trang gốc của ảnh</label><input className="ad-input" id="up-link" type="url" value={f.link} onChange={set('link')} placeholder="https://…" />
            <label className="ad-lbl" htmlFor="up-lic">Giấy phép</label>
            <input className="ad-input" id="up-lic" list="up-lic-list" value={f.lic} onChange={set('lic')} placeholder="Ví dụ: CC BY-SA 4.0" /><datalist id="up-lic-list">{LIC.map((l) => <option key={l} value={l} />)}</datalist>
            <label className="ad-radio"><input type="checkbox" checked={f.ok} onChange={set('ok')} /> Tôi đã kiểm tra ảnh này được phép dùng trên web</label>
          </div>}
        <ErrList list={serverErr || (prep || f.alt ? errs : [])} />
      </div>
    </div>
    <div className="ad-dlg__foot">
      <button className="btn btn--secondary btn--sm" type="button" data-close>Huỷ</button>
      <button className="btn btn--primary btn--sm" type="button" disabled={errs.length > 0 || busy} aria-busy={busy || undefined} onClick={async () => {
        setBusy(true);
        try {
          const r = await api('image', { method: 'POST', body: { slug, sha, image: prep!.image, ...body } });
          const fn = r.images.items[r.images.items.length - 1].file;
          onDone(r, { [fn]: prep!.preview });
          toast('Đã thêm ảnh. Ảnh hiện trên web sau khi dựng xong (1–2 phút).', 'success');
        } catch (e: any) { setBusy(false); setServerErr(e.data?.errors || [e.message]); }
      }}>{busy ? 'Đang tải lên…' : 'Tải lên'}</button>
    </div>
  </Dialog>;
}
