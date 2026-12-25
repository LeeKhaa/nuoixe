// Khung "Hỏi trợ lý": phần chạy vẫn là public/js/chat.js (chuyển sang React ở bước sau)
import { asset } from '../../lib/asset';
const SUGGEST = ['Vision đi 25 km/ngày tốn bao nhiêu xăng?', 'Toyota Vios lăn bánh bao nhiêu?', 'Trả góp 0% có thật 0% không?'];

export function ChatWidget({ turnstile }: { turnstile?: string | null }) {
  return <>
    <button className="chat-launcher" type="button" id="chat-open" aria-controls="chat-panel" aria-expanded="false">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
      <span>Hỏi trợ lý</span>
    </button>
    <section className="chat-panel" id="chat-panel" aria-label="Trợ lý Cẩm Nang Xe Việt" hidden data-turnstile={turnstile || ''}>
      <div className="chat-panel__head">
        <div><p className="chat-panel__title">Trợ lý Cẩm Nang Xe Việt</p><p className="chat-panel__sub">Hỏi về tiền xăng, trả góp, mẫu xe</p></div>
        <button className="chat-panel__close" type="button" id="chat-close" aria-label="Đóng trợ lý"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
      </div>
      <div className="chat-panel__log" id="chat-log" aria-live="polite">
        <div className="msg msg--bot"><p>Chào bạn! Mình tính giúp tiền xăng, tiền trả góp, lãi suất thật hoặc so 2 mẫu xe. Mọi con số đều tính bằng công cụ của Cẩm Nang Xe Việt.</p></div>
      </div>
      <div className="chat-panel__suggest" id="chat-suggest"><div className="chips">
        {SUGGEST.map((q) => <button className="chip chip--suggest" type="button" key={q}>{q}</button>)}
      </div></div>
      <form className="chat-panel__form" id="chat-form">
        <label className="visually-hidden" htmlFor="chat-input">Câu hỏi</label>
        <input className="chat-panel__input" id="chat-input" maxLength={500} autoComplete="off" placeholder="Hỏi về xe, tiền xăng, trả góp, mức phạt…" />
        <button className="btn btn--primary" type="submit" aria-label="Gửi"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg></button>
      </form>
      <div id="chat-turnstile" />
    </section>
    <script type="module" src={asset('/js/chat.js')} />
  </>;
}
