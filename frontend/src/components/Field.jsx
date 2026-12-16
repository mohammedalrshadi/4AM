import { useI18n } from '../i18n/I18nContext.jsx';

export function Field({ label, name, type = 'text', value, onChange, error, autoComplete, hint, ...rest }) {
  const { t } = useI18n();
  const id = `field-${name}`;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={name} type={type} value={value} onChange={onChange} autoComplete={autoComplete}
        aria-invalid={Boolean(error)} aria-describedby={describedBy} {...rest} />
      {hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="field-error">{t(`err.${error}`)}</p>}
    </div>
  );
}
