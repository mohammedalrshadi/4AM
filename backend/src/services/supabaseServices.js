import { createClient } from '@supabase/supabase-js';
import { HttpError } from '../errors.js';

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };
const hhmm = (t) => (typeof t === 'string' ? t.slice(0, 5) : t);

function mapSession(session) {
  return {
    accessToken: session.access_token,
    expiresAt: session.expires_at,
    userId: session.user.id,
  };
}

function mapFacility(row) {
  return {
    id: row.id,
    name: row.name,
    sport: row.sport,
    location: row.location,
    description: row.description,
    imageUrl: row.image_url,
  };
}

// Every data read runs as the signed-in user, so Supabase Row-Level
// Security applies on top of the API's own checks. No service-role key needed.
export function createSupabaseServices({ url, anonKey }) {
  const base = createClient(url, anonKey, clientOptions);
  const asUser = (token) =>
    createClient(url, anonKey, {
      ...clientOptions,
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

  return {
    async signUp({ email, password, fullName, matricOrStaffNo }) {
      const { data, error } = await base.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName, matric_or_staff_no: matricOrStaffNo } },
      });
      if (error) {
        if (/already/i.test(error.message)) {
          throw new HttpError(409, 'An account with this email already exists');
        }
        if (error.status && error.status < 500) throw new HttpError(400, error.message);
        throw error;
      }
      return { userId: data.user?.id, session: data.session ? mapSession(data.session) : null };
    },

    async signIn({ email, password }) {
      const { data, error } = await base.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.status && error.status < 500) return null;
        throw error;
      }
      return mapSession(data.session);
    },

    async getUserFromToken(token) {
      const { data, error } = await base.auth.getUser(token);
      if (error || !data?.user) return null;
      return { id: data.user.id, email: data.user.email };
    },

    async getProfile(token, userId) {
      const { data, error } = await asUser(token)
        .from('profiles')
        .select('id, full_name, email, matric_or_staff_no, role')
        .eq('id', userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },

    async listFacilities(token, { sport } = {}) {
      let query = asUser(token)
        .from('facilities')
        .select('id, name, sport, location, description, image_url')
        .eq('is_active', true)
        .order('sport')
        .order('name');
      if (sport) query = query.eq('sport', sport);
      const { data, error } = await query;
      if (error) throw error;
      return data.map(mapFacility);
    },

    async getFacility(token, id) {
      const { data, error } = await asUser(token)
        .from('facilities')
        .select('id, name, sport, location, description, image_url, operating_hours(day_of_week, open_time, close_time)')
        .eq('id', id)
        .eq('is_active', true)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        ...mapFacility(data),
        operatingHours: (data.operating_hours || [])
          .map((h) => ({ dayOfWeek: h.day_of_week, openTime: hhmm(h.open_time), closeTime: hhmm(h.close_time) }))
          .sort((a, b) => a.dayOfWeek - b.dayOfWeek),
      };
    },
  };
}
