// Thi bằng lái mọi hạng: chọn quy tắc đề theo ngày, lấy số câu, thời gian, cấu trúc riêng của hạng, bốc đề, chấm điểm.
// Dùng chung cho build (trang tĩnh) và trình duyệt (màn thi thử).

// Quy tắc đề đang áp dụng ở ngày `iso` (YYYY-MM-DD). Quy tắc mới chưa có cấu trúc đề công bố
// thì vẫn dùng quy tắc cũ để thi thử, kèm cờ pending để trang báo rõ.
export function ruleFor(rules, iso) {
  const now = rules.find((r) => (!r.from || iso >= r.from) && (!r.until || iso <= r.until));
  if (now && now.structure) return { rule: now, pending: null };
  const last = rules.filter((r) => r.structure).at(-1);
  return { rule: last, pending: now || null };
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
// Nhóm "liet" lấy từ câu điểm liệt; các nhóm khác không lấy lại câu điểm liệt.
// group có thể là danh sách chương ("kỹ thuật lái xe hoặc cấu tạo sửa chữa" của đề mô tô).
// seen: câu người dùng đã gặp ở các đề trước. Mỗi chương bốc câu chưa gặp trước, thiếu mới lấy thêm câu đã gặp,
// nên thi lại nhiều lần sẽ lần lượt gặp hết bộ câu. Chương đã gặp hết thì bốc ngẫu nhiên như thường.
export function makeExam(questions, rule, rand = Math.random, seen = new Set()) {
  const ids = [];
  for (const { group, n } of rule.structure) {
    const any = [].concat(group);
    const pool = questions.filter((q) => (group === 'liet' ? q.liet : any.includes(q.group) && !q.liet)).map((q) => q.id);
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
  const lietId = ids.find((id) => byId[id].liet);
  const lietWrong = rule.liet && lietId != null && wrong.includes(lietId);
  const need = rule.pass[hang];
  return { correct, total: ids.length, need, wrong, lietId, lietWrong, passed: correct >= need && !lietWrong };
}

export function verdict(g) {
  if (g.passed) return `Đúng ${g.correct}/${g.total} câu, không sai câu điểm liệt.`;
  if (g.lietWrong && g.correct >= g.need) return `Đúng ${g.correct}/${g.total} câu nhưng sai câu điểm liệt, nên không đạt.`;
  if (g.lietWrong) return `Đúng ${g.correct}/${g.total} câu (cần ${g.need}) và sai câu điểm liệt.`;
  return `Đúng ${g.correct}/${g.total} câu, cần từ ${g.need} câu.`;
}
