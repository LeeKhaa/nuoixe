// Luồng "Chọn xe": Tìm xe hợp với bạn → So sánh 2 xe. Hai trang giữ đường dẫn riêng, chung thanh bước này.
const STEPS = [
  { href: '/tim-xe', label: 'Tìm xe hợp với bạn' },
  { href: '/so-sanh-xe', label: 'So sánh 2 xe' },
];

export function ChonXeSteps({ at }: { at: 0 | 1 }) {
  return (
    <nav className="cx-steps" aria-label="Các bước chọn xe">
      <span className="cx-steps__t">Chọn xe</span>
      <ol>{STEPS.map((s, i) => <li key={s.href}>{i === at
        ? <span aria-current="step"><b>{i + 1}</b>{s.label}</span>
        : <a href={s.href}><b>{i + 1}</b>{s.label}</a>}</li>)}</ol>
    </nav>
  );
}
