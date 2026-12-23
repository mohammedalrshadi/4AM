import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { apiFetch, sessionStore } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';

const NoticesContext = createContext(null);
const POLL_MS = 60_000;

// US16: the unread count for the badge. Checked on every page change, when the
// user comes back to the tab, and once a minute while the tab is visible.
export function NoticesProvider({ children }) {
  const { user } = useAuth();
  const { key } = useLocation();
  const [unread, setUnread] = useState(0);
  const latest = useRef(0); // an answer that has been overtaken is ignored
  const userId = user?.id;

  const refresh = useCallback(() => {
    const token = sessionStore.get()?.accessToken;
    if (!token || document.visibilityState === 'hidden') return;
    latest.current += 1;
    const mine = latest.current;
    apiFetch('/api/notices/unread', { token })
      .then((d) => { if (mine === latest.current) setUnread(d.unread); })
      .catch(() => { /* the badge is a hint: try again next time */ });
  }, []);

  useEffect(() => {
    latest.current += 1;
    setUnread(0);
    if (!userId) return undefined;
    const id = setInterval(refresh, POLL_MS);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [userId, refresh]);

  useEffect(() => { if (userId) refresh(); }, [userId, key, refresh]);

  const markRead = useCallback(async (ids) => {
    const d = await apiFetch('/api/notices/read', { method: 'POST', token: sessionStore.get()?.accessToken, body: { ids } });
    latest.current += 1; // counts asked for before this are out of date
    setUnread(d.unread);
  }, []);

  const value = useMemo(() => ({ unread, markRead }), [unread, markRead]);
  return <NoticesContext.Provider value={value}>{children}</NoticesContext.Provider>;
}

export const useNotices = () => useContext(NoticesContext);
