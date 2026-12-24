// Client-side checks (AC03, FR1.1, FR1.5): nothing is sent until these pass.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MATRIC_RE = /^[A-Z]\d{2}[A-Z]{2}\d{4}$/;
export const MIN_PASSWORD_LENGTH = 8;

export const isUtmEmail = (email) => /^[a-z0-9._%+-]+@(graduate\.)?utm\.my$/.test(String(email).trim().toLowerCase());

export function validateLoginForm({ email = '', password = '' }) {
  const errors = {};
  if (!email.trim()) errors.email = 'required';
  else if (!EMAIL_RE.test(email.trim())) errors.email = 'invalid_email';
  if (!password) errors.password = 'required';
  return errors;
}

// Correcting a field removes its message; a new password may also fix the second box.
export const withoutError = (errors, name) => Object.fromEntries(Object.entries(errors)
  .filter(([key]) => key !== name && !(name === 'password' && key === 'confirmPassword')));

export function validateForgotForm({ email = '' }) {
  if (!email.trim()) return { email: 'required' };
  return isUtmEmail(email) ? {} : { email: 'utm_email_only' };
}

export function validateNewPassword({ password = '', confirmPassword = '' }) {
  const errors = {};
  if (!password) errors.password = 'required';
  else if (password.length < MIN_PASSWORD_LENGTH) errors.password = 'password_too_short';
  if (password !== confirmPassword) errors.confirmPassword = 'passwords_mismatch';
  return errors;
}

// The reset link in the email ends in #token=…
export const resetTokenFrom = (hash) => new URLSearchParams(String(hash).replace(/^#/, '')).get('token') || '';

export function validateRegisterForm(form) {
  const errors = validateLoginForm(form);
  if (!errors.email && !isUtmEmail(form.email)) errors.email = 'utm_email_only';
  if (!form.fullName?.trim()) errors.fullName = 'required';
  const matric = form.matricNo?.trim().toUpperCase();
  if (matric && !MATRIC_RE.test(matric)) errors.matricNo = 'invalid_matric';
  Object.assign(errors, validateNewPassword(form));
  if (!form.acceptPrivacy) errors.acceptPrivacy = 'required';
  return errors;
}
