// Ô nhập số của công cụ ô tô (nhãn, đơn vị, giới hạn khai trong FIELDS của model) và cách kiểm ô
import { checkField } from '../../../../app/models/chiphi.fields.js';

export type NumDef = { id: string; param: string; label: string; unit: string; min: number; max: number; required?: boolean; decimal?: boolean };
export type Checked = { value: number | null; error: string | null };
export const check = (f: NumDef, raw: string) => checkField(f as never, raw) as Checked;

export const NumField = ({ f, value, error, hint, onChange }: { f: NumDef; value: string; error: string | null; hint?: string; onChange: (v: string) => void }) => (
  <div className={`field${error ? ' field--error' : ''}`}>
    <label className="field__label" htmlFor={f.id}>{f.label}</label>
    <div className="field__control">
      <input className="field__input" id={f.id} name={f.param} inputMode={f.decimal ? 'decimal' : 'numeric'} autoComplete="off" value={value} aria-required={f.required || undefined}
        aria-invalid={error ? true : undefined} aria-describedby={hint || error ? `${f.id}-note` : undefined} onChange={(e) => onChange(e.target.value)} />
      <span className="field__unit">{f.unit}</span>
    </div>
    {(error || hint) && <p className={error ? 'field__error' : 'field__hint'} id={`${f.id}-note`}>{error || hint}</p>}
  </div>
);
