const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;

const text = (value) => (typeof value === 'string' ? value.trim() : '');

// AC03: empty fields and badly formatted emails are rejected.
export function validateLogin(body = {}) {
  const email = text(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const fields = {};
  if (!email) fields.email = 'Email is required';
  else if (!EMAIL_RE.test(email)) fields.email = 'Enter a valid email address';
  if (!password) fields.password = 'Password is required';
  return { value: { email, password }, fields };
}

export function validateRegister(body = {}) {
  const { value, fields } = validateLogin(body);
  const fullName = text(body.fullName);
  const matricOrStaffNo = text(body.matricOrStaffNo);
  if (!fullName) fields.fullName = 'Full name is required';
  if (!matricOrStaffNo) fields.matricOrStaffNo = 'Matric or staff number is required';
  if (value.password && value.password.length < MIN_PASSWORD_LENGTH) {
    fields.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  // The role is never read from the request (AC04).
  return { value: { ...value, fullName, matricOrStaffNo }, fields };
}
