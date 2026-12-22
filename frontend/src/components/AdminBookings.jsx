import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { formatDate, formatTime, klToday } from '../lib/time.js';

// US14: one day's bookings, each of which an admin can cancel with a reason.
// `version` changes when a closure is saved, because that cancels bookings too.
export function AdminBookings({ facilities, version }) {
  const { token } = useAuth();
  const { t, pick, lang, apiMessage } = useI18n();
  const [date, setDate] = useState(klToday);
  const [facilityId, setFacilityId] = useState('');
  const [bookings, setBookings] = useState(null);
  const [target, setTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [reasonMissing, setReasonMissing] = useState(false);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback((isStale = () => false) => {
    if (!date) return Promise.resolve(); // the date box was cleared
    const params = new URLSearchParams({ date, ...(facilityId ? { facilityId } : {}) });
    return apiFetch(`/api/admin/bookings?${params}`, { token })
      .then((d) => { if (!isStale()) setBookings(d.bookings); })
      .catch((err) => { if (!isStale()) setMessage({ error: err }); });
  }, [date, facilityId, token]);

  useEffect(() => {
    let stale = false;
    load(() => stale);
    return () => { stale = true; };
  }, [load, version]);

  const open = (id) => { setTarget(id); setReason(''); setReasonMissing(false); setMessage(null); };

  const cancel = async (e, booking) => {
    e.preventDefault();
    if (!reason.trim()) { setReasonMissing(true); return; }
    setBusy(true);
    try {
      await apiFetch(`/api/bookings/${booking.id}/cancel`, { method: 'POST', token, body: { reason: reason.trim() } });
      setTarget(null);
      setMessage({ ok: t('adminBk.done', { ref: booking.reference }) });
    } catch (err) {
      setMessage({ error: err });
    } finally {
      setBusy(false);
      load();
    }
  };

  return (
    <section className="admin-bookings">
      <h2>{t('adminBk.title')}</h2>
      <p className="muted">{t('adminBk.intro')}</p>
      <div className="filters">
        <label>{t('adminBk.date')}
          <input type="date" name="bookingDate" value={date} onChange={(e) => { setMessage(null); setDate(e.target.value); }} />
        </label>
        <label>{t('admin.facility')}
          <select name="bookingFacility" value={facilityId} onChange={(e) => { setMessage(null); setFacilityId(e.target.value); }}>
            <option value="">{t('admin.scope.all')}</option>
            {facilities.map((f) => <option key={f.id} value={f.id}>{pick(f.name)}</option>)}
          </select>
        </label>
      </div>
      {message?.ok && <p className="success" role="status">{message.ok}</p>}
      {message?.error && <p className="form-error" role="alert">{apiMessage(message.error)}</p>}
      {!bookings && !message?.error && <p className="status">{t('common.loading')}</p>}
      {bookings?.length === 0 && <p className="muted">{t('adminBk.none')}</p>}
      <ul className="booking-list">
        {bookings?.map((b) => (
          <li key={b.id} className="booking-card">
            <div>
              <h3>{pick(b.facilityName)}</h3>
              <p>{formatDate(b.start, lang)} · {formatTime(b.start, lang)}–{formatTime(b.end, lang)}</p>
              <p className="muted small">{b.holder ? `${b.holder.name} · ${b.holder.email}` : t('adminBk.deletedUser')} · {t('my.ref')} {b.reference}</p>
            </div>
            {target === b.id ? (
              <form className="confirm-box" onSubmit={(e) => cancel(e, b)} noValidate>
                <label>{t('adminBk.reason')}
                  <input name="cancelReason" value={reason} maxLength={300} aria-invalid={reasonMissing} autoFocus
                    onChange={(e) => { setReason(e.target.value); setReasonMissing(false); }} />
                  {reasonMissing && <span className="field-error">{t('err.required')}</span>}
                </label>
                <button type="submit" className="danger" disabled={busy}>{t('my.yesCancel')}</button>
                <button type="button" className="link-button dark" onClick={() => setTarget(null)}>{t('my.keep')}</button>
              </form>
            ) : Date.parse(b.start) > Date.now() && (
              <button type="button" className="secondary" onClick={() => open(b.id)}>{t('my.cancel')}</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
