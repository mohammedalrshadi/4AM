import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { Field } from '../components/Field.jsx';
import { validateLoginForm, withoutError } from '../lib/validation.js';

// F1 Login (FB-28): US01, AC01–AC03.
export function LoginPage() {
  const { user, login, loginNotice } = useAuth();
  const { t, apiMessage } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors(withoutError(errors, e.target.name));
    setFormError(null);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    const found = validateLoginForm(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSubmitting(true);
    try {
      await login(form.email.trim(), form.password);
      navigate((loginNotice !== 'account.deleted' && location.state?.from) || '/', { replace: true });
    } catch (err) {
      setErrors(err.fields || {});
      setFormError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="panel auth-panel">
      <h1>{t('login.title')}</h1>
      {loginNotice && <p className="success" role="status">{t(loginNotice)}</p>}
      <p className="muted">{t('login.intro')}</p>
      <form onSubmit={onSubmit} noValidate>
        <Field label={t('field.email')} name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} error={errors.email} />
        <Field label={t('field.password')} name="password" type="password" autoComplete="current-password" value={form.password} onChange={onChange} error={errors.password} />
        {formError && <p className="form-error" role="alert">{apiMessage(formError)}</p>}
        <button type="submit" className="primary" disabled={submitting}>{submitting ? t('login.submitting') : t('login.submit')}</button>
      </form>
      <p><Link to="/forgot-password">{t('login.forgot')}</Link></p>
      <p className="muted">{t('login.noAccount')} <Link to="/register">{t('login.register')}</Link></p>
    </section>
  );
}
