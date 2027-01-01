// Thi bằng lái mọi hạng: chọn quy tắc đề theo ngày, lấy số câu, thời gian, cấu trúc riêng của hạng, bốc đề, chấm điểm.
// Dùng chung cho build (trang tĩnh) và trình duyệt (màn thi thử).

// Quy tắc đề đang áp dụng ở ngày `iso` (YYYY-MM-DD).
// Quy tắc mới đã có số câu, thời gian, điểm đạt cho mọi hạng nhưng chưa công bố số câu từng chương:
// thi thử theo quy tắc mới, số câu từng chương tạm chia theo tỉ lệ trong bộ câu hỏi (cờ provisional).
// Cần `questions` để chia; không có, hoặc quy tắc mới còn thiếu số liệu, thì vẫn dùng quy tắc cũ kèm cờ pending.
// `hang`: chỉ xét số liệu của hạng đó (ô tô: Thông tư 108 mới có số của hạng B, hạng B đổi đề, hạng khác giữ đề cũ).
export function ruleFor(rules, iso, questions, hang) {
  const now = rules.find((r) => (!r.from || iso >= r.from) && (!r.until || iso <= r.until));
  if (now && now.structure) return { rule: now, pending: null };
  const last = rules.filter((r) => r.structure).at(-1);
  if (now && questions && complete(now, last, hang)) {
    return { rule: { ...now, liet: false, provisional: true, structure: provisional(questions, now.count, last) }, pending: null };
  }
  return { rule: last, pending: now || null };
}

// Quy tắc mới đủ số liệu để thi thử: có số câu, thời gian và điểm đạt của mọi hạng mà quy tắc cũ có (hoặc của `hang`)
function complete(r, old, hang) {
  return r.count > 0 && r.minutes > 0 && !r.hangs && (hang ? [hang] : Object.keys(old.pass)).every((h) => r.pass?.[h] > 0);
}

// Số câu, phút, điểm đạt của một hạng trong quy tắc mới; chưa có nguồn cho hạng đó thì null.
// `cong_bo`: số đã công bố chỉ để hiện trên trang, thi thử vẫn theo đề cũ.
export function soLieuHang(r, hang) {
  const x = r?.cong_bo?.[hang];
  if (x) return x;
  return r?.count > 0 && r.pass?.[hang] > 0 ? { count: r.count, minutes: r.minutes, pass: r.pass[hang] } : null;
}

// Chia n câu cho các chương theo tỉ lệ số câu của chương trong bộ (phương pháp số dư lớn nhất).
// Câu điểm liệt tính vào chương của nó. Thứ tự chương theo cấu trúc đề cũ.
export function provisional(questions, n, old) {
  const order = [...new Set(old.structure.flatMap((s) => (s.group === 'liet' ? [] : [].concat(s.group))))];
  for (const q of questions) if (!order.includes(q.group)) order.push(q.group);
  const size = order.map((g) => questions.filter((q) => q.group === g).length);
  const exact = size.map((c) => (c * n) / questions.length);
  const got = exact.map(Math.floor);
  const rest = order.map((_, i) => i).sort((a, b) => exact[b] - got[b] - (exact[a] - got[a]) || size[b] - size[a] || a - b);
  for (let k = 0; got.reduce((a, b) => a + b, 0) < n; k++) got[rest[k]]++;
  return order.map((group, i) => ({ group, n: got[i] })).filter((s) => s.n > 0);
}

// Quy tắc của một hạng: số câu, phút, cấu trúc riêng (rule.hangs[hạng]) đè lên phần chung của quy tắc
export function forHang(rule, hang) {
  return rule ? { ...rule, ...(rule.hangs?.[hang] || {}) } : rule;
}

