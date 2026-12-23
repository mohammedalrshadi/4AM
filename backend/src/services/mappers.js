import { SETTING_COLUMNS, EVENT_COLUMNS } from '../constants.js';
import { klIso } from '../time.js';

const hhmm = (t) => (typeof t === 'string' ? t.slice(0, 5) : t);

export function closureApplies(closure, facility) {
  return closure.active !== false && (
    closure.scope === 'all'
    || (closure.scope === 'facility' && closure.facility_id === facility.id)
    || (closure.scope === 'outdoor' && !facility.indoor)
  );
}

// Facility row (snake_case, as stored) → API shape. `closures` are active
// closures; the one covering "now" sets the Open/Closed status (FR2.1).
export function mapFacility(row, closures = [], now = Date.now()) {
  const current = closures.find((c) => closureApplies(c, row) && Date.parse(c.start) <= now && now < Date.parse(c.end));
  const facility = {
    id: row.id,
    name: { en: row.name_en, ms: row.name_ms },
    sports: row.sports,
    site: row.site,
    location: row.location,
    description: { en: row.description_en, ms: row.description_ms },
    indoor: row.indoor,
    courtCount: row.court_count ?? null,
    managingUnit: row.managing_unit,
    contact: { email: row.contact_email, phone: row.contact_phone },
    source: row.source,
    existenceConfirmed: row.existence_confirmed,
    detailsConfirmed: row.details_confirmed,
    rules: {
      slotMinutes: row.slot_minutes,
      maxSlotsPerBooking: row.max_slots_per_booking,
      advanceDays: row.advance_days,
      maxActiveBookings: row.max_active_bookings,
      cancelCutoffMinutes: row.cancel_cutoff_minutes,
    },
    imageUrl: row.image_url ?? null,
    status: current
      ? { open: false, reason: current.reason_category, note: current.note, until: current.end }
      : { open: true },
  };
  if (row.operating_hours) {
    facility.operatingHours = row.operating_hours
      .map((h) => ({ dayOfWeek: h.day_of_week, openTime: hhmm(h.open_time), closeTime: hhmm(h.close_time) }))
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  }
  return facility;
}

// US20: adds what only admins see.
export const mapAdminFacility = (row, closures, now) => ({ ...mapFacility(row, closures, now), active: row.is_active });

// The hours format shared by update_facility and the audit log.
export const toDbHours = (hours) => hours.map((h) => ({ day: h.dayOfWeek, open: h.openTime, close: h.closeTime }));
const fromDbHours = (hours) => hours.map((h) => ({ dayOfWeek: h.day, openTime: h.open, closeTime: h.close }));

const renameKeys = (columns) => (values) =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [columns[key], value]));
export const toDbSettings = renameKeys(SETTING_COLUMNS);
export const toDbEvent = renameKeys({ ...EVENT_COLUMNS, sport: 'sport' });

// US21. Names are null when the account was deleted, or when the change was
// made outside the app (Supabase SQL editor).
export function mapAuditEntry(row) {
  const { changes, hours, ...details } = row.details;
  if (changes) {
    details.changes = Object.entries({ ...SETTING_COLUMNS, ...EVENT_COLUMNS }).filter(([, column]) => changes[column])
      .map(([field, column]) => ({ field, from: changes[column][0], to: changes[column][1] }));
  }
  if (hours) details.hours = { from: fromDbHours(hours[0]), to: fromDbHours(hours[1]) };
  return {
    id: row.id,
    at: row.created_at,
    action: row.action,
    actorName: row.actor?.full_name ?? null,
    subjectName: row.subject?.full_name ?? null,
    facilityName: row.facilities ? { en: row.facilities.name_en, ms: row.facilities.name_ms } : null,
    details,
  };
}

export function mapBooking(row) {
  return {
    id: row.id,
    reference: row.reference,
    facilityId: row.facility_id,
    facilityName: row.facilities ? { en: row.facilities.name_en, ms: row.facilities.name_ms } : undefined,
    start: row.start,
    end: row.end,
    status: row.status,
    createdAt: row.created_at,
    cancelledAt: row.cancelled_at ?? null,
    cancelReason: row.cancel_reason ?? null,
    // Also true when the admin who cancelled it has since deleted their account.
    cancelledByOther: row.status === 'cancelled' && row.cancelled_by !== row.user_id,
    cancelCutoffMinutes: row.facilities?.cancel_cutoff_minutes,
  };
}

