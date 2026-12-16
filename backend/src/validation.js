import { MATRIC_RE, UUID_RE, CLOSURE_SCOPES, CLOSURE_REASONS, roleForEmail } from './constants.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;
const text = (v) => (typeof v === 'string' ? v.trim() : '');

export function validateLogin(body = {}) {
  const email = text(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const fields = {};
  if (!email) fields.email = 'required';
  else if (!EMAIL_RE.test(email)) fields.email = 'invalid_email';
  if (!password) fields.password = 'required';
  return { value: { email, password }, fields };
}

// FR1.1 UTM domains only, FR1.5 optional matric, NFR-P2 privacy acceptance.
export function validateRegister(body = {}) {
  const { value, fields } = validateLogin(body);
  const fullName = text(body.fullName);
  const matricNo = text(body.matricNo).toUpperCase();
  const preferredLanguage = body.preferredLanguage === 'ms' ? 'ms' : 'en';
  if (!fields.email && !roleForEmail(value.email)) fields.email = 'utm_email_only';
  if (!fullName) fields.fullName = 'required';
  if (matricNo && !MATRIC_RE.test(matricNo)) fields.matricNo = 'invalid_matric';
  if (value.password && value.password.length < MIN_PASSWORD_LENGTH) fields.password = 'password_too_short';
  if (body.acceptPrivacy !== true) fields.acceptPrivacy = 'required';
  return {
    value: { ...value, fullName, matricNo: matricNo || null, preferredLanguage, role: roleForEmail(value.email) },
    fields,
  };
}

export function validateBooking(body = {}) {
  const fields = {};
  const facilityId = text(body.facilityId);
  const startMs = Date.parse(text(body.start));
  const slots = body.slots === undefined ? 1 : Number(body.slots);
  if (!UUID_RE.test(facilityId)) fields.facilityId = 'invalid';
  if (!/[zZ]|[+-]\d{2}:?\d{2}$/.test(text(body.start)) || Number.isNaN(startMs)) fields.start = 'invalid_time';
  if (!Number.isInteger(slots) || slots < 1) fields.slots = 'invalid';
  return { value: { facilityId, start: new Date(startMs).toISOString(), slots }, fields };
}

export function validateClosure(body = {}) {
  const fields = {};
  const scope = text(body.scope);
  const facilityId = text(body.facilityId) || null;
  const startMs = Date.parse(text(body.start));
  const endMs = Date.parse(text(body.end));
  const reasonCategory = text(body.reasonCategory);
  const note = text(body.note).slice(0, 300);
  if (!CLOSURE_SCOPES.includes(scope)) fields.scope = 'invalid';
  if (scope === 'facility' && !UUID_RE.test(facilityId || '')) fields.facilityId = 'required';
  if (Number.isNaN(startMs)) fields.start = 'invalid_time';
  if (Number.isNaN(endMs)) fields.end = 'invalid_time';
  if (!fields.start && !fields.end && endMs <= startMs) fields.end = 'end_before_start';
  if (!CLOSURE_REASONS.includes(reasonCategory)) fields.reasonCategory = 'invalid';
  return {
    value: {
      scope,
      facilityId: scope === 'facility' ? facilityId : null,
      start: Number.isNaN(startMs) ? null : new Date(startMs).toISOString(),
      end: Number.isNaN(endMs) ? null : new Date(endMs).toISOString(),
      reasonCategory,
      note,
    },
    fields,
  };
}
