import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { useNotices } from '../notices/NoticesContext.jsx';
import { cancelReasonText } from '../lib/bookings.js';
import { formatDate, formatTime } from '../lib/time.js';

// US16: what happened to the user's bookings, newest first. Opening the page
// marks what it shows as read; new ones keep their label until the next visit.
export function NoticesPage() {
  const { token } = useAuth();
  const { markRead } = useNotices();
  const { t, pick, lang, apiMessage } = useI18n();
  const { key } = useLocation();
  const [notices, setNotices] = useState(null);
  const [nextBefore, setNextBefore] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const seen = (list) => {
    const ids = list.filter((n) => !n.read).map((n) => n.id);
    if (ids.length) markRead(ids).catch(() => { /* they stay unread */ });
  };

  useEffect(() => {
    let ignore = false;
    apiFetch('/api/notices', { token }).then((d) => {
      if (ignore) return;
      setNotices(d.notices);
      setNextBefore(d.nextBefore);
      setError(null);
      seen(d.notices);
    }).catch((err) => !ignore && setError(err));
    return () => { ignore = true; };
    // `key` changes when the user clicks "Notices" again, which reloads the list.
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const more = () => {
    setBusy(true);
    apiFetch(`/api/notices?before=${nextBefore}`, { token })
      .then((d) => { setNotices((list) => [...list, ...d.notices]); setNextBefore(d.nextBefore); seen(d.notices); })
      .catch(setError).finally(() => setBusy(false));
  };

  return (
    <section>
      <h1>{t('nav.notices')}</h1>
      <p className="muted">{t('notice.intro')}</p>
      {error && <p className="form-error" role="alert">{apiMessage(error)}</p>}
      {!notices && !error && <p className="status">{t('common.loading')}</p>}
      {notices?.length === 0 && <p className="muted">{t('notice.none')} <Link to="/facilities">{t('my.find')}</Link></p>}
      <ol className="log-list">
        {notices?.map(({ id, kind, at, read, booking: b }) => (
          <li key={id} className={read ? undefined : 'unread'}>
            <p className="muted small">{formatDate(at, lang)}, {formatTime(at, lang)} {!read && <span className="status-tag open">{t('notice.new')}</span>}</p>
            <h2>{t(`notice.${kind}`)}: {pick(b.facilityName)}</h2>
            <p>{formatDate(b.start, lang)} · {formatTime(b.start, lang)}–{formatTime(b.end, lang)} <span className="muted small nowrap">· {t('my.ref')} {b.reference}</span></p>
            {kind === 'booking.cancelled' && b.cancelledByOther && (
              <>
                {b.cancelReason && <p className="notice small">{t('my.cancelledBy', { reason: cancelReasonText(b.cancelReason, t) })}</p>}
                <p><Link to={`/facilities/${b.facilityId}/book`}>{t('notice.rebook')}</Link></p>
              </>
            )}
          </li>
        ))}
      </ol>
      {nextBefore && <button type="button" className="secondary" onClick={more} disabled={busy}>{t('notice.more')}</button>}
    </section>
  );
}
