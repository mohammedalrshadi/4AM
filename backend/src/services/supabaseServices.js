import { createClient } from '@supabase/supabase-js';
import { AppError, isKnownCode } from '../errors.js';
import {
  mapFacility, mapAdminFacility, mapBooking, mapAdminBooking, mapClosure, mapAuditEntry, mapNotice, mapEvent, mapRegistration, mapUsage, mapMyData,
  parseRange, toDbHours, toDbSettings, toDbEvent,
} from './mappers.js';

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };
const FACILITY_COLUMNS = 'id, name_en, name_ms, sports, site, location, description_en, description_ms, indoor, court_count, managing_unit, contact_email, contact_phone, source, existence_confirmed, details_confirmed, slot_minutes, max_slots_per_booking, advance_days, max_active_bookings, cancel_cutoff_minutes, image_url';
const ADMIN_FACILITY_COLUMNS = `${FACILITY_COLUMNS}, is_active, operating_hours(day_of_week, open_time, close_time)`;
const EVENT_FIELDS = '*, facilities(name_en, name_ms)';
const BOOKING_COLUMNS = '*, facilities(name_en, name_ms, cancel_cutoff_minutes)';

function mapSession(session) {
  return { accessToken: session.access_token, refreshToken: session.refresh_token, expiresAt: session.expires_at, userId: session.user.id };
}

// Database functions raise their error code as the message (e.g. SLOT_TAKEN).
function rpcError(error) {
  const code = String(error?.message || '').trim();
  if (isKnownCode(code)) return new AppError(code);
  return error;
}

const withRange = (row, column) => ({ ...row, ...parseRange(row[column]) });

