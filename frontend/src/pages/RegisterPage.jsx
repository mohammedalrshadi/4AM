import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { Field } from '../components/Field.jsx';
import { validateRegisterForm } from '../validation.js';

// F1 Registration (FB-28): US02. New accounts are always Students (AC04).
export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '', matricOrStaffNo: '', email: '', password: '', confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/facilities" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const found = validateRegisterForm(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const result = await register({ ...form, email: form.email.trim() });
      if (result.session) navigate('/facilities', { replace: true });
      else setNotice(result.message);
    } catch (err) {
      setErrors(err.fields || {});
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (notice) {
    return (
      <section className="panel auth-panel">
        <h1>Almost there</h1>
        <p>{notice}</p>
        <Link to="/login" className="primary button-link">Go to sign in</Link>
      </section>
    );
  }

  return (
    <section className="panel auth-panel">
      <h1>Create an account</h1>
      <form onSubmit={onSubmit} noValidate>
        <Field label="Full name" name="fullName" autoComplete="name"
          value={form.fullName} onChange={onChange} error={errors.fullName} />
        <Field label="Matric or staff number" name="matricOrStaffNo"
          value={form.matricOrStaffNo} onChange={onChange} error={errors.matricOrStaffNo} />
        <Field label="Email" name="email" type="email" autoComplete="email"
          value={form.email} onChange={onChange} error={errors.email} />
        <Field label="Password (8+ characters)" name="password" type="password" autoComplete="new-password"
          value={form.password} onChange={onChange} error={errors.password} />
        <Field label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password"
          value={form.confirmPassword} onChange={onChange} error={errors.confirmPassword} />
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <button type="submit" className="primary" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Register'}
        </button>
      </form>
      <p className="muted">Already registered? <Link to="/login">Sign in</Link></p>
    </section>
  );
}
