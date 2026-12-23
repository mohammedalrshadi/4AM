// In-memory stand-in for Supabase, used by the tests and by `npm run dev:mock`.
// It follows the same rules as the database functions in
// database/migrations (002 to 009). SAMPLE DATA ONLY: it is not
// evidence that a real Supabase project works.
import { randomUUID } from 'node:crypto';
import { AppError } from '../errors.js';
import { roleForEmail } from '../constants.js';
import {
  mapFacility, mapAdminFacility, mapBooking, mapAdminBooking, mapClosure, mapAuditEntry, mapNotice, mapEvent, mapRegistration, mapUsage, mapMyData,
  closureApplies, toDbHours, toDbSettings, toDbEvent,
} from './mappers.js';
import { klDate, klParts, klToUtc, addDays, dayOfWeek, toMinutes } from '../time.js';

const CONTACT = { contact_email: 'pusatkecemerlangansukan.kl@utm.my', contact_phone: '03-2615 4230' };
const CAMPUS = 'UTM KL Campus, Jalan Sultan Yahya Petra';
const KSJ = 'Kolej Siswa Jaya, Taman Setapak Jaya (about 2 km from campus; student bus)';
const RULES = { slot_minutes: 60, max_slots_per_booking: 2, advance_days: 7, max_active_bookings: 2, cancel_cutoff_minutes: 120 };

const facility = (n, name_en, name_ms, sports, site, indoor, existence_confirmed, source, description_en, description_ms) => ({
  id: `22222222-0000-4000-8000-00000000000${n}`,
  name_en, name_ms, sports, site, indoor, existence_confirmed, source, description_en, description_ms,
  location: site === 'utmkl_campus' ? CAMPUS : KSJ,
  court_count: null,
  managing_unit: 'Seksyen Kecemerlangan Sukan UTM Kuala Lumpur',
  details_confirmed: false,
  image_url: null,
  is_active: true,
  hours: assumedHours(),
  ...CONTACT,
  ...RULES,
});

export function seedFacilities() {
  return [
    facility(1, 'UTM KL Football Field', 'Padang Bola Sepak UTM KL', ['football'], 'utmkl_campus', false, true, 'kl.utm.my Services & Facilities; Peta UTM KL', 'Main football field on the KL campus.', 'Padang bola sepak utama di kampus KL.'),
    facility(2, 'UTM KL Futsal Court', 'Gelanggang Futsal UTM KL', ['futsal'], 'utmkl_campus', false, true, 'kl.utm.my Services & Facilities; UTM sports unit slides', 'Used for training, co-curriculum, tournaments and rental.', 'Digunakan untuk latihan, kokurikulum, kejohanan dan sewaan.'),
    facility(3, 'UTM KL Volleyball & Basketball Court', 'Gelanggang Bola Tampar & Bola Keranjang UTM KL', ['volleyball', 'basketball'], 'utmkl_campus', false, true, 'UTM sports unit slides; Peta UTM KL', 'Shared court: a booking for either sport blocks the court.', 'Gelanggang dikongsi: tempahan untuk mana-mana sukan menutup gelanggang.'),
    facility(4, 'UTM KL Tennis Court', 'Gelanggang Tenis UTM KL', ['tennis'], 'utmkl_campus', false, true, 'Peta UTM KL', 'Tennis court shown on the UTM KL campus map.', 'Gelanggang tenis seperti dalam peta kampus UTM KL.'),
    facility(5, 'KSJ Basketball Court', 'Gelanggang Bola Keranjang KSJ', ['basketball'], 'kolej_siswa_jaya', false, true, 'Kolej Siswa Jaya profile (UTM Student Affairs)', 'Residential college court.', 'Gelanggang kolej kediaman.'),
    facility(6, 'KSJ Tennis Court', 'Gelanggang Tenis KSJ', ['tennis'], 'kolej_siswa_jaya', false, true, 'Kolej Siswa Jaya profile (UTM Student Affairs)', 'Residential college court.', 'Gelanggang kolej kediaman.'),
    facility(7, 'KSJ Futsal Court', 'Gelanggang Futsal KSJ', ['futsal'], 'kolej_siswa_jaya', false, true, 'Kolej Siswa Jaya profile; UTM News 2023', 'Hosts college tournaments such as Liga Sahur Piala Pengetua.', 'Tempat kejohanan kolej seperti Liga Sahur Piala Pengetua.'),
    facility(8, 'KSJ Badminton Court', 'Gelanggang Badminton KSJ', ['badminton'], 'kolej_siswa_jaya', true, false, 'Unofficial: student orientation guide and blog', 'Reported only by unofficial sources. Confirm with the sports office before relying on it.', 'Dilaporkan oleh sumber tidak rasmi sahaja. Sahkan dengan pejabat sukan.'),
  ];
}

// Assumed hours until confirmed: Mon–Fri 08:00–22:00, Sat–Sun 08:00–19:00.
const assumedHours = () => [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: '08:00', close: day === 0 || day === 6 ? '19:00' : '22:00' }));
const hoursOn = (f, day) => f.hours.find((h) => h.day === day);

