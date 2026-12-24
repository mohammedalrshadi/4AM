import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { formatDate, formatTime } from '../lib/time.js';
import { canCancelOnline, cancelDeadline, cancelReasonText } from '../lib/bookings.js';

// F4: My Bookings, split into upcoming and past (FR4.7), with cancellation (FR4.5).
export function MyBookingsPage() {
  const { user, token } = useAuth();
  const { t, pick, lang, apiMessage } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => apiFetch('/api/bookings/me', { token }).then(setData).catch(setError), [token]);
  useEffect(() => { load(); }, [load]);

  const cancel = async (id) => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/bookings/${id}/cancel`, { method: 'POST', token, body: {} });
      setConfirming(null);
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const when = (b) => `${formatDate(b.start, lang)} · ${formatTime(b.start, lang)}–${formatTime(b.end, lang)}`;

  return (
    <section>
      <h1>{t('my.title')}</h1>
      {error && <p className="form-error" role="alert">{apiMessage(error)}</p>}
      {!data && !error && <p className="status">{t('common.loading')}</p>}
      {data && (
        <>
          <h2>{t('my.upcoming')}</h2>
          {data.upcoming.length === 0 && <p className="muted">{t('my.none')} <Link to="/facilities">{t('my.find')}</Link></p>}
          <ul className="booking-list">
            {data.upcoming.map((b) => (
              <li key={b.id} className="booking-card">
                <div>
                  <h3>{pick(b.facilityName)}</h3>
                  <p>{when(b)}</p>
                  <p className="muted small">{t('my.ref')} {b.reference} · <span className="status-tag open">{t('status.confirmed')}</span></p>
                  <p className="muted small">{t(canCancelOnline(b, user.role) ? 'my.cutoff' : 'my.cutoffPassed', { date: formatDate(cancelDeadline(b), lang), time: formatTime(cancelDeadline(b), lang) })}</p>
                </div>
                {canCancelOnline(b, user.role) && (confirming === b.id ? (
                  <div className="confirm-box" role="alertdialog" aria-label={t('my.cancelConfirm')}>
                    <p>{t('my.cancelConfirm')}</p>
                    <button type="button" className="danger" onClick={() => cancel(b.id)} disabled={busy}>{t('my.yesCancel')}</button>
                    <button type="button" className="link-button dark" onClick={() => setConfirming(null)}>{t('my.keep')}</button>
                  </div>
                ) : (
                  <button type="button" className="secondary" onClick={() => setConfirming(b.id)}>{t('my.cancel')}</button>
                ))}
              </li>
            ))}
          </ul>

          <h2>{t('my.past')}</h2>
          {data.past.length === 0 && <p className="muted">{t('my.nonePast')}</p>}
          <ul className="booking-list past">
            {data.past.map((b) => (
              <li key={b.id} className="booking-card">
                <div>
                  <h3>{pick(b.facilityName)}</h3>
                  <p>{when(b)}</p>
                  <p className="muted small">{t('my.ref')} {b.reference} · <span className={`status-tag ${b.status === 'cancelled' ? 'closed' : 'done'}`}>
                    {b.status === 'cancelled' ? t('status.cancelled') : t('status.completed')}</span></p>
                  {b.cancelledByOther && b.cancelReason && <p className="notice small">{t('my.cancelledBy', { reason: cancelReasonText(b.cancelReason, t) })}</p>}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
