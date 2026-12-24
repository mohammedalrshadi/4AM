import { useState } from 'react';
import { Link } from 'react-router';
import { apiFetch } from '../api.js';
import { useI18n } from '../i18n/I18nContext.jsx';
import { Field } from '../components/Field.jsx';
import { validateForgotForm } from '../lib/validation.js';

// FR1.6: asks for a reset link. The answer never says whether the email has an account.
export function ForgotPasswordPage() {
  const { t, apiMessage } = useI18n();
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [sentTo, setSentTo] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    const found = validateForgotForm({ email });
    setErrors(found);
    if (Object.keys(found).length) return;
    setSubmitting(true);
    try {
      await apiFetch('/api/auth/forgot', { method: 'POST', body: { email: email.trim() } });
      setSentTo(email.trim());
    } catch (err) {
      setErrors(err.fields || {});
      setFormError(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (sentTo) {
    return (
      <section className="panel auth-panel">
        <h1>{t('forgot.sentTitle')}</h1>
        <p role="status">{t('forgot.sent', { email: sentTo })}</p>
        <p className="muted">{t('forgot.nothing')}</p>
        <p><button type="button" className="link-button dark" onClick={() => setSentTo(null)}>{t('forgot.again')}</button></p>
        <Link to="/login" className="primary button-link">{t('forgot.back')}</Link>
      </section>
    );
  }
  return (
    <section className="panel auth-panel">
      <h1>{t('forgot.title')}</h1>
      <p className="muted">{t('forgot.intro')}</p>
      <form onSubmit={onSubmit} noValidate>
        <Field label={t('register.email')} name="email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setErrors({}); setFormError(null); }} error={errors.email} />
        {formError && !errors.email && <p className="form-error" role="alert">{apiMessage(formError)}</p>}
        <button type="submit" className="primary" disabled={submitting}>{submitting ? t('forgot.submitting') : t('forgot.submit')}</button>
      </form>
      <p className="muted"><Link to="/login">{t('forgot.back')}</Link></p>
    </section>
  );
}
