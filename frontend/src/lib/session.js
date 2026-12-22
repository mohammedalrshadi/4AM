// Keeps the user signed in (US05). An access token lasts about an hour, so it
// is swapped for a new one with the refresh token shortly before it expires,
// or when the API says it has expired.
export const STORAGE_KEY = '4sport.session';
export const REFRESH_EARLY_MS = 60 * 1000;

const expiresMs = (s) => s.expiresAt * 1000;

// `renew(refreshToken)` calls the API and returns the new session.
// `lock(fn)` makes browser tabs take turns: a refresh token works only once.
export function createSessionStore({ storage, renew, lock = (fn) => fn(), now = () => Date.now() }) {
  const listeners = new Set();
  let pending = null;

  function get() {
    try {
      const s = JSON.parse(storage.getItem(STORAGE_KEY));
      if (s?.accessToken && (s.refreshToken || expiresMs(s) > now())) return s;
    } catch {
      /* ignore a corrupt entry */
    }
    return null;
  }

  function set(session) {
    if (session) storage.setItem(STORAGE_KEY, JSON.stringify(session));
    else storage.removeItem(STORAGE_KEY);
    listeners.forEach((fn) => fn(session));
  }

  async function renewNow(rejectedToken) {
    const s = get(); // read again: another tab may have renewed or signed out
    if (!s) return null;
    const stillGood = expiresMs(s) - now() > REFRESH_EARLY_MS;
    if (stillGood && s.accessToken !== rejectedToken) return s;
    if (!s.refreshToken) return rejectedToken ? null : s;
    try {
      const next = await renew(s.refreshToken);
      if (get()?.refreshToken !== s.refreshToken) return get(); // signed out meanwhile
      set(next);
      return next;
    } catch (err) {
      if (err.status === 401) {
        if (get()?.refreshToken === s.refreshToken) set(null);
        return null;
      }
      if (!rejectedToken && expiresMs(s) > now()) return s; // API unreachable, token still valid
      throw err;
    }
  }

  // The current session, renewed first if needed; null when signed out.
  // Pass `rejectedToken` when the API has refused that access token.
  async function fresh(rejectedToken) {
    const s = get();
    if (!s) return null;
    if (!rejectedToken && expiresMs(s) - now() > REFRESH_EARLY_MS) return s;
    pending ??= Promise.resolve(lock(() => renewNow(rejectedToken))).finally(() => { pending = null; });
    return pending;
  }

  return {
    get,
    set,
    fresh,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
