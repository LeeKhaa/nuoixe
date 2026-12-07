// Xe tôi có phải kiểm định khí thải không, khi nào? Theo Quyết định 13/2026/QĐ-TTg.
// Luật truyền vào (data/khi-thai.json, có nguồn) để chạy được cả lúc build lẫn trên trình duyệt.

// 2027-07-01 + 18 tháng → 2029-01-01
export function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, d));
  return t.toISOString().slice(0, 10);
}

// Mức khí thải theo năm sản xuất. Năm có đổi mức giữa chừng (vd 2026) trả 2 mức.
// level null = văn bản không ghi rõ năm đó.
export function levelsFor(kind, year, rules) {
  const k = rules.kinds.find((x) => x.value === kind);
  if (!k) throw new Error(`Không có loại xe "${kind}"`);
  const y0 = `${year}-01-01`, y1 = `${year}-12-31`;
  return k.levels.filter((l) => (!l.from || l.from <= y1) && (!l.to || l.to >= y0));
}

export function check({ place, kind, year }, rules) {
  const p = rules.places.find((x) => x.value === place);
  if (!p) throw new Error(`Không có nơi "${place}"`);
  const st = rules.start[p.group];
  const levels = levelsFor(kind, year, rules);
  const known = levels.filter((l) => l.level !== null).map((l) => l.level);
  const min = rules.minLevel.group === p.group ? rules.minLevel : null;
  // Đạt mức tối thiểu ở HN, TP.HCM theo năm sản xuất: 'yes' | 'no' | 'unknown'
  let meets = null;
  if (min) meets = !known.length ? 'unknown' : known.every((l) => l >= min.level) ? 'yes' : known.every((l) => l < min.level) ? 'no' : 'unknown';
  return {
    place: p, kind: rules.kinds.find((x) => x.value === kind),
    start: st.date, earlier: !!st.earlier, startRule: st.rule,
    deadline: addMonths(st.date, rules.graceMonths),
    levels, unclear: levels.some((l) => l.level === null),
    min: min && { date: min.date, level: min.level, meets },
    lez: place === 'ha-noi',
  };
}

const d = (iso) => iso.split('-').reverse().join('/');
const levelText = (levels) => {
  const known = levels.filter((l) => l.level !== null);
  if (known.length === 1) return `Mức ${known[0].level}`;
  // Năm đổi mức giữa chừng: theo ngày sản xuất
  return known.map((l, i) => `Mức ${l.level} nếu sản xuất ${i ? `từ ${d(l.from)}` : `trước ${d(known[1].from)}`}`).join(', ');
};

// Câu chữ cho trang: tiêu đề, câu dẫn, các mốc theo thời gian (đã sắp), ghi chú.
export function describe(r, year) {
  const where = r.place.group === 'tinh' ? 'Các tỉnh còn lại' : r.place.label;
  const known = r.levels.filter((l) => l.level !== null);
  const title = `Có. Phải kiểm định khí thải ${r.earlier ? 'chậm nhất ' : ''}từ ${d(r.start)}`;
  const lead = known.length
    ? `${r.kind.label} sản xuất năm ${year} áp dụng giới hạn khí thải ${levelText(r.levels)}.`
    : `Quyết định 13/2026/QĐ-TTg không ghi rõ mức khí thải cho ${r.kind.legal} sản xuất năm ${year}. Hỏi cơ sở kiểm định khi đi kiểm định.`;
  const steps = [{ date: r.start, text: `${where} bắt đầu kiểm định khí thải xe máy đang lưu hành.${r.earlier ? ' Địa phương được quyết định áp dụng sớm hơn.' : ''}` }];
  if (r.min) {
    const note = r.min.meets === 'yes' ? { tone: 'ok', text: `Xe của bạn thuộc ${levelText(r.levels)}: vẫn được chạy nếu kiểm định đạt.` }
      : r.min.meets === 'no' ? { tone: 'bad', text: `Xe của bạn thuộc Mức ${known[0].level}, thấp hơn Mức ${r.min.level}: phải đo đạt Mức ${r.min.level} mới được chạy ở hai thành phố.` }
        : { tone: '', text: 'Mức của xe bạn phụ thuộc ngày sản xuất: xem giấy tờ xe hoặc hỏi cơ sở kiểm định.' };
    steps.push({ date: r.min.date, text: `Xe chạy ở Hà Nội, TP.HCM phải đạt khí thải Mức ${r.min.level} trở lên.`, note });
  }
  steps.push({ date: r.deadline, text: 'Hạn cuối (18 tháng từ ngày bắt đầu): xe phải kiểm định xong. Sau mốc này, xe chưa kiểm định bị kiểm tra, xử lý.' });
  steps.sort((a, b) => a.date.localeCompare(b.date));
  return { title, lead, steps: steps.map((s) => ({ ...s, dateText: d(s.date) })) };
}
