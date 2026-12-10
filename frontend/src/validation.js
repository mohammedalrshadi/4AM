// Client-side checks (AC03): nothing is sent until these pass.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;

export function validateLoginForm({ email = '', password = '' }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Password is required';
  return errors;
}

export function validateRegisterForm(form) {
  const errors = validateLoginForm(form);
  if (!form.fullName?.trim()) errors.fullName = 'Full name is required';
  if (!form.matricOrStaffNo?.trim()) errors.matricOrStaffNo = 'Matric or staff number is required';
  if (form.password && form.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (form.password !== form.confirmPassword) errors.confirmPassword = 'Passwords do not match';
  return errors;
}
