import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch, sessionStore } from '../api.js';
import { REFRESH_EARLY_MS, STORAGE_KEY } from '../lib/session.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(sessionStore.get);
  const [account, setAccount] = useState(null); // { userId, user }
  const [loginNotice, setLoginNotice] = useState(null); // text key the sign-in page shows, e.g. after a password reset
  const [failedFor, setFailedFor] = useState(null); // user id whose profile could not be loaded

  // Follow renewals and sign-outs, including those made in another tab.
  useEffect(() => {
    const onStorage = (e) => { if (e.key === STORAGE_KEY || e.key === null) setSession(sessionStore.get()); };
    window.addEventListener('storage', onStorage);
    const unsubscribe = sessionStore.subscribe(setSession);
    return () => { window.removeEventListener('storage', onStorage); unsubscribe(); };
  }, []);

  const token = session?.accessToken;
  const userId = session?.userId;
  const user = account && account.userId === userId ? account.user : null;
  const loading = Boolean(userId && !user && failedFor !== userId);

  // US05: restore the signed-in user after a page reload.
  useEffect(() => {
    if (!userId || user) return undefined;
    let ignore = false;
    setFailedFor(null);
    apiFetch('/api/auth/me', { token: sessionStore.get()?.accessToken })
      .then((data) => !ignore && setAccount({ userId, user: data.user }))
      // A network fault keeps the stored session, so reloading the page recovers.
      .catch((err) => {
        if (ignore) return;
        if (err.status === 401 || err.status === 403) sessionStore.set(null);
        else setFailedFor(userId);
      });
    return () => { ignore = true; };
  }, [userId, user]);

  // Renew on time even when the page makes no requests, so live updates carry on.
  useEffect(() => {
    if (!session?.refreshToken) return undefined;
    const wait = Math.max(session.expiresAt * 1000 - Date.now() - REFRESH_EARLY_MS, 0) + 1000;
    const id = setTimeout(() => sessionStore.fresh().catch(() => { /* the next request tries again */ }), wait);
    return () => clearTimeout(id);
  }, [session]);

  const startSession = useCallback((newSession, newUser) => {
    setLoginNotice(null);
    setAccount({ userId: newSession.userId, user: newUser });
    sessionStore.set(newSession);
  }, []);

  const logout = useCallback(() => {
    const current = sessionStore.get()?.accessToken;
    sessionStore.set(null);
    // Also end it on the server. Signing out here works even if that fails.
    if (current) apiFetch('/api/auth/logout', { method: 'POST', token: current, renew: false }).catch(() => {});
  }, []);

  // US22. The server ends every session of the account, so there is nothing left to sign out of.
  const deleteAccount = useCallback(async (password) => {
    await apiFetch('/api/account/delete', { method: 'POST', token: sessionStore.get()?.accessToken, body: { password } });
    setLoginNotice('account.deleted');
    sessionStore.set(null);
  }, []);

  // FR1.6. The server ends every session of that account. Anyone signed in on
  // this device is signed out too, so the next step is always the sign-in page.
  const resetPassword = useCallback(async (resetToken, password) => {
    await apiFetch('/api/auth/reset', { method: 'POST', body: { token: resetToken, password } });
    logout();
    setLoginNotice('reset.done');
  }, [logout]);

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
      const me = await apiFetch('/api/auth/me', { token: data.session.accessToken, renew: false });
      startSession(data.session, me.user);
    }
    return data;
  }, [startSession]);

  const value = useMemo(
    () => ({ user, token, loading, loginNotice, login, register, logout, deleteAccount, resetPassword }),
    [user, token, loading, loginNotice, login, register, logout, deleteAccount, resetPassword],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
