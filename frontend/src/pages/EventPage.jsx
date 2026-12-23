import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { SportTags } from '../components/FacilityTags.jsx';
import { EventStateTag, EventTime } from '../components/EventParts.jsx';
import { cancelReasonText } from '../lib/bookings.js';
import { canLeave, eventState } from '../lib/events.js';
import { formatDate, formatTime } from '../lib/time.js';

// US18: one event, with registering, the waitlist and leaving.
export function EventPage() {
  const { id } = useParams();
  const { user, token } = useAuth();
  const { t, pick, lang, apiMessage } = useI18n();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => apiFetch(`/api/events/${encodeURIComponent(id)}`, { token }).then((d) => setEvent(d.event)), [id, token]);
  useEffect(() => { load().catch(setError); }, [load]);

  const act = async (action) => {
    setBusy(true);
    setError(null);
    try {
      setEvent((await apiFetch(`/api/events/${id}/${action}`, { method: 'POST', token, body: {} })).event);
      setLeaving(false);
    } catch (err) {
      setError(err);
      load().catch(() => {}); // it filled up, closed or was cancelled meanwhile
    } finally {
      setBusy(false);
    }
  };

  if (!event) {
    return (
      <section className="panel">
        <Link to="/events" className="back-link">{t('event.back')}</Link>
        {error ? <p className="form-error" role="alert">{apiMessage(error)}</p> : <p className="status">{t('common.loading')}</p>}
      </section>
    );
  }

  const state = eventState(event);
  return (
    <section className="panel event-page">
      <Link to="/events" className="back-link">{t('event.back')}</Link>
      <div className="tag-row"><SportTags sports={[event.sport]} /><EventStateTag event={event} /></div>
      <h1>{pick(event.title)}</h1>
      {state === 'cancelled' && <p className="notice warn">{t('event.cancelledBecause', { reason: cancelReasonText(event.cancelReason ?? '', t) })}</p>}
      <p className="event-text">{pick(event.description)}</p>
      <dl className="facts">
        <dt>{t('event.when')}</dt><dd><EventTime event={event} /></dd>
        <dt>{t('event.where')}</dt><dd><Link to={`/facilities/${event.facilityId}`}>{pick(event.facilityName)}</Link></dd>
        <dt>{t('event.places')}</dt>
        <dd>{t('event.taken', { n: event.registered, max: event.capacity })}{event.waitlisted > 0 && ` · ${t('event.waiting', { n: event.waitlisted })}`}</dd>
        <dt>{t('event.deadline')}</dt><dd>{formatDate(event.registrationDeadline, lang)}, {formatTime(event.registrationDeadline, lang)}</dd>
      </dl>

      <div className="event-action" aria-live="polite">
        {error && <p className="form-error" role="alert">{apiMessage(error)}</p>}
        {event.myStatus && state !== 'cancelled' && (
          <p className={event.myStatus === 'registered' ? 'success' : 'notice'}>
            {t(event.myStatus === 'registered' ? 'event.youAreIn' : 'event.youWait', { n: event.myPosition })}
          </p>
        )}
        {!event.myStatus && (state === 'open' || state === 'full') && (
          <>
            {state === 'full' && <p className="notice">{t('event.fullText')}</p>}
            <button type="button" className="primary inline" onClick={() => act('register')} disabled={busy}>
              {t(state === 'full' ? 'event.joinWaitlist' : 'event.register')}
            </button>
          </>
        )}
        {!event.myStatus && state === 'closed' && <p className="muted">{t('event.closedText')}</p>}
        {canLeave(event) && (leaving ? (
          <div className="confirm-box" role="alertdialog" aria-label={t('event.leaveConfirm')}>
            <p>{t('event.leaveConfirm')}</p>
            <button type="button" className="danger" onClick={() => act('unregister')} disabled={busy}>{t('event.yesLeave')}</button>
            <button type="button" className="link-button dark" onClick={() => setLeaving(false)}>{t('my.keep')}</button>
          </div>
        ) : (
          <button type="button" className="secondary" onClick={() => setLeaving(true)}>{t('event.leave')}</button>
        ))}
      </div>
      {user.role === 'admin' && <p><Link to={`/admin/events/${event.id}`}>{t('event.manage')}</Link></p>}
    </section>
  );
}