// Data reads and writes run as the signed-in user, so Row-Level Security and
// the database functions' own checks always apply. No service-role key.
export function createSupabaseServices({ url, anonKey }) {
  const base = createClient(url, anonKey, clientOptions);
  const asUser = (token) =>
    createClient(url, anonKey, { ...clientOptions, global: { headers: { Authorization: `Bearer ${token}` } } });

  async function activeClosures(db) {
    const { data, error } = await db.from('closures').select('*').eq('active', true);
    if (error) throw error;
    return data.map((c) => withRange(c, 'period')).filter((c) => Date.parse(c.end) > Date.now());
  }

  async function withCounts(db, rows) {
    if (!rows.length) return [];
    const { data, error } = await db.rpc('event_counts', { p_events: rows.map((r) => r.id) });
    if (error) throw error;
    const counts = new Map(data.map((c) => [c.event_id, c]));
    return rows.map((row) => mapEvent(row, counts.get(row.id)));
  }

  async function readEvent(db, id) {
    const { data, error } = await db.from('events').select(EVENT_FIELDS).eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) throw new AppError('EVENT_NOT_FOUND');
    return (await withCounts(db, [data]))[0];
  }

  // Runs one of the event functions, then returns the event as it is now.
  async function changeEvent(token, id, fn, args) {
    const db = asUser(token);
    const { data, error } = await db.rpc(fn, args);
    if (error) throw rpcError(error);
    return readEvent(db, id ?? data);
  }

  async function signIn({ email, password }) {
    const { data, error } = await base.auth.signInWithPassword({ email, password });
    if (error) {
      if (/not confirmed/i.test(error.message)) throw new AppError('EMAIL_NOT_CONFIRMED');
      if (error.status === 429) throw new AppError('TOO_MANY_TRIES');
      if (error.status >= 400 && error.status < 500) return null;
      throw error;
    }
    return mapSession(data.session);
  }

  async function signOut(token) {
    // Sends the user's own token; no service-role key is involved.
    const { error } = await base.auth.admin.signOut(token, 'local');
    if (error) throw error;
  }

  return {
    signIn,
    signOut,

    async signUp({ email, password, fullName, matricNo, preferredLanguage }) {
      const { data, error } = await base.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, matric_no: matricNo, preferred_language: preferredLanguage, privacy_accepted: 'true' },
        },
      });
      if (error) {
        if (error.code === 'weak_password') throw new AppError('PASSWORD_TOO_WEAK');
        if (/already/i.test(error.message)) throw new AppError('EMAIL_TAKEN');
        if (/domain|hook|not allowed|only utm email/i.test(error.message)) throw new AppError('EMAIL_DOMAIN_NOT_ALLOWED');
        throw error;
      }
      return { userId: data.user?.id, session: data.session ? mapSession(data.session) : null };
    },

    async refreshSession(refreshToken) {
      // A new client each time: a shared one gives every caller the refresh
      // already in flight, which could hand one user another user's session.
      const { data, error } = await createClient(url, anonKey, clientOptions).auth.refreshSession({ refresh_token: refreshToken });
      if (error) {
        if (error.status >= 400 && error.status < 500 && error.status !== 429) return null; // used, revoked or unknown
        throw error;
      }
      return data.session ? mapSession(data.session) : null;
    },

    // FR1.6. Supabase answers differently when a registered user asks twice in a
    // minute or the mail server fails. That would show who has an account, so it
    // goes to the server log and not to the visitor.
    async sendPasswordReset(email) {
      const { error } = await base.auth.resetPasswordForEmail(email);
      if (!error) return;
      if (!error.status) throw error; // Supabase itself could not be reached
      console.error(`Password reset email not sent: ${error.status} ${error.code || error.name}`);
    },

    // The link's token is only spent here, when the user submits, so mail
    // scanners that open links can't use it up.
    async resetPassword({ token, password }) {
      const { auth } = createClient(url, anonKey, clientOptions); // its own client: it holds this user's session
      const { error } = await auth.verifyOtp({ type: 'recovery', token_hash: token });
      if (error?.status === 429) throw new AppError('TOO_MANY_TRIES');
      if (error) throw error.status >= 400 && error.status < 500 ? new AppError('RESET_LINK_INVALID') : error;

      const { error: refused } = await auth.updateUser({ password });
      const { error: notEnded } = await auth.signOut({ scope: 'global' }); // whoever knew the old password is out
      if (notEnded) console.error(`Sessions not ended after a password reset: ${notEnded.status} ${notEnded.code || notEnded.name}`);
      if (!refused || refused.code === 'same_password') return; // the old password again is fine: it works
      throw refused.code === 'weak_password' ? new AppError('PASSWORD_TOO_WEAK') : refused;
    },

    async getUserFromToken(token) {
      const { data, error } = await base.auth.getUser(token);
      if (error || !data?.user) return null;
      return { id: data.user.id, email: data.user.email };
    },

    async getProfile(token, userId) {
      const { data, error } = await asUser(token)
        .from('profiles')
        .select('id, full_name, email, matric_no, role, preferred_language')
        .eq('id', userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },

    async exportMyData(token) {
      const { data, error } = await asUser(token).rpc('my_data');
      if (error) throw rpcError(error);
      return mapMyData(data);
    },

    // delete_my_account wants a password entered just now, so this signs in
    // again and uses that session. False when the password is wrong.
    async deleteAccount({ email, password }) {
      const session = await signIn({ email, password });
      if (!session) return false;
      const { error } = await asUser(session.accessToken).rpc('delete_my_account');
      if (!error) return true;
      await signOut(session.accessToken).catch(() => {}); // it expires by itself otherwise
      throw rpcError(error);
    },

    async listFacilities(token, { sport, site, indoor, search } = {}) {
      const db = asUser(token);
      let query = db.from('facilities').select(FACILITY_COLUMNS).eq('is_active', true).order('site').order('name_en');
      if (sport) query = query.contains('sports', [sport]);
      if (site) query = query.eq('site', site);
      if (indoor !== undefined) query = query.eq('indoor', indoor);
      if (search) query = query.or(`name_en.ilike.%${search.replace(/[%,()]/g, '')}%,name_ms.ilike.%${search.replace(/[%,()]/g, '')}%`);
      const [{ data, error }, closures] = await Promise.all([query, activeClosures(db)]);
      if (error) throw error;
      return data.map((row) => mapFacility(row, closures));
    },

    async getFacility(token, id) {
      const db = asUser(token);
      const [{ data, error }, closures] = await Promise.all([
        db.from('facilities')
          .select(`${FACILITY_COLUMNS}, operating_hours(day_of_week, open_time, close_time)`)
          .eq('id', id).eq('is_active', true).maybeSingle(),
        activeClosures(db),
      ]);
      if (error) throw error;
      return data ? mapFacility(data, closures) : null;
    },

    async listAllFacilities(token) {
      const db = asUser(token);
      const [{ data, error }, closures] = await Promise.all([
        db.from('facilities').select(ADMIN_FACILITY_COLUMNS).order('site', { ascending: false }).order('name_en'),
        activeClosures(db),
      ]);
      if (error) throw error;
      return data.map((row) => mapAdminFacility(row, closures));
    },

    async updateFacility(token, id, { settings, hours }) {
      const db = asUser(token);
      const { data: affectedBookings, error } = await db.rpc('update_facility', {
        p_facility: id, p_settings: toDbSettings(settings), p_hours: hours && toDbHours(hours),
      });
      if (error) throw rpcError(error);
      const [{ data: row, error: e2 }, closures] = await Promise.all([
        db.from('facilities').select(ADMIN_FACILITY_COLUMNS).eq('id', id).single(),
        activeClosures(db),
      ]);
      if (e2) throw e2;
      return { facility: mapAdminFacility(row, closures), affectedBookings };
    },

    async usageReport(token, { from, to }) {
      const { data, error } = await asUser(token).rpc('usage_report', { p_from: from, p_to: to });
      if (error) throw rpcError(error);
      return data.map(mapUsage);
    },

    async listAuditLog(token, { before, limit }) {
      let query = asUser(token).from('audit_log')
        .select('*, facilities(name_en, name_ms), actor:profiles!audit_log_actor_id_fkey(full_name), subject:profiles!audit_log_subject_id_fkey(full_name)')
        .order('id', { ascending: false }).limit(limit);
      if (before) query = query.lt('id', before);
      const { data, error } = await query;
      if (error) throw error;
      return data.map(mapAuditEntry);
    },

    async getAvailability(token, facilityId, date) {
      const { data, error } = await asUser(token).rpc('get_availability', { p_facility: facilityId, p_date: date });
      if (error) throw rpcError(error);
      return data.map((s) => ({
        start: new Date(s.slot_start).toISOString(),
        end: new Date(s.slot_end).toISOString(),
        status: s.status,
        reason: s.reason,
        bookingId: s.booking_id,
        holderName: s.holder_name,
      }));
    },

    async createBooking(token, { facilityId, start, slots }) {
      const db = asUser(token);
      const { data, error } = await db.rpc('create_booking', { p_facility: facilityId, p_start: start, p_slots: slots });
      if (error) throw rpcError(error);
      const { data: row, error: e2 } = await db.from('bookings')
        .select(BOOKING_COLUMNS).eq('id', data.id).single();
      if (e2) throw e2;
      return mapBooking(withRange(row, 'slot'));
    },

    async listMyBookings(token, userId) {
      const { data, error } = await asUser(token).from('bookings')
        .select(BOOKING_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return data.map((row) => mapBooking(withRange(row, 'slot')));
    },

    async listEvents(token, { all = false } = {}) {
      const db = asUser(token);
      let query = db.from('events').select(EVENT_FIELDS).order('starts_at', { ascending: !all }).limit(100);
      if (!all) query = query.eq('status', 'published').gt('ends_at', new Date().toISOString());
      const { data, error } = await query;
      if (error) throw error;
      return withCounts(db, data);
    },

    async getEvent(token, id) {
      return readEvent(asUser(token), id);
    },

    async createEvent(token, { facilityId, start, end, ...details }) {
      return changeEvent(token, null, 'create_event', {
        p_facility: facilityId, p_start: start, p_end: end, p_details: toDbEvent(details),
      });
    },

    async updateEvent(token, id, details) {
      return changeEvent(token, id, 'update_event', { p_event: id, p_details: toDbEvent(details) });
    },

    async cancelEvent(token, id, reason) {
      return changeEvent(token, id, 'cancel_event', { p_event: id, p_reason: reason });
    },

    async registerForEvent(token, id) {
      return changeEvent(token, id, 'register_for_event', { p_event: id });
    },

    async unregisterFromEvent(token, id) {
      return changeEvent(token, id, 'unregister_from_event', { p_event: id });
    },

    // Row-Level Security shows other people's registrations to admins only.
    async listRegistrations(token, id) {
      const db = asUser(token);
      const [{ data, error }] = await Promise.all([
        db.from('event_registrations').select('status, created_at, user:profiles(full_name, email)').eq('event_id', id).order('id'),
        readEvent(db, id),
      ]);
      if (error) throw error;
      return data.map(mapRegistration);
    },

    // Row-Level Security limits all three to the user's own notices.
    async listNotices(token, { before, limit }) {
      let query = asUser(token).from('notices').select(`*, booking:bookings(${BOOKING_COLUMNS}), event:events(${EVENT_FIELDS})`)
        .order('id', { ascending: false }).limit(limit);
      if (before) query = query.lt('id', before);
      const { data, error } = await query;
      if (error) throw error;
      return data.map((row) => mapNotice({ ...row, booking: row.booking && withRange(row.booking, 'slot') }));
    },

    async countUnreadNotices(token) {
      const { count, error } = await asUser(token).from('notices').select('id', { count: 'exact', head: true }).is('read_at', null);
      if (error) throw error;
      return count;
    },

    async markNoticesRead(token, ids) {
      const { error } = await asUser(token).from('notices')
        .update({ read_at: new Date().toISOString() }).in('id', ids).is('read_at', null);
      if (error) throw error;
    },

    // Row-Level Security lets only admins read other people's bookings and profiles.
    async listDayBookings(token, { from, to, facilityId }) {
      let query = asUser(token).from('bookings')
        .select(`${BOOKING_COLUMNS}, holder:profiles!bookings_user_id_fkey(full_name, email)`)
        .eq('status', 'confirmed').is('event_id', null).overlaps('slot', `[${from},${to})`);
      if (facilityId) query = query.eq('facility_id', facilityId);
      const { data, error } = await query;
      if (error) throw error;
      return data.map((row) => mapAdminBooking(withRange(row, 'slot')));
    },

    async cancelBooking(token, id, reason) {
      const db = asUser(token);
      const { error } = await db.rpc('cancel_booking', { p_booking: id, p_reason: reason });
      if (error) throw rpcError(error);
      const { data: row, error: e2 } = await db.from('bookings')
        .select(BOOKING_COLUMNS).eq('id', id).single();
      if (e2) throw e2;
      return mapBooking(withRange(row, 'slot'));
    },

    async listClosures(token) {
      return (await activeClosures(asUser(token))).map(mapClosure);
    },

    async createClosure(token, { scope, facilityId, start, end, reasonCategory, note }) {
      const { data, error } = await asUser(token).rpc('create_closure', {
        p_scope: scope, p_facility: facilityId, p_start: start, p_end: end,
        p_reason_category: reasonCategory, p_note: note,
      });
      if (error) throw rpcError(error);
      const row = Array.isArray(data) ? data[0] : data;
      return { closureId: row.closure_id, cancelledCount: row.cancelled_count };
    },

    async liftClosure(token, id) {
      const { data, error } = await asUser(token).rpc('lift_closure', { p_closure: id });
      if (error) throw rpcError(error);
      return mapClosure(withRange(data, 'period'));
    },
  };
}