// F6. `counts` is how full the event is, plus the caller's own place in it.
export function mapEvent(row, counts = {}) {
  return {
    id: row.id,
    title: { en: row.title_en, ms: row.title_ms },
    description: { en: row.description_en, ms: row.description_ms },
    sport: row.sport,
    facilityId: row.facility_id,
    facilityName: { en: row.facilities.name_en, ms: row.facilities.name_ms },
    start: new Date(row.starts_at).toISOString(),
    end: new Date(row.ends_at).toISOString(),
    registrationDeadline: new Date(row.registration_deadline).toISOString(),
    capacity: row.capacity,
    status: row.status,
    cancelReason: row.cancel_reason ?? null,
    registered: counts.registered ?? 0,
    waitlisted: counts.waitlisted ?? 0,
    myStatus: counts.my_status ?? null, // registered | waitlisted
    myPosition: counts.my_position ?? null, // place in the waitlist, from 1
  };
}

export const mapRegistration = (row) => ({
  name: row.user.full_name, email: row.user.email, status: row.status, registeredAt: row.created_at,
});

// US16: the app builds the text from `kind` and the booking or event.
export const mapNotice = (row) => ({
  id: row.id, kind: row.kind, at: row.created_at, read: Boolean(row.read_at),
  booking: row.booking ? mapBooking(row.booking) : null,
  event: row.event ? mapEvent(row.event) : null,
});

// US22: the user's own file, from my_data (008). It is read outside the app, so
// it has names instead of ids, and Malaysian times.
export function mapMyData({ profile: p, bookings, registrations, notices, admin_log: log }) {
  const facility = (row) => (row.name_en ? { en: row.name_en, ms: row.name_ms } : null);
  const title = (row) => (row.title_en ? { en: row.title_en, ms: row.title_ms } : null);
  return {
    timeZone: 'Asia/Kuala_Lumpur',
    account: {
      name: p.full_name, email: p.email, matricNo: p.matric_no ?? null, role: p.role, language: p.preferred_language,
      registeredAt: klIso(p.created_at), privacyNoticeAcceptedAt: klIso(p.privacy_accepted_at), lastSignedInAt: klIso(p.last_sign_in_at),
    },
    bookings: bookings.map((b) => ({
      reference: b.reference, facility: facility(b), start: klIso(b.start), end: klIso(b.end), status: b.status, bookedAt: klIso(b.created_at),
      ...(b.status === 'cancelled' ? { cancelledAt: klIso(b.cancelled_at), cancelledBy: b.cancelled_by_me ? 'you' : 'administrator', cancelReason: b.cancel_reason ?? null } : {}),
    })),
    events: registrations.map((r) => ({
      title: title(r), facility: facility(r), start: klIso(r.start), end: klIso(r.end), eventStatus: r.event_status,
      yourStatus: r.status, registeredAt: klIso(r.created_at),
    })),
    notices: notices.map((n) => ({
      sentAt: klIso(n.created_at), kind: n.kind, bookingReference: n.reference ?? null, eventTitle: title(n), readAt: klIso(n.read_at),
    })),
    ...(log.length ? {
      administratorLog: log.map((l) => ({
        at: klIso(l.created_at), action: l.action, doneByYou: l.by_me, aboutYou: l.about_me, facility: facility(l), details: l.details,
      })),
    } : {}),
  };
}

// Admin view only: who holds the booking, so the sports office can contact them.
// `holder` is null when that account has been deleted.
export function mapAdminBooking(row) {
  return { ...mapBooking(row), holder: row.holder ? { name: row.holder.full_name, email: row.holder.email } : null };
}

// US19: one facility in the usage report. Minutes, not hours, so nothing is rounded.
export const mapUsage = (row) => ({
  facilityId: row.facility_id,
  name: { en: row.name_en, ms: row.name_ms },
  hours: row.hours.map((h) => ({ hour: h.hour, openMinutes: h.open_minutes, usedMinutes: h.used_minutes })),
  events: row.events,
  bookings: row.bookings,
  cancelled: { user: row.cancelled_by_user, office: row.cancelled_by_office, closure: row.cancelled_by_closure },
});

export function mapClosure(row) {
  return {
    id: row.id,
    scope: row.scope,
    facilityId: row.facility_id,
    start: row.start,
    end: row.end,
    reasonCategory: row.reason_category,
    note: row.note,
    active: row.active,
  };
}

// PostgreSQL tstzrange text, e.g. ["2026-12-17 10:00:00+00","2026-12-17 11:00:00+00")
export function parseRange(range) {
  const m = /^[[(]"?([^",]+)"?,"?([^")]+)"?[)\]]$/.exec(String(range));
  if (!m) return { start: null, end: null };
  const iso = (s) => new Date(s.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00')).toISOString();
  return { start: iso(m[1]), end: iso(m[2]) };
}
