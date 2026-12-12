// Khung trợ lý: gửi câu hỏi tới /api/chat, hiện câu trả lời (chữ thường + link từ máy chủ, không chèn HTML từ AI).
const $ = (id) => document.getElementById(id);
const panel = $('chat-panel'), log = $('chat-log'), form = $('chat-form'), input = $('chat-input'), opener = $('chat-open');
const history = [];
let busy = false;
let turnstileId = null;

function setOpen(open) {
  panel.hidden = !open;
  opener.hidden = open;
  opener.setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('chat-open', open);
  fitViewport();
  if (open) { input.focus(); loadTurnstile(); } else opener.focus();
}

// Điện thoại: khung trợ lý theo đúng phần màn hình còn lại khi bàn phím mở
function fitViewport() {
  const vv = window.visualViewport;
  if (!vv || panel.hidden || !matchMedia('(max-width: 599px)').matches) { panel.style.removeProperty('--chat-vh'); panel.style.top = ''; return; }
  panel.style.setProperty('--chat-vh', `${vv.height}px`);
  panel.style.top = `${vv.offsetTop}px`;
}
window.visualViewport?.addEventListener('resize', fitViewport);
window.visualViewport?.addEventListener('scroll', fitViewport);

// Turnstile chỉ tải khi mở trợ lý và web đã có khóa
function loadTurnstile() {
  const key = panel.dataset.turnstile;
  if (!key || window.turnstile || document.getElementById('cf-ts')) return;
  window.nxTurnstileReady = () => { turnstileId = window.turnstile.render('#chat-turnstile', { sitekey: key, size: 'flexible', appearance: 'interaction-only' }); };
  const s = Object.assign(document.createElement('script'), { id: 'cf-ts', src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=nxTurnstileReady', async: true });
  document.head.append(s);
}

function bubble(role, text) {
  const div = document.createElement('div');
  div.className = `msg msg--${role === 'user' ? 'user' : 'bot'}`;
  const p = document.createElement('p');
  p.textContent = text;
  div.append(p);
  log.append(div);
  log.scrollTop = log.scrollHeight;
  return div;
}

function botAnswer(res, question) {
  const div = bubble('bot', res.answer);
  if (res.links?.length) {
    const p = document.createElement('p');
    res.links.forEach((l, i) => {
      if (!/^\/[^/]/.test(l.href)) return; // chỉ link nội bộ
      const a = Object.assign(document.createElement('a'), { href: l.href, textContent: `${l.label} →` });
      a.style.fontWeight = '600';
      if (i) p.append(' · ');
      p.append(a);
    });
    div.append(p);
  }
  if (res.id && (res.source === 'ai' || res.source === 'cache')) {
    const fb = document.createElement('span');
    fb.className = 'msg__cite';
    fb.append('Câu trả lời có ích không? ');
    for (const [vote, label, txt] of [['up', 'Có ích', '👍'], ['down', 'Không đúng', '👎']]) {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: txt, className: 'chat-vote' });
      b.setAttribute('aria-label', label);
      b.addEventListener('click', () => {
        fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: res.id, vote, q: question, a: res.answer }) }).catch(() => {});
        fb.textContent = vote === 'up' ? 'Cảm ơn bạn!' : 'Cảm ơn, chúng tôi sẽ xem lại câu này.';
        input.focus();
      });
      fb.append(b);
    }
    div.append(fb);
  }
}

async function send(question) {
  if (busy || !question.trim()) return;
  busy = true;
  $('chat-suggest').hidden = true;
  bubble('user', question);
  const typing = document.createElement('div');
  typing.className = 'msg msg--bot msg--typing';
  typing.setAttribute('aria-label', 'Đang trả lời');
  typing.innerHTML = '<span></span><span></span><span></span>';
  log.append(typing);
  log.scrollTop = log.scrollHeight;
  try {
    const token = turnstileId !== null ? window.turnstile.getResponse(turnstileId) : undefined;
    const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: question, history: history.slice(-4), turnstile: token }) });
    const res = await r.json().catch(() => ({}));
    typing.remove();
    if (!r.ok || !res.answer) {
      bubble('bot', res.error || 'Trợ lý đang nghỉ. Bạn vẫn dùng được các công cụ tính trên web.');
    } else {
      botAnswer(res, question);
      history.push({ role: 'user', content: question }, { role: 'assistant', content: res.answer });
    }
  } catch (e) {
    typing.remove();
    bubble('bot', 'Không kết nối được trợ lý. Kiểm tra mạng rồi thử lại; các công cụ tính vẫn dùng được.');
  } finally {
    busy = false;
    if (turnstileId !== null) window.turnstile.reset(turnstileId);
  }
}

opener.addEventListener('click', () => setOpen(true));
$('chat-close').addEventListener('click', () => setOpen(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) setOpen(false); });
form.addEventListener('submit', (e) => { e.preventDefault(); const q = input.value; input.value = ''; send(q); });
for (const chip of panel.querySelectorAll('.chip--suggest')) chip.addEventListener('click', () => send(chip.textContent));

// Điện thoại: nút trợ lý tạm ẩn khi đang cuộn xuống đọc hoặc đang nhập vào ô của công cụ (để không che chữ, ô nhập);
// cuộn lên, về đầu hoặc tới cuối trang thì hiện lại
const small = matchMedia('(max-width: 599px)');
let lastY = scrollY;
let ticking = false;
const away = (on) => opener.classList.toggle('is-away', on && small.matches);
const typingInForm = () => { const a = document.activeElement; return !!a && a !== input && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && !panel.contains(a); };
window.addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    const y = scrollY;
    const atEnd = innerHeight + y >= document.documentElement.scrollHeight - 8;
    if (y < 80 || atEnd) away(typingInForm());
    else if (Math.abs(y - lastY) > 6) away(y > lastY || typingInForm());
    lastY = y;
  });
}, { passive: true });
document.addEventListener('focusin', () => { if (typingInForm()) away(true); });
document.addEventListener('focusout', () => setTimeout(() => { if (!typingInForm()) away(false); }, 0));
small.addEventListener('change', () => away(false));
opener.addEventListener('focus', () => away(false));
