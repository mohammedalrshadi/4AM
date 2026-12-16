import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch, setUnauthorizedHandler } from '../api.js';

const STORAGE_KEY = '4sport.session';
const AuthContext = createContext(null);

function readStoredSession() {
  try {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (session?.accessToken && session.expiresAt * 1000 > Date.now()) return session;
  } catch {
    /* ignore a corrupt entry */
  }
  localStorage.removeItem(STORAGE_KEY);
  return null;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readStoredSession);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(session));

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
    setUser(null);
  }, []);

  useEffect(() => setUnauthorizedHandler(logout), [logout]);

  // US05: restore the signed-in user after a page reload.
  useEffect(() => {
    if (!session || user) return;
    apiFetch('/api/auth/me', { token: session.accessToken })
      .then((data) => setUser(data.user))
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [session, user, logout]);

  const startSession = useCallback((newSession, newUser) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newSession));
    setSession(newSession);
    setUser(newUser);
    setLoading(false);
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await apiFetch('/api/auth/login', { method: 'POST', body: { email, password } });
    startSession(data.session, data.user);
    return data.user;
  }, [startSession]);

  const register = useCallback(async (form) => {
    const { fullName, matricNo, email, password, acceptPrivacy, preferredLanguage } = form;
    const data = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: { fullName, matricNo, email, password, acceptPrivacy, preferredLanguage },
    });
    if (data.session) {
      const me = await apiFetch('/api/auth/me', { token: data.session.accessToken });
      startSession(data.session, me.user);
    }
    return data;
  }, [startSession]);

  const value = useMemo(
    () => ({ user, token: session?.accessToken, loading, login, register, logout }),
    [user, session, loading, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
