import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { useNotices } from '../notices/NoticesContext.jsx';
import { cancelReasonText } from '../lib/bookings.js';
import { formatDate, formatTime } from '../lib/time.js';

// US16: what happened to the user's bookings and events, newest first. Opening the page
// marks what it shows as read; new ones keep their label until the next visit.
export function NoticesPage() {
  const { token } = useAuth();
  const { markRead } = useNotices();
  const { t, apiMessage } = useI18n();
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
        {notices?.map((n) => <Notice key={n.id} notice={n} />)}
      </ol>
      {nextBefore && <button type="button" className="secondary" onClick={more} disabled={busy}>{t('notice.more')}</button>}
    </section>
  );
}

function Notice({ notice: { kind, at, read, booking, event } }) {
  const { t, pick, lang } = useI18n();
  const about = booking ?? event;
  const byOffice = kind === 'event.cancelled' || (kind === 'booking.cancelled' && booking.cancelledByOther);
  return (
    <li className={read ? undefined : 'unread'}>
      <p className="muted small">{formatDate(at, lang)}, {formatTime(at, lang)} {!read && <span className="status-tag open">{t('notice.new')}</span>}</p>
      <h2>{t(`notice.${kind}`)}: {pick(event ? event.title : booking.facilityName)}</h2>
      <p>
        {formatDate(about.start, lang)} · {formatTime(about.start, lang)}–{formatTime(about.end, lang)}{' '}
        <span className="muted small nowrap">· {event ? pick(event.facilityName) : `${t('my.ref')} ${booking.reference}`}</span>
      </p>
      {byOffice && about.cancelReason && <p className="notice small">{t('my.cancelledBy', { reason: cancelReasonText(about.cancelReason, t) })}</p>}
      {event && <p><Link to={`/events/${event.id}`}>{t('event.view')}</Link></p>}
      {booking && byOffice && <p><Link to={`/facilities/${booking.facilityId}/book`}>{t('notice.rebook')}</Link></p>}
    </li>
  );
}
