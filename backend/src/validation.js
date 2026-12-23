import { MATRIC_RE, UUID_RE, CLOSURE_SCOPES, CLOSURE_REASONS, SLOT_MINUTES, SPORTS, roleForEmail } from './constants.js';
import { addDays, isDate } from './time.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72; // Supabase Auth refuses anything longer
function newPasswordError(password) {
  if (password.length < MIN_PASSWORD_LENGTH) return 'password_too_short';
  return Buffer.byteLength(password) > MAX_PASSWORD_BYTES ? 'password_too_long' : null;
}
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

// FR1.6: only UTM addresses can have an account, so any other is a typing mistake.
export function validateForgot(body = {}) {
  const email = text(body.email).toLowerCase();
  const fields = {};
  if (!email) fields.email = 'required';
  else if (!roleForEmail(email)) fields.email = 'utm_email_only';
  return { value: { email }, fields };
}

export function validateReset(body = {}) {
  const token = text(body.token);
  const password = typeof body.password === 'string' ? body.password : '';
  const error = password ? newPasswordError(password) : 'required';
  return { value: { token: token.length <= 200 ? token : '', password }, fields: error ? { password: error } : {} };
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
  const weak = value.password && newPasswordError(value.password);
  if (weak) fields.password = weak;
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

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const textSetting = (max, { required = false, empty = '' } = {}) => (v) => {
  if (v !== null && typeof v !== 'string') return { error: 'invalid' };
  const s = text(v);
  if (!s) return required ? { error: 'required' } : { value: empty };
  return s.length > max ? { error: 'too_long' } : { value: s };
};
const flag = (v) => (typeof v === 'boolean' ? { value: v } : { error: 'invalid' });
const whole = (min, max) => (v) => (Number.isInteger(v) && v >= min && v <= max ? { value: v } : { error: 'out_of_range' });
// Same limits as the checks in database/migrations/001, which has the final say.
const SETTING_RULES = {
  nameEn: textSetting(120, { required: true }),
  nameMs: textSetting(120, { required: true }),
  descriptionEn: textSetting(1000),
  descriptionMs: textSetting(1000),
  location: textSetting(200),
  source: textSetting(300),
  contactEmail: (v) => {
    const r = textSetting(200, { empty: null })(v);
    return r.value && !EMAIL_RE.test(r.value) ? { error: 'invalid_email' } : r;
  },
  contactPhone: textSetting(40, { empty: null }),
  indoor: flag,
  courtCount: (v) => (v === null ? { value: null } : whole(1, 50)(v)),
  existenceConfirmed: flag,
  detailsConfirmed: flag,
  active: flag,
  slotMinutes: (v) => (SLOT_MINUTES.includes(v) ? { value: v } : { error: 'out_of_range' }),
  maxSlotsPerBooking: whole(1, 4),
  advanceDays: whole(0, 60),
  maxActiveBookings: whole(1, 10),
  cancelCutoffMinutes: whole(0, 7 * 24 * 60),
};
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// US20: { settings: only what changes, hours: the whole week; a missing day is closed }
export function validateFacilityUpdate(body) {
  const fields = {};
  const settings = {};
  const input = isObject(body) ? body : {};
  if (input.settings !== undefined && !isObject(input.settings)) fields.settings = 'invalid';
  else {
    for (const [key, value] of Object.entries(input.settings ?? {})) {
      const result = Object.hasOwn(SETTING_RULES, key) ? SETTING_RULES[key](value) : { error: 'invalid' };
      if (result.error) fields[key] = result.error;
      else settings[key] = result.value;
    }
  }
  let hours = null;
  if (input.hours !== undefined && !Array.isArray(input.hours)) fields.hours = 'invalid';
  else if (input.hours) {
    const seen = new Set();
    hours = input.hours.map((h) => {
      const day = h?.dayOfWeek;
      if (!Number.isInteger(day) || day < 0 || day > 6 || seen.has(day)) fields.hours = 'invalid';
      else if (!TIME_RE.test(h.openTime) || !TIME_RE.test(h.closeTime)) fields[`hours.${day}`] = 'invalid_time';
      else if (h.closeTime <= h.openTime) fields[`hours.${day}`] = 'end_before_start';
      seen.add(day);
      return { dayOfWeek: day, openTime: h?.openTime, closeTime: h?.closeTime };
    });
  }
  return { value: { settings, hours }, fields };
}

// US17. `start` and other times need a time zone, e.g. 2026-12-17T10:00:00+08:00.
const instant = (v) => {
  const ms = Date.parse(text(v));
  return /([zZ]|[+-]\d{2}:?\d{2})$/.test(text(v)) && !Number.isNaN(ms) ? { value: new Date(ms).toISOString() } : { error: 'invalid_time' };
};
const EVENT_EDIT_RULES = {
  titleEn: textSetting(120, { required: true }),
  titleMs: textSetting(120, { required: true }),
  descriptionEn: textSetting(1000),
  descriptionMs: textSetting(1000),
  capacity: whole(1, 500),
  registrationDeadline: instant,
};
const EVENT_RULES = {
  ...EVENT_EDIT_RULES,
  sport: (v) => (SPORTS.includes(v) ? { value: v } : { error: 'required' }),
  facilityId: (v) => (UUID_RE.test(text(v)) ? { value: text(v) } : { error: 'required' }),
  start: instant,
  end: instant,
};
const OPTIONAL = ['descriptionEn', 'descriptionMs'];

function applyRules(rules, input, keys) {
  const fields = {};
  const value = {};
  for (const key of keys) {
    const result = Object.hasOwn(rules, key) ? rules[key](input[key]) : { error: 'invalid' };
    if (result.error) fields[key] = result.error;
    else value[key] = result.value;
  }
  return { value, fields };
}

export function validateEvent(body) {
  const input = isObject(body) ? body : {};
  const { value, fields } = applyRules(EVENT_RULES, input,
    Object.keys(EVENT_RULES).filter((key) => !OPTIONAL.includes(key) || input[key] !== undefined));
  if (value.start && value.end && value.end <= value.start) fields.end = 'end_before_start';
  if (value.start && value.registrationDeadline > value.start) fields.registrationDeadline = 'deadline_after_start';
  return { value, fields };
}

// Only what changes; time and place are fixed once an event is published.
export function validateEventUpdate(body) {
  const input = isObject(body) ? body : {};
  return applyRules(EVENT_EDIT_RULES, input, Object.keys(input));
}

// US19: at most a year at a time, as in the database.
export function validateUsagePeriod(query) {
  const value = { from: text(query.from), to: text(query.to) };
  const fields = {};
  for (const key of ['from', 'to']) if (!isDate(value[key])) fields[key] = 'invalid';
  if (!Object.keys(fields).length) {
    if (value.to < value.from) fields.to = 'end_before_start';
    else if (value.to > addDays(value.from, 365)) fields.to = 'out_of_range';
  }
  return { value, fields };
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