const SAMPLE_USERS = [
  { id: 'u-student', email: 'student@graduate.utm.my', full_name: 'Siti Aminah', matric_no: 'A24MJ0001', role: 'student' },
  { id: 'u-student2', email: 'ali@graduate.utm.my', full_name: 'Ali Hassan', matric_no: 'A24MJ0002', role: 'student' },
  { id: 'u-staff', email: 'staff@utm.my', full_name: 'Lee Wei Ming', matric_no: null, role: 'staff' },
  { id: 'u-admin', email: 'admin@utm.my', full_name: 'Nurul Admin', matric_no: null, role: 'admin' },
];
export const SAMPLE_PASSWORD = 'Password123';

export function createMockServices({ now = () => Date.now(), sampleBookings = false, appUrl = 'http://localhost:5173' } = {}) {
  const facilities = seedFacilities();
  const users = new Map(SAMPLE_USERS.map((u) => [u.id, { ...u, password: SAMPLE_PASSWORD, preferred_language: 'en', created_at: new Date(now()).toISOString() }]));
  const tokens = new Map([
    ['student-token', 'u-student'], ['student2-token', 'u-student2'], ['staff-token', 'u-staff'], ['admin-token', 'u-admin'],
  ]);
  const sessions = new Map(); // access token → { expiresAt, refreshToken }; the fixed test tokens never expire
  const bookings = [];
  const closures = [];
  const auditLog = [];
  const notices = [];
  let lastNotice = 0; // like an identity column: a number is never used twice
  const events = [];
  const registrations = []; // in the order people registered
  const calls = { signUp: [] };
  const outbox = []; // emails the real service would send
  const resetLinks = new Map(); // user id → { token, sentAt }: a new link replaces the old one

  const userOf = (token) => {
    const s = sessions.get(token);
    return s && s.expiresAt * 1000 <= now() ? undefined : users.get(tokens.get(token));
  };
  // Like Supabase: a one-hour access token plus a refresh token that works once.
  function startSession(userId) {
    const accessToken = `tok-${randomUUID()}`;
    const session = { accessToken, refreshToken: `ref-${randomUUID()}`, expiresAt: Math.floor(now() / 1000) + 3600, userId };
    tokens.set(accessToken, userId);
    sessions.set(accessToken, session);
    return session;
  }
  function endSession(accessToken) {
    tokens.delete(accessToken);
    sessions.delete(accessToken);
  }
  const need = (token) => {
    const u = userOf(token);
    if (!u) throw new AppError('AUTH_REQUIRED');
    return u;
  };
  const activeFacility = (id) => facilities.find((f) => f.id === id && f.is_active);
  const activeClosures = () => closures.filter((c) => c.active && Date.parse(c.end) > now());
  const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;
  const reference = (id) => `4S-${id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
  const withFacility = (b) => {
    const { name_en, name_ms, cancel_cutoff_minutes } = facilities.find((x) => x.id === b.facility_id);
    return { ...b, facilities: { name_en, name_ms, cancel_cutoff_minutes } };
  };
  const withName = (b) => mapBooking(withFacility(b));

  const hoursRows = (f) => f.hours.map((h) => ({ day_of_week: h.day, open_time: h.open, close_time: h.close }));
  const adminView = (f) => mapAdminFacility({ ...f, operating_hours: hoursRows(f) }, activeClosures(), now());
  const needAdmin = (token) => {
    const u = need(token);
    if (u.role !== 'admin') throw new AppError('NOT_ADMIN');
    return u;
  };
  function log(actor, action, facilityId, details) {
    auditLog.push({ id: auditLog.length + 1, created_at: new Date(now()).toISOString(), actor_id: actor.id, action, facility_id: facilityId, details });
  }

  // Like the trigger in 005: what the user did themself is already read.
  function notify(userId, kind, subject, actorId) {
    const created_at = new Date(now()).toISOString();
    notices.push({ id: (lastNotice += 1), created_at, user_id: userId, kind, ...subject, read_at: userId === actorId ? created_at : null });
  }
  function cancel(b, actor, reason) {
    Object.assign(b, { status: 'cancelled', cancelled_at: new Date(now()).toISOString(), cancelled_by: actor.id, cancel_reason: reason });
    if (!b.event_id) return notify(b.user_id, 'booking.cancelled', { booking_id: b.id }, actor.id);
    // Like cancel_event_of_booking in 006: the event ends with its booking.
    const e = events.find((x) => x.id === b.event_id);
    Object.assign(e, { status: 'cancelled', cancel_reason: reason });
    const people = registrations.filter((r) => r.event_id === e.id);
    for (const r of people) notify(r.user_id, 'event.cancelled', { event_id: e.id }, actor.id);
    return log(actor, 'event.cancelled', e.facility_id, { title: titleOf(e), start: e.starts_at, reason, notified: people.length });
  }

  // Events (006)
  const titleOf = (e) => ({ en: e.title_en, ms: e.title_ms });
  const inEvent = (e, status) => registrations.filter((r) => r.event_id === e.id && r.status === status);
  const eventRow = (e) => ({ ...e, facilities: facilities.find((f) => f.id === e.facility_id) });
  function eventView(e, u) {
    const waiting = inEvent(e, 'waitlisted');
    const mine = registrations.find((r) => r.event_id === e.id && r.user_id === u.id);
    return mapEvent(eventRow(e), {
      registered: inEvent(e, 'registered').length, waitlisted: waiting.length,
      my_status: mine?.status, my_position: mine?.status === 'waitlisted' ? waiting.indexOf(mine) + 1 : null,
    });
  }
  function needEvent(id, { open = false } = {}) {
    const e = events.find((x) => x.id === id);
    if (!e) throw new AppError('EVENT_NOT_FOUND');
    if (open && e.status === 'cancelled') throw new AppError('EVENT_CANCELLED');
    if (open && Date.parse(e.starts_at) <= now()) throw new AppError('EVENT_STARTED');
    return e;
  }
  function addRegistration(e, userId) {
    const status = inEvent(e, 'registered').length < e.capacity ? 'registered' : 'waitlisted';
    registrations.push({ event_id: e.id, user_id: userId, status, created_at: new Date(now()).toISOString() });
    notify(userId, `event.${status}`, { event_id: e.id }, userId);
  }
  function promoteWaitlist(e, actorId) {
    for (const r of inEvent(e, 'waitlisted').slice(0, Math.max(0, e.capacity - inEvent(e, 'registered').length))) {
      r.status = 'registered';
      notify(r.user_id, 'event.promoted', { event_id: e.id }, actorId);
    }
  }
  function insertEvent(actorId, f, startMs, endMs, details) {
    const e = {
      id: randomUUID(), description_en: '', description_ms: '', ...toDbEvent(details), facility_id: f.id,
      starts_at: new Date(startMs).toISOString(), ends_at: new Date(endMs).toISOString(),
      status: 'published', cancel_reason: null, created_by: actorId,
    };
    events.push(e);
    insertBooking(null, f, startMs, endMs, e.id);
    return e;
  }

  function insertBooking(userId, f, startMs, endMs, eventId = null) {
    const id = randomUUID();
    const row = {
      id, reference: reference(id), facility_id: f.id, user_id: userId, event_id: eventId,
      start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString(),
      status: 'confirmed', created_at: new Date(now()).toISOString(),
      cancelled_at: null, cancelled_by: null, cancel_reason: null,
    };
    bookings.push(row);
    if (userId) notify(userId, 'booking.confirmed', { booking_id: id }, userId);
    return row;
  }

  // Like usage_report in 007, minute by minute: open during opening hours, not
  // during a closure, and always while it was used.
  function usageOf(f, from, to) {
    const inPeriod = bookings.filter((b) => b.facility_id === f.id && klDate(Date.parse(b.start)) >= from && klDate(Date.parse(b.start)) <= to);
    if (!f.is_active && !inPeriod.length) return null;
    const kept = inPeriod.filter((b) => b.status === 'confirmed');
    const closed = closures.filter((c) => closureApplies(c, f));
    const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, open_minutes: 0, used_minutes: 0 }));
    for (let day = from; day <= to; day = addDays(day, 1)) {
      const midnight = klToUtc(day);
      const minutes = new Uint8Array(1440); // 0 closed, 1 open, 2 used
      const mark = (start, end, value) => minutes.fill(value, Math.max(0, (start - midnight) / 60000), Math.max(0, (end - midnight) / 60000));
      const h = hoursOn(f, dayOfWeek(day));
      if (h) minutes.fill(1, toMinutes(h.open), toMinutes(h.close));
      for (const c of closed) mark(Date.parse(c.start), Date.parse(c.end), 0);
      for (const b of kept) mark(Date.parse(b.start), Date.parse(b.end), 2);
      minutes.forEach((value, m) => {
        const row = hours[Math.floor(m / 60)];
        if (value) row.open_minutes += 1;
        if (value === 2) row.used_minutes += 1;
      });
    }
    const made = inPeriod.filter((b) => !b.event_id);
    const cancelledFor = (b) => {
      if (b.status !== 'cancelled') return null;
      if ((b.user_id && b.cancelled_by === b.user_id) || !b.cancel_reason || b.cancel_reason === 'Account deleted') return 'user';
      return b.cancel_reason.startsWith('Closure: ') ? 'closure' : 'office';
    };
    const cancelled = (who) => made.filter((b) => cancelledFor(b) === who).length;
    return {
      facility_id: f.id, name_en: f.name_en, name_ms: f.name_ms,
      hours: hours.filter((x) => x.open_minutes),
      events: kept.length - kept.filter((b) => !b.event_id).length, bookings: made.length,
      cancelled_by_user: cancelled('user'), cancelled_by_office: cancelled('office'), cancelled_by_closure: cancelled('closure'),
    };
  }

  // The functions of 009 for the email job (src/email-job). The one-year clean-up
  // is left out: this data only lives while the program runs.
  const HOUR = 3600 * 1000;
  const startOf = (n) => Date.parse(n.booking_id ? bookings.find((b) => b.id === n.booking_id).start : events.find((e) => e.id === n.event_id).starts_at);
  const dueSoon = (start) => Date.parse(start) > now() && Date.parse(start) <= now() + 2 * HOUR;
  function stillTrue(n) {
    if (n.kind.endsWith('.cancelled')) return true;
    if (startOf(n) <= now()) return false;
    if (n.booking_id) return bookings.find((b) => b.id === n.booking_id).status === 'confirmed';
    const r = registrations.find((x) => x.event_id === n.event_id && x.user_id === n.user_id);
    return events.find((e) => e.id === n.event_id).status === 'published' && r?.status === (n.kind === 'event.waitlisted' ? 'waitlisted' : 'registered');
  }
  const emailJob = {
    async addReminders() {
      for (const b of bookings) {
        if (b.status === 'confirmed' && b.user_id && dueSoon(b.start) && Date.parse(b.created_at) < Date.parse(b.start) - 2 * HOUR
          && !notices.some((n) => n.booking_id === b.id && n.kind === 'booking.reminder')) notify(b.user_id, 'booking.reminder', { booking_id: b.id }, null);
      }
      for (const e of events.filter((x) => x.status === 'published' && dueSoon(x.starts_at))) {
        for (const r of inEvent(e, 'registered')) {
          const mine = notices.filter((n) => n.user_id === r.user_id && n.event_id === e.id);
          const toldJustNow = mine.some((n) => ['event.registered', 'event.promoted'].includes(n.kind) && Date.parse(n.created_at) >= Date.parse(e.starts_at) - 2 * HOUR);
          if (!toldJustNow && !mine.some((n) => n.kind === 'event.reminder')) notify(r.user_id, 'event.reminder', { event_id: e.id }, null);
        }
      }
    },
    async claimEmails(limit) {
      const due = notices.filter((n) => !n.emailed_at && Date.parse(n.created_at) > now() - 24 * HOUR
        && (!n.email_tries || n.email_tried_at <= now() - (10 * 60000) * 2 ** (n.email_tries - 1)) && stillTrue(n)).slice(0, limit);
      return due.map((n) => {
        Object.assign(n, { email_tries: (n.email_tries ?? 0) + 1, email_tried_at: now() });
        const u = users.get(n.user_id);
        const b = bookings.find((x) => x.id === n.booking_id);
        const e = events.find((x) => x.id === n.event_id);
        const f = facilities.find((x) => x.id === (b ?? e).facility_id);
        const byOffice = e ? n.kind === 'event.cancelled' : n.kind === 'booking.cancelled' && b.cancelled_by !== u.id;
        return {
          id: n.id, kind: n.kind, email: u.email, name: u.full_name, language: u.preferred_language, facility_en: f.name_en, facility_ms: f.name_ms,
          start: b?.start ?? e.starts_at, end: b?.end ?? e.ends_at, reference: b?.reference ?? null,
          event_id: e?.id ?? null, title_en: e?.title_en ?? null, title_ms: e?.title_ms ?? null, reason: byOffice ? (b ?? e).cancel_reason : null,
        };
      });
    },
    async emailSent(id) {
      notices.find((n) => n.id === id).emailed_at = new Date(now()).toISOString();
    },
  };

  const services = {
    emailJob,
    calls,
    outbox,
    now,
    sampleData: true,

    async signUp({ email, password, fullName, matricNo, preferredLanguage }) {
      calls.signUp.push({ email, fullName, matricNo, preferredLanguage });
      const role = roleForEmail(email);
      if (!role) throw new AppError('EMAIL_DOMAIN_NOT_ALLOWED');
      if ([...users.values()].some((u) => u.email === email)) throw new AppError('EMAIL_TAKEN');
      const id = randomUUID();
      users.set(id, { id, email, password, full_name: fullName, matric_no: role === 'student' ? matricNo : null, role, preferred_language: preferredLanguage, created_at: new Date(now()).toISOString(), privacy_accepted_at: new Date(now()).toISOString() });
      return { userId: id, session: startSession(id) };
    },

    async signIn({ email, password }) {
      const u = [...users.values()].find((x) => x.email === email && x.password === password);
      if (!u) return null;
      return startSession(u.id);
    },

    async refreshSession(refreshToken) {
      const old = [...sessions.values()].find((s) => s.refreshToken === refreshToken);
      if (!old) return null;
      endSession(old.accessToken);
      return startSession(old.userId);
    },

    async signOut(token) {
      endSession(token);
    },

    async sendPasswordReset(email) {
      const u = [...users.values()].find((x) => x.email === email);
      if (!u || now() - (resetLinks.get(u.id)?.sentAt ?? 0) < 60 * 1000) return; // Supabase: one a minute
      const token = randomUUID();
      resetLinks.set(u.id, { token, sentAt: now() });
      outbox.push({ to: email, subject: 'Reset your 4Sport password', link: `${appUrl}/reset-password#token=${token}` });
    },

    async resetPassword({ token, password }) {
      const [userId, link] = [...resetLinks].find(([, l]) => l.token === token) ?? [];
      const u = users.get(userId);
      if (!u || now() - link.sentAt >= 3600 * 1000) throw new AppError('RESET_LINK_INVALID');
      resetLinks.set(userId, { sentAt: link.sentAt }); // works once
      u.password = password;
      for (const [accessToken, id] of tokens) if (id === userId) endSession(accessToken);
    },

    async getUserFromToken(token) {
      const u = userOf(token);
      return u ? { id: u.id, email: u.email } : null;
    },

    async getProfile(token) {
      const u = userOf(token);
      if (!u) return null;
      const { password, ...profile } = u;
      return profile;
    },

    async exportMyData(token) {
      const u = need(token);
      const { password, id, ...profile } = u;
      const facilityOf = (facilityId) => {
        const f = facilities.find((x) => x.id === facilityId);
        return { name_en: f?.name_en, name_ms: f?.name_ms };
      };
      const eventOf = (eventId) => events.find((e) => e.id === eventId);
      return mapMyData({
        profile,
        bookings: bookings.filter((b) => b.user_id === id).map((b) => ({ ...b, ...facilityOf(b.facility_id), cancelled_by_me: b.cancelled_by === id })),
        registrations: registrations.filter((r) => r.user_id === id).map((r) => {
          const e = eventOf(r.event_id);
          return { ...e, ...facilityOf(e.facility_id), start: e.starts_at, end: e.ends_at, event_status: e.status, status: r.status, created_at: r.created_at };
        }),
        notices: notices.filter((n) => n.user_id === id).map((n) => ({
          ...n, reference: bookings.find((b) => b.id === n.booking_id)?.reference, title_en: eventOf(n.event_id)?.title_en, title_ms: eventOf(n.event_id)?.title_ms,
        })),
        admin_log: auditLog.filter((l) => l.actor_id === id).map((l) => ({ ...l, ...facilityOf(l.facility_id), by_me: true, about_me: false })),
      });
    },

    async deleteAccount({ email, password }) {
      const u = [...users.values()].find((x) => x.email === email && x.password === password);
      if (!u) return false;
      if (u.role === 'admin' && ![...users.values()].some((x) => x.role === 'admin' && x.id !== u.id)) throw new AppError('LAST_ADMIN');
      const at = new Date(now()).toISOString();
      for (const b of bookings) {
        if (b.user_id === u.id && b.status === 'confirmed' && Date.parse(b.start) > now()) {
          Object.assign(b, { status: 'cancelled', cancelled_at: at, cancel_reason: 'Account deleted' });
        }
        if (b.cancelled_by === u.id) b.cancelled_by = null;
        if (b.user_id === u.id) b.user_id = null;
      }
      const removeOwn = (rows) => {
        for (let i = rows.length - 1; i >= 0; i -= 1) if (rows[i].user_id === u.id) rows.splice(i, 1);
      };
      const joined = registrations.filter((r) => r.user_id === u.id).map((r) => events.find((e) => e.id === r.event_id));
      removeOwn(registrations);
      removeOwn(notices);
      users.delete(u.id);
      for (const l of auditLog) if (l.actor_id === u.id) l.actor_id = null;
      for (const e of joined) if (e.status === 'published' && Date.parse(e.starts_at) > now()) promoteWaitlist(e, u.id);
      return true;
    },

    async listFacilities(token, { sport, site, indoor, search } = {}) {
      need(token);
      const s = (search || '').toLowerCase();
      return facilities
        .filter((f) => f.is_active
          && (!sport || f.sports.includes(sport))
          && (!site || f.site === site)
          && (indoor === undefined || f.indoor === indoor)
          && (!s || f.name_en.toLowerCase().includes(s) || f.name_ms.toLowerCase().includes(s)))
        .map((f) => mapFacility(f, activeClosures(), now()));
    },

    async getFacility(token, id) {
      need(token);
      const f = activeFacility(id);
      if (!f) return null;
      return mapFacility({ ...f, operating_hours: hoursRows(f) }, activeClosures(), now());
    },

    async listAllFacilities(token) {
      needAdmin(token);
      return facilities.map(adminView);
    },

    async updateFacility(token, id, { settings, hours }) {
      const u = needAdmin(token);
      const f = facilities.find((x) => x.id === id);
      if (!f) throw new AppError('FACILITY_NOT_FOUND');
      const changes = Object.fromEntries(Object.entries(toDbSettings(settings))
        .filter(([column, value]) => f[column] !== value).map(([column, value]) => [column, [f[column], value]]));
      const newHours = hours ? toDbHours(hours).sort((a, b) => a.day - b.day) : f.hours;
      const oldHours = f.hours;
      const hoursChanged = JSON.stringify(newHours) !== JSON.stringify(oldHours);
      if (!Object.keys(changes).length && !hoursChanged) return { facility: adminView(f), affectedBookings: 0 };
      const hiding = f.is_active && changes.is_active?.[1] === false;
      for (const [column, [, value]] of Object.entries(changes)) f[column] = value;
      f.hours = newHours;
      const fits = (b) => {
        const s = klParts(Date.parse(b.start));
        const h = hoursOn(f, s.dow);
        return f.is_active && h && s.minutes >= toMinutes(h.open) && klParts(Date.parse(b.end)).minutes <= toMinutes(h.close);
      };
      const affected = hoursChanged || hiding
        ? bookings.filter((b) => b.facility_id === f.id && b.status === 'confirmed' && Date.parse(b.start) > now() && !fits(b)).length : 0;
      log(u, 'facility.updated', f.id, { changes, affected, ...(hoursChanged ? { hours: [oldHours, newHours] } : {}) });
      return { facility: adminView(f), affectedBookings: affected };
    },

    async usageReport(token, { from, to }) {
      needAdmin(token);
      return facilities.map((f) => usageOf(f, from, to)).filter(Boolean).map(mapUsage);
    },

    async listAuditLog(token, { before, limit }) {
      needAdmin(token);
      return auditLog.filter((e) => !before || e.id < before).reverse().slice(0, limit)
        .map((e) => mapAuditEntry({ ...e, actor: users.get(e.actor_id), facilities: facilities.find((f) => f.id === e.facility_id) }));
    },

    async getAvailability(token, facilityId, date) {
      const u = need(token);
      const f = activeFacility(facilityId);
      if (!f) throw new AppError('FACILITY_NOT_FOUND');
      const h = hoursOn(f, dayOfWeek(date));
      const slots = [];
      if (!h) return slots;
      for (let m = toMinutes(h.open); m + f.slot_minutes <= toMinutes(h.close); m += f.slot_minutes) {
        const s = klToUtc(date, m);
        const e = s + f.slot_minutes * 60000;
        const closure = activeClosures().find((c) => closureApplies(c, f) && overlaps(s, e, Date.parse(c.start), Date.parse(c.end)));
        const b = bookings.find((x) => x.facility_id === f.id && x.status === 'confirmed' && overlaps(s, e, Date.parse(x.start), Date.parse(x.end)));
        let status = 'available';
        if (s < now()) status = 'past';
        else if (closure || b?.event_id) status = 'closed';
        else if (b && b.user_id === u.id) status = 'mine';
        else if (b) status = 'booked';
        slots.push({
          start: new Date(s).toISOString(), end: new Date(e).toISOString(), status,
          reason: closure?.reason_category ?? (b?.event_id ? 'event' : null),
          bookingId: b && b.user_id === u.id ? b.id : null,
          holderName: b && u.role === 'admin' ? users.get(b.user_id)?.full_name ?? null : null,
        });
      }
      return slots;
    },

    async createBooking(token, { facilityId, start, slots }) {
      const u = need(token);
      const f = activeFacility(facilityId);
      if (!f) throw new AppError('FACILITY_NOT_FOUND');
      if (!Number.isInteger(slots) || slots < 1 || slots > f.max_slots_per_booking) throw new AppError('TOO_LONG');
      const s = Date.parse(start);
      if (s <= now()) throw new AppError('IN_PAST');
      const e = s + slots * f.slot_minutes * 60000;
      const ls = klParts(s);
      const le = klParts(e);
      if (ls.date > addDays(klDate(now()), f.advance_days)) throw new AppError('BEYOND_WINDOW');
      const h = hoursOn(f, ls.dow);
      const endMinutes = le.date === ls.date ? le.minutes : Infinity;
      if (!h || ls.minutes < toMinutes(h.open) || endMinutes > toMinutes(h.close)) throw new AppError('OUTSIDE_HOURS');
      if (ls.seconds !== 0 || (ls.minutes - toMinutes(h.open)) % f.slot_minutes !== 0) throw new AppError('NOT_ALIGNED');
      if (activeClosures().some((c) => closureApplies(c, f) && overlaps(s, e, Date.parse(c.start), Date.parse(c.end)))) {
        throw new AppError('FACILITY_CLOSED');
      }
      const active = bookings.filter((b) => b.user_id === u.id && b.facility_id === f.id && b.status === 'confirmed' && Date.parse(b.end) > now());
      if (active.length >= f.max_active_bookings) throw new AppError('LIMIT_REACHED');
      if (bookings.some((b) => b.facility_id === f.id && b.status === 'confirmed' && overlaps(s, e, Date.parse(b.start), Date.parse(b.end)))) {
        throw new AppError('SLOT_TAKEN');
      }
      return withName(insertBooking(u.id, f, s, e));
    },

    async listMyBookings(token) {
      const u = need(token);
      return bookings.filter((b) => b.user_id === u.id).map(withName);
    },

    async listEvents(token, { all = false } = {}) {
      const u = need(token);
      const list = events.filter((e) => all || (e.status === 'published' && Date.parse(e.ends_at) > now()))
        .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at)).map((e) => eventView(e, u));
      return all ? list.reverse() : list;
    },

    async getEvent(token, id) {
      const u = need(token);
      return eventView(needEvent(id), u);
    },

    async createEvent(token, { facilityId, start, end, ...details }) {
      const u = needAdmin(token);
      const f = activeFacility(facilityId);
      if (!f) throw new AppError('FACILITY_NOT_FOUND');
      const [s, e] = [Date.parse(start), Date.parse(end)];
      if (e <= s) throw new AppError('INVALID_RANGE');
      if (s <= now()) throw new AppError('IN_PAST');
      const [ls, le] = [klParts(s), klParts(e)];
      const h = hoursOn(f, ls.dow);
      if (!h || le.date !== ls.date || ls.minutes < toMinutes(h.open) || le.minutes > toMinutes(h.close)) throw new AppError('OUTSIDE_HOURS');
      if (activeClosures().some((c) => closureApplies(c, f) && overlaps(s, e, Date.parse(c.start), Date.parse(c.end)))) {
        throw new AppError('FACILITY_CLOSED');
      }
      if (Date.parse(details.registrationDeadline) > s) throw new AppError('DEADLINE_AFTER_START');
      if (!f.sports.includes(details.sport)) throw new AppError('INVALID_INPUT');
      if (bookings.some((b) => b.facility_id === f.id && b.status === 'confirmed' && overlaps(s, e, Date.parse(b.start), Date.parse(b.end)))) {
        throw new AppError('EVENT_CLASH');
      }
      const row = insertEvent(u.id, f, s, e, details);
      log(u, 'event.created', f.id, { title: titleOf(row), start: row.starts_at, end: row.ends_at, capacity: row.capacity });
      return eventView(row, u);
    },

    async updateEvent(token, id, details) {
      const u = needAdmin(token);
      const e = needEvent(id, { open: true });
      const values = toDbEvent(details);
      if (Date.parse(values.registration_deadline ?? e.registration_deadline) > Date.parse(e.starts_at)) throw new AppError('DEADLINE_AFTER_START');
      if ((values.capacity ?? e.capacity) < inEvent(e, 'registered').length) throw new AppError('CAPACITY_TOO_LOW');
      const changes = Object.fromEntries(Object.entries(values)
        .filter(([column, value]) => e[column] !== value).map(([column, value]) => [column, [e[column], value]]));
      if (!Object.keys(changes).length) return eventView(e, u);
      Object.assign(e, values);
      promoteWaitlist(e, u.id);
      log(u, 'event.updated', e.facility_id, { title: titleOf(e), changes });
      return eventView(e, u);
    },

    async cancelEvent(token, id, reason) {
      const u = needAdmin(token);
      const e = needEvent(id, { open: true });
      if (!reason) throw new AppError('REASON_REQUIRED');
      cancel(bookings.find((b) => b.event_id === e.id), u, reason);
      return eventView(e, u);
    },

    async registerForEvent(token, id) {
      const u = need(token);
      const e = needEvent(id);
      if (e.status === 'cancelled') throw new AppError('EVENT_CANCELLED');
      if (Date.parse(e.registration_deadline) <= now()) throw new AppError('REGISTRATION_CLOSED');
      if (registrations.some((r) => r.event_id === e.id && r.user_id === u.id)) throw new AppError('ALREADY_REGISTERED');
      addRegistration(e, u.id);
      return eventView(e, u);
    },

    async unregisterFromEvent(token, id) {
      const u = need(token);
      const e = needEvent(id, { open: true });
      const i = registrations.findIndex((r) => r.event_id === e.id && r.user_id === u.id);
      if (i < 0) throw new AppError('NOT_REGISTERED');
      registrations.splice(i, 1);
      promoteWaitlist(e, u.id);
      return eventView(e, u);
    },

    async listRegistrations(token, id) {
      needAdmin(token);
      const e = needEvent(id);
      return registrations.filter((r) => r.event_id === e.id).map((r) => mapRegistration({ ...r, user: users.get(r.user_id) }));
    },

    async listNotices(token, { before, limit }) {
      const u = need(token);
      return notices.filter((n) => n.user_id === u.id && (!before || n.id < before)).reverse().slice(0, limit)
        .map((n) => mapNotice({
          ...n,
          booking: n.booking_id && withFacility(bookings.find((b) => b.id === n.booking_id)),
          event: n.event_id && eventRow(events.find((e) => e.id === n.event_id)),
        }));
    },

    async countUnreadNotices(token) {
      const u = need(token);
      return notices.filter((n) => n.user_id === u.id && !n.read_at).length;
    },

    async markNoticesRead(token, ids) {
      const u = need(token);
      for (const n of notices) {
        if (n.user_id === u.id && !n.read_at && ids.includes(n.id)) n.read_at = new Date(now()).toISOString();
      }
    },

    async listDayBookings(token, { from, to, facilityId }) {
      needAdmin(token);
      return bookings
        .filter((b) => b.status === 'confirmed' && !b.event_id && (!facilityId || b.facility_id === facilityId)
          && overlaps(Date.parse(b.start), Date.parse(b.end), Date.parse(from), Date.parse(to)))
        .map((b) => mapAdminBooking({ ...withFacility(b), holder: users.get(b.user_id) }));
    },

    async cancelBooking(token, id, reason) {
      const u = need(token);
      const b = bookings.find((x) => x.id === id);
      const isAdmin = u.role === 'admin';
      if (!b || b.event_id || (b.user_id !== u.id && !isAdmin)) throw new AppError('BOOKING_NOT_FOUND');
      if (b.status === 'cancelled') throw new AppError('ALREADY_CANCELLED');
      if (Date.parse(b.start) <= now()) throw new AppError('BOOKING_PAST');
      if (b.user_id !== u.id) {
        if (!reason) throw new AppError('REASON_REQUIRED');
      } else if (!isAdmin) {
        const f = facilities.find((x) => x.id === b.facility_id);
        if (Date.parse(b.start) - now() < f.cancel_cutoff_minutes * 60000) throw new AppError('TOO_LATE_TO_CANCEL');
      }
      cancel(b, u, reason || null);
      if (b.user_id !== u.id) log(u, 'booking.cancelled', b.facility_id, { reference: b.reference, start: b.start, reason });
      return withName(b);
    },

    async listClosures(token) {
      need(token);
      return activeClosures().map(mapClosure);
    },

    async createClosure(token, { scope, facilityId, start, end, reasonCategory, note }) {
      const u = needAdmin(token);
      if (Date.parse(end) <= Date.parse(start)) throw new AppError('INVALID_RANGE');
      if (scope === 'facility' && !facilities.some((f) => f.id === facilityId)) throw new AppError('FACILITY_NOT_FOUND');
      const c = {
        id: randomUUID(), scope, facility_id: scope === 'facility' ? facilityId : null, start, end,
        reason_category: reasonCategory, note: note || '', active: true, created_by: u.id,
      };
      closures.push(c);
      let cancelledCount = 0;
      for (const b of bookings) {
        const f = facilities.find((x) => x.id === b.facility_id);
        if (b.status === 'confirmed' && closureApplies(c, f) && overlaps(Date.parse(b.start), Date.parse(b.end), Date.parse(start), Date.parse(end))) {
          cancel(b, u, `Closure: ${reasonCategory}${c.note ? `: ${c.note}` : ''}`);
          cancelledCount += 1;
        }
      }
      log(u, 'closure.created', c.facility_id, { scope, reasonCategory, note: c.note, start, end, cancelled: cancelledCount });
      return { closureId: c.id, cancelledCount };
    },

    async liftClosure(token, id) {
      const u = needAdmin(token);
      const c = closures.find((x) => x.id === id && x.active);
      if (!c) throw new AppError('CLOSURE_NOT_FOUND');
      c.active = false;
      log(u, 'closure.lifted', c.facility_id, { scope: c.scope, reasonCategory: c.reason_category, start: c.start, end: c.end });
      return mapClosure(c);
    },
  };

  // Demo data for `npm run dev:mock`: other people's bookings tomorrow. Every
  // one ends by 19:00, when courts close at weekends, so each day looks the same.
  if (sampleBookings) {
    const tomorrow = addDays(klDate(now()), 1);
    const futsal = facilities[1];
    const court = facilities[2];
    insertBooking('u-student2', futsal, klToUtc(tomorrow, 17 * 60), klToUtc(tomorrow, 19 * 60));
    insertBooking('u-staff', futsal, klToUtc(tomorrow, 9 * 60), klToUtc(tomorrow, 10 * 60));
    insertBooking('u-student2', court, klToUtc(tomorrow, 17 * 60), klToUtc(tomorrow, 18 * 60));
    const day = addDays(tomorrow, 4);
    const sample = insertEvent('u-admin', facilities[6], klToUtc(day, 10 * 60), klToUtc(day, 12 * 60), {
      titleEn: 'Sample event: Friendly futsal', titleMs: 'Acara contoh: Futsal persahabatan',
      descriptionEn: 'Sample data for the demo, not a real event.', descriptionMs: 'Data contoh untuk demo, bukan acara sebenar.',
      sport: 'futsal', capacity: 10, registrationDeadline: new Date(klToUtc(day, 8 * 60)).toISOString(),
    });
    addRegistration(sample, 'u-staff');

    // Made-up past use, so the dashboard has something to show: busier in the
    // evening and at the first facilities. No user, as after an account is deleted.
    const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
    const REASONS = [null, null, 'Sample: court repair', 'Closure: haze'];
    facilities.forEach((f, n) => {
      for (let ago = 1; ago <= 90; ago += 1) {
        const date = addDays(tomorrow, -1 - ago);
        const close = toMinutes(hoursOn(f, dayOfWeek(date)).close);
        HOURS.forEach((hour, i) => {
          const chance = (hour >= 17 ? 60 : 22) - n * 5;
          const roll = (ago * 37 + n * 53 + i * 71 + ago * i * 13) % 100; // the same every time
          if (roll >= chance || (hour + 1) * 60 > close) return;
          const id = randomUUID();
          const reason = REASONS[(ago + n + i) % 4];
          const gone = roll % 8 === 0;
          bookings.push({
            id, reference: reference(id), facility_id: f.id, user_id: null, event_id: null,
            start: new Date(klToUtc(date, hour * 60)).toISOString(), end: new Date(klToUtc(date, (hour + 1) * 60)).toISOString(),
            status: gone ? 'cancelled' : 'confirmed', created_at: new Date(klToUtc(date)).toISOString(),
            cancelled_at: gone ? new Date(klToUtc(date)).toISOString() : null,
            cancelled_by: gone && reason ? 'u-admin' : null, cancel_reason: gone ? reason : null,
          });
        });
      }
    });
  }

  return services;
}
