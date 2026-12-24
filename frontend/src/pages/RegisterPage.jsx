import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { Field } from '../components/Field.jsx';
import { validateRegisterForm, withoutError } from '../lib/validation.js';

// F1 Registration: UTM emails only (FR1.1), role from the domain (FR1.3),
// optional matric (FR1.5), privacy notice accepted (NFR-P2).
export function RegisterPage() {
  const { user, register } = useAuth();
  const { t, lang, apiMessage } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', matricNo: '', password: '', confirmPassword: '', acceptPrivacy: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
    setErrors(withoutError(errors, e.target.name));
    setFormError(null);
  };
  const isStudent = /@graduate\.utm\.my$/i.test(form.email.trim());

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    const found = validateRegisterForm(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSubmitting(true);
    try {
      const result = await register({
        ...form, email: form.email.trim(), matricNo: isStudent ? form.matricNo.trim().toUpperCase() : '', preferredLanguage: lang,
      });
      if (result.session) navigate('/', { replace: true });
      else setDone(true);
    } catch (err) {
      setErrors(err.fields || {});
      setFormError(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <section className="panel auth-panel">
        <h1>{t('register.done')}</h1>
        <p>{t('register.checkEmail')}</p>
        <Link to="/login" className="primary button-link">{t('register.toLogin')}</Link>
      </section>
    );
  }

  return (
    <section className="panel auth-panel">
      <h1>{t('register.title')}</h1>
      <p className="muted">{t('register.intro')}</p>
      <form onSubmit={onSubmit} noValidate>
        <Field label={t('register.fullName')} name="fullName" autoComplete="name" value={form.fullName} onChange={onChange} error={errors.fullName} />
        <Field label={t('register.email')} name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} error={errors.email} placeholder="name@graduate.utm.my" />
        {(isStudent || !form.email) && (
          <Field label={t('register.matric')} name="matricNo" value={form.matricNo} onChange={onChange} error={errors.matricNo} hint={t('register.matricHint')} autoCapitalize="characters" />
        )}
        <Field label={t('register.password')} name="password" type="password" autoComplete="new-password" value={form.password} onChange={onChange} error={errors.password} />
        <Field label={t('register.confirmPassword')} name="confirmPassword" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={onChange} error={errors.confirmPassword} />
        <div className="field checkbox-field">
          <label>
            <input type="checkbox" name="acceptPrivacy" checked={form.acceptPrivacy} onChange={onChange} aria-invalid={Boolean(errors.acceptPrivacy)} />
            {' '}{t('register.privacy')} <Link to="/privacy" target="_blank">{t('register.privacyLink')}</Link>
          </label>
          {errors.acceptPrivacy && <p className="field-error">{t('err.required')}</p>}
        </div>
        {formError && <p className="form-error" role="alert">{apiMessage(formError)}</p>}
        <button type="submit" className="primary" disabled={submitting}>{submitting ? t('register.submitting') : t('register.submit')}</button>
      </form>
      <p className="muted">{t('register.haveAccount')} <Link to="/login">{t('login.submit')}</Link></p>
    </section>
  );
}
