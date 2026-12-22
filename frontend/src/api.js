import { createSessionStore } from './lib/session.js';

const BASE_URL = import.meta.env.VITE_API_URL || '';

export class ApiError extends Error {
  constructor(status, body = {}) {
    super(body.error || 'Something went wrong');
    this.status = status;
    this.code = body.code;
    this.messageMs = body.errorMs;
    this.fields = body.fields || {};
  }
}

async function request(path, { method = 'GET', body, token } = {}) {
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, {});
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const sessionStore = createSessionStore({
  storage: localStorage,
  renew: async (refreshToken) => (await request('/api/auth/refresh', { method: 'POST', body: { refreshToken } })).session,
  lock: navigator.locks ? (fn) => navigator.locks.request('4sport.session', fn) : undefined,
});

// With a `token`, the request uses the newest session, renews it when it has
// expired (US05), and signs the user out only when it can't be renewed.
// `renew: false` sends exactly the token given.
export async function apiFetch(path, { renew = true, ...options } = {}) {
  if (!options.token || !renew) return request(path, options);
  const session = await sessionStore.fresh();
  const token = session?.accessToken ?? options.token;
  try {
    return await request(path, { ...options, token });
  } catch (err) {
    if (err.status !== 401) throw err;
    const renewed = await sessionStore.fresh(token);
    if (!renewed) {
      sessionStore.set(null);
      throw err;
    }
    return request(path, { ...options, token: renewed.accessToken });
  }
}
