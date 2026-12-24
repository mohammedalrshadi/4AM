import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { Field } from '../components/Field.jsx';
import { resetTokenFrom, validateNewPassword, withoutError } from '../lib/validation.js';

const LINK_USED_UP = ['RESET_LINK_INVALID', 'PASSWORD_TOO_WEAK']; // trying again needs a new link

// FR1.6: opened from the email. The token is after the #, which browsers never send to a server.
export function ResetPasswordPage() {
  const { resetPassword } = useAuth();
  const { t, apiMessage } = useI18n();
  const navigate = useNavigate();
  const token = resetTokenFrom(useLocation().hash);
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors(withoutError(errors, e.target.name));
    setFormError(null);
  };
  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    const found = validateNewPassword(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSubmitting(true);
    try {
      await resetPassword(token, form.password);
      navigate('/login', { replace: true });
    } catch (err) {
      setErrors(err.fields || {});
      setFormError(err);
      setSubmitting(false);
    }
  };

  if (!token || LINK_USED_UP.includes(formError?.code)) {
    return (
      <section className="panel auth-panel">
        <h1>{t('reset.title')}</h1>
        <p className="form-error" role="alert">{formError ? apiMessage(formError) : t('reset.noToken')}</p>
        <p>{t('reset.needNew')}</p>
        <Link to="/forgot-password" className="primary button-link">{t('reset.newLink')}</Link>
      </section>
    );
  }
  return (
    <section className="panel auth-panel">
      <h1>{t('reset.title')}</h1>
      <p className="muted">{t('reset.intro')}</p>
      <form onSubmit={onSubmit} noValidate>
        <Field label={t('reset.password')} name="password" type="password" autoComplete="new-password" value={form.password} onChange={onChange} error={errors.password} />
        <Field label={t('register.confirmPassword')} name="confirmPassword" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={onChange} error={errors.confirmPassword} />
        {formError && !errors.password && <p className="form-error" role="alert">{apiMessage(formError)}</p>}
        <button type="submit" className="primary" disabled={submitting}>{submitting ? t('reset.submitting') : t('reset.submit')}</button>
      </form>
    </section>
  );
}