// Số ngẫu nhiên có hạt giống (để test lặp lại được)
export function rng(seed = Date.now()) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function pick(list, n, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

// Đề thi: danh sách số câu, xếp theo thứ tự chương như bộ câu hỏi.
// Nhóm "liet" lấy từ câu điểm liệt; các nhóm khác không lấy lại câu điểm liệt
// (đề không có câu điểm liệt thì câu điểm liệt bốc như câu thường của chương).
// group có thể là danh sách chương ("kỹ thuật lái xe hoặc cấu tạo sửa chữa" của đề mô tô).
// seen: câu người dùng đã gặp ở các đề trước. Mỗi chương bốc câu chưa gặp trước, thiếu mới lấy thêm câu đã gặp,
// nên thi lại nhiều lần sẽ lần lượt gặp hết bộ câu. Chương đã gặp hết thì bốc ngẫu nhiên như thường.
export function makeExam(questions, rule, rand = Math.random, seen = new Set()) {
  const ids = [];
  for (const { group, n } of rule.structure) {
    const any = [].concat(group);
    const pool = questions.filter((q) => (group === 'liet' ? q.liet : any.includes(q.group) && !(rule.liet && q.liet))).map((q) => q.id);
    if (pool.length < n) throw new Error(`Nhóm ${group} chỉ có ${pool.length} câu, cần ${n}`);
    const fresh = pool.filter((id) => !seen.has(id));
    const got = pick(fresh, n, rand);
    if (got.length < n) got.push(...pick(pool.filter((id) => !got.includes(id)), n - got.length, rand));
    ids.push(...got);
  }
  return ids.sort((a, b) => a - b);
}

// answers: { [id]: số ý đã chọn (1..4) }. Chưa trả lời tính là sai, như máy chấm thật.
export function grade(ids, answers, byId, rule, hang) {
  const wrong = ids.filter((id) => answers[id] !== byId[id].ans);
  const correct = ids.length - wrong.length;
  const liet = !!rule.liet;
  const lietId = liet ? ids.find((id) => byId[id].liet) : undefined;
  const lietWrong = liet && lietId != null && wrong.includes(lietId);
  const need = rule.pass[hang];
  return { correct, total: ids.length, need, wrong, liet, lietId, lietWrong, passed: correct >= need && !lietWrong };
}

export function verdict(g) {
  if (g.passed) return g.liet ? `Đúng ${g.correct}/${g.total} câu, không sai câu điểm liệt.` : `Đúng ${g.correct}/${g.total} câu.`;
  if (g.lietWrong && g.correct >= g.need) return `Đúng ${g.correct}/${g.total} câu nhưng sai câu điểm liệt, nên không đạt.`;
  if (g.lietWrong) return `Đúng ${g.correct}/${g.total} câu (cần ${g.need}) và sai câu điểm liệt.`;
  return `Đúng ${g.correct}/${g.total} câu, cần từ ${g.need} câu.`;
}

// Chữ mô tả đề của một hạng, dùng chung cho trang dựng sẵn và màn thi thử (trình duyệt ghi lại đúng chữ này,
// nên trang không xê dịch; trang dựng trước ngày đổi quy định vẫn hiện đúng đề mới khi mở sau ngày đó).
// groups: { id chương: tên ngắn }, total: số câu của bộ đề, pending: quy tắc mới đã áp dụng nhưng web chưa đủ số liệu.
const dmy = (iso) => iso.split('-').reverse().join('/');
export function describe(rule, hangs, hang, groups, total, pending = null) {
  const x = forHang(rule, hang);
  const multi = hangs.length > 2;
  const passOf = (h) => { const y = forHang(rule, h); return `Hạng ${h} đạt khi đúng từ ${y.pass[h]}/${y.count} câu.`; };
  const parts = x.structure.map((s) => `${s.n} ${s.group === 'liet' ? 'điểm liệt' : [].concat(s.group).map((g) => groups[g].toLowerCase()).join(' hoặc ')}`).join(', ');
  return {
    since: pending && rule.until ? `Đề theo quy định cũ, áp dụng đến ${dmy(rule.until)}` : rule.until ? `Theo quy định đang áp dụng đến ${dmy(rule.until)}` : rule.from ? `Theo quy định áp dụng từ ${dmy(rule.from)}` : 'Theo quy định đang áp dụng',
    head: `${multi ? `Hạng ${hang}: ` : ''}Đề ${x.count} câu · ${x.minutes} phút${rule.liet ? ' · 1 câu điểm liệt' : ''}`,
    info: `${(multi ? [hang] : hangs).map(passOf).join(' ')} ${rule.liet ? 'Sai câu điểm liệt là không đạt.' : 'Đề mới không quy định câu điểm liệt.'}`,
    struct: rule.provisional
      ? `Số câu từng chương của đề mới chưa được công bố. Đề thi thử tạm bốc ${parts}, theo tỉ lệ số câu mỗi chương trong bộ ${total} câu hiện có.`
      : `Đề ngẫu nhiên đúng cấu trúc đề thật: ${parts}.`,
    parts,
  };
}
