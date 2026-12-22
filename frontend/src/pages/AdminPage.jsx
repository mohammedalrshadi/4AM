import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { AdminBookings } from '../components/AdminBookings.jsx';
import { AdminNav } from '../components/AdminNav.jsx';
import { formatDate, formatTime, isoToLocalInput, localInputToIso } from '../lib/time.js';

const REASONS = ['haze', 'maintenance', 'event', 'public_holiday', 'exam_week', 'other'];

// Admin closures: haze (Pekeliling Pentadbiran Bil. 54/2026), maintenance, events.
// Closing cancels the confirmed bookings it covers. Below them, one day's
// bookings for cancelling a single one (US14).
export function AdminPage() {
  const { token } = useAuth();
  const { t, pick, lang, apiMessage } = useI18n();
  const [facilities, setFacilities] = useState([]);
  const [closures, setClosures] = useState([]);
  const [closuresSaved, setClosuresSaved] = useState(0);
  const nextHour = new Date(Math.ceil(Date.now() / 3600000) * 3600000).toISOString();
  const [form, setForm] = useState({
    scope: 'outdoor', facilityId: '', start: isoToLocalInput(nextHour),
    end: isoToLocalInput(new Date(Date.parse(nextHour) + 4 * 3600000).toISOString()), reasonCategory: 'haze', note: '',
  });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiFetch('/api/closures', { token }).then((d) => setClosures(d.closures)).catch((err) => setMessage({ error: err }));
  }, [token]);
  useEffect(() => {
    apiFetch('/api/facilities', { token }).then((d) => setFacilities(d.facilities));
    load();
  }, [token, load]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      const d = await apiFetch('/api/closures', {
        method: 'POST', token,
        body: { ...form, facilityId: form.scope === 'facility' ? form.facilityId : null, start: localInputToIso(form.start), end: localInputToIso(form.end) },
      });
      setMessage({ ok: t('admin.created', { n: d.cancelledCount }) });
      setClosuresSaved((n) => n + 1);
      load();
    } catch (err) {
      setErrors(err.fields || {});
      setMessage({ error: err });
    } finally {
      setBusy(false);
    }
  };

  const lift = async (id) => {
    await apiFetch(`/api/closures/${id}/lift`, { method: 'POST', token, body: {} }).catch((err) => setMessage({ error: err }));
    load();
  };

  const scopeText = (c) => (c.scope === 'facility'
    ? pick(facilities.find((f) => f.id === c.facilityId)?.name) || t('admin.scope.facility')
    : t(`admin.scope.${c.scope}`));

  return (
    <section>
      <AdminNav />
      <h2>{t('admin.closures')}</h2>
      <p className="muted">{t('admin.intro')}</p>
      <form className="panel admin-form" onSubmit={submit} noValidate>
        <label>{t('admin.scope')}
          <select name="scope" value={form.scope} onChange={onChange}>
            {['outdoor', 'facility', 'all'].map((s) => <option key={s} value={s}>{t(`admin.scope.${s}`)}</option>)}
          </select>
        </label>
        {form.scope === 'facility' && (
          <label>{t('admin.facility')}
            <select name="facilityId" value={form.facilityId} onChange={onChange} aria-invalid={Boolean(errors.facilityId)}>
              <option value="">—</option>
              {facilities.map((f) => <option key={f.id} value={f.id}>{pick(f.name)}</option>)}
            </select>
            {errors.facilityId && <span className="field-error">{t(`err.${errors.facilityId}`)}</span>}
          </label>
        )}
        <label>{t('admin.start')} (MYT)<input type="datetime-local" name="start" value={form.start} onChange={onChange} /></label>
        <label>{t('admin.end')} (MYT)<input type="datetime-local" name="end" value={form.end} onChange={onChange} aria-invalid={Boolean(errors.end)} />
          {errors.end && <span className="field-error">{t(`err.${errors.end}`)}</span>}
        </label>
        <label>{t('admin.reason')}
          <select name="reasonCategory" value={form.reasonCategory} onChange={onChange}>
            {REASONS.map((r) => <option key={r} value={r}>{t(`reason.${r}`)}</option>)}
          </select>
        </label>
        <label className="wide">{t('admin.note')}<input name="note" value={form.note} onChange={onChange} placeholder={t('admin.notePlaceholder')} maxLength={300} /></label>
        <button type="submit" className="primary inline" disabled={busy}>{busy ? t('admin.creating') : t('admin.create')}</button>
        {message?.ok && <p className="success wide" role="status">{message.ok}</p>}
        {message?.error && <p className="form-error wide" role="alert">{apiMessage(message.error)}</p>}
      </form>

      <h2>{t('admin.active')}</h2>
      {closures.length === 0 && <p className="muted">{t('admin.none')}</p>}
      <ul className="booking-list">
        {closures.map((c) => (
          <li key={c.id} className="booking-card">
            <div>
              <h3>{t(`reason.${c.reasonCategory}`)} · {scopeText(c)}</h3>
              <p>{formatDate(c.start, lang)} {formatTime(c.start, lang)} → {formatDate(c.end, lang)} {formatTime(c.end, lang)}</p>
              {c.note && <p className="muted small">{c.note}</p>}
            </div>
            <button type="button" className="secondary" onClick={() => lift(c.id)}>{t('admin.lift')}</button>
          </li>
        ))}
      </ul>

      <AdminBookings facilities={facilities} version={closuresSaved} />
    </section>
  );
}
