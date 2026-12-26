// Khung gập "Nguồn và cách tính" của các công cụ ô tô
export type Rule = { label: string; rule: string; sources: { name: string; url: string; date: string }[] };

export const FeeRules = ({ rules }: { rules: Rule[] }) => (
  <ul>{rules.map((r) => <li key={r.label}>{r.label}: {r.rule} Nguồn: {r.sources.map((s, i) => <span key={s.url}>{i > 0 && '; '}<a href={s.url} rel="noopener" target="_blank">{s.name}</a> ({s.date})</span>)}.</li>)}</ul>
);

export const FeeNote = ({ rules, note }: { rules: Rule[]; note?: string }) => (
  <details className="tk-note">
    <summary>Nguồn và cách tính</summary>
    {note && <p>{note}</p>}
    <FeeRules rules={rules} />
  </details>
);
