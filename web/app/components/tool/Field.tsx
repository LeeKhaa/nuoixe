// Ô nhập số của công cụ (thay partials/field.html). Dữ liệu ô (nhãn, đơn vị, gợi ý…) do controller cũ chuẩn bị.
import type { ReactNode } from 'react';

export type FieldView = {
  id: string; name: string; label: string; unit?: string; inputmode: string; placeholder?: string; hint: string;
  value: string; required?: boolean; action?: string; actionDisabled?: boolean;
  hasUnits?: boolean; units?: { value: string; label: string; selected?: boolean }[];
};

type Props = {
  f: FieldView; value: string; error?: string | null; onChange: (v: string) => void; onBlur?: () => void;
  unit?: string; onUnit?: (v: string) => void; // ô có chọn đơn vị (vd tháng / năm)
  action?: { text: string; disabled: boolean; onClick: () => void };
  hint?: ReactNode;
};

export function Field({ f, value, error, onChange, onBlur, unit, onUnit, action, hint }: Props) {
  const control = (
    <div className="field__control">
      <input className="field__input" id={f.id} name={f.name} inputMode={f.inputmode as 'decimal'} autoComplete="off" value={value}
        placeholder={f.placeholder || undefined} aria-required={f.required || undefined} aria-invalid={error ? true : undefined}
        aria-describedby={`${f.id}-hint ${f.id}-err`} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} />
      {f.hasUnits
        ? <select className="field__unit-select" id={`${f.id}U`} name={`${f.id}U`} aria-label={`Đơn vị của ô ${f.label}`} value={unit} onChange={(e) => onUnit?.(e.target.value)}>{f.units!.map((u) => <option value={u.value} key={u.value}>{u.label}</option>)}</select>
        : <span className="field__unit">{f.unit}</span>}
    </div>
  );
  return (
    <div className={`field${f.action ? ' field--wide' : ''}${error ? ' field--error' : ''}`} data-field={f.id}>
      <label className="field__label" htmlFor={f.id}>{f.label}</label>
      {f.action
        ? <div className="field__row">{control}<button className="btn btn--secondary field__action" type="button" id={`${f.id}-act`} disabled={action?.disabled} onClick={action?.onClick}>{action?.text ?? f.action}</button></div>
        : control}
      <p className="field__hint" id={`${f.id}-hint`}>{hint ?? f.hint}</p>
      <p className="field__error" id={`${f.id}-err`} role="alert">{error || ''}</p>
    </div>
  );
}
