// In-memory stand-in for Supabase, used by the tests and by `npm run dev:mock`.
// It follows the same rules as the database functions in
// database/migrations (002 to 005). SAMPLE DATA ONLY: it is not
// evidence that a real Supabase project works.
import { randomUUID } from 'node:crypto';
import { AppError } from '../errors.js';
import { roleForEmail } from '../constants.js';
import {
  mapFacility, mapAdminFacility, mapBooking, mapAdminBooking, mapClosure, mapAuditEntry, mapNotice, closureApplies, toDbHours, toDbSettings,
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

export function createMockServices({ now = () => Date.now(), sampleBookings = false } = {}) {
  const facilities = seedFacilities();
  const users = new Map(SAMPLE_USERS.map((u) => [u.id, { ...u, password: SAMPLE_PASSWORD, preferred_language: 'en' }]));
  const tokens = new Map([
    ['student-token', 'u-student'], ['student2-token', 'u-student2'], ['staff-token', 'u-staff'], ['admin-token', 'u-admin'],
  ]);
  const sessions = new Map(); // access token → { expiresAt, refreshToken }; the fixed test tokens never expire
  const bookings = [];
  const closures = [];
  const auditLog = [];
  const notices = [];
  const calls = { signUp: [] };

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
  function notify(b, actorId) {
    const created_at = new Date(now()).toISOString();
    notices.push({
      id: notices.length + 1, created_at, user_id: b.user_id, kind: `booking.${b.status}`, booking_id: b.id,
      read_at: b.user_id === actorId ? created_at : null,
    });
  }
  function cancel(b, actorId, reason) {
    Object.assign(b, { status: 'cancelled', cancelled_at: new Date(now()).toISOString(), cancelled_by: actorId, cancel_reason: reason });
    notify(b, actorId);
  }

  function insertBooking(userId, f, startMs, endMs) {
    const id = randomUUID();
    const row = {
      id, reference: reference(id), facility_id: f.id, user_id: userId,
      start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString(),
      status: 'confirmed', created_at: new Date(now()).toISOString(),
      cancelled_at: null, cancelled_by: null, cancel_reason: null,
    };
    bookings.push(row);
    notify(row, userId);
    return row;
  }

  const services = {
    calls,
    now,

    async signUp({ email, password, fullName, matricNo, preferredLanguage }) {
      calls.signUp.push({ email, fullName, matricNo, preferredLanguage });
      const role = roleForEmail(email);
      if (!role) throw new AppError('EMAIL_DOMAIN_NOT_ALLOWED');
      if ([...users.values()].some((u) => u.email === email)) throw new AppError('EMAIL_TAKEN');
      const id = randomUUID();
      users.set(id, { id, email, password, full_name: fullName, matric_no: role === 'student' ? matricNo : null, role, preferred_language: preferredLanguage });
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
        else if (closure) status = 'closed';
        else if (b && b.user_id === u.id) status = 'mine';
        else if (b) status = 'booked';
        slots.push({
          start: new Date(s).toISOString(), end: new Date(e).toISOString(), status,
          reason: closure ? closure.reason_category : null,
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

    async listNotices(token, { before, limit }) {
      const u = need(token);
      return notices.filter((n) => n.user_id === u.id && (!before || n.id < before)).reverse().slice(0, limit)
        .map((n) => mapNotice({ ...n, booking: withFacility(bookings.find((b) => b.id === n.booking_id)) }));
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
        .filter((b) => b.status === 'confirmed' && (!facilityId || b.facility_id === facilityId)
          && overlaps(Date.parse(b.start), Date.parse(b.end), Date.parse(from), Date.parse(to)))
        .map((b) => mapAdminBooking({ ...withFacility(b), holder: users.get(b.user_id) }));
    },

    async cancelBooking(token, id, reason) {
      const u = need(token);
      const b = bookings.find((x) => x.id === id);
      const isAdmin = u.role === 'admin';
      if (!b || (b.user_id !== u.id && !isAdmin)) throw new AppError('BOOKING_NOT_FOUND');
      if (b.status === 'cancelled') throw new AppError('ALREADY_CANCELLED');
      if (Date.parse(b.start) <= now()) throw new AppError('BOOKING_PAST');
      if (b.user_id !== u.id) {
        if (!reason) throw new AppError('REASON_REQUIRED');
      } else if (!isAdmin) {
        const f = facilities.find((x) => x.id === b.facility_id);
        if (Date.parse(b.start) - now() < f.cancel_cutoff_minutes * 60000) throw new AppError('TOO_LATE_TO_CANCEL');
      }
      cancel(b, u.id, reason || null);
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
          cancel(b, u.id, `Closure: ${reasonCategory}${c.note ? `: ${c.note}` : ''}`);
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
  }

  return services;
}
