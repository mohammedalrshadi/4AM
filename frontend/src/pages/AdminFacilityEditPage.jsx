import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { AdminNav } from '../components/AdminNav.jsx';
import { toForm, toUpdate } from '../lib/facilityForm.js';

// US20: edit one facility's details, booking rules and opening hours.
export function AdminFacilityEditPage() {
  const { id } = useParams();
  const { token } = useAuth();
  const { t, pick, apiMessage } = useI18n();
  const [facility, setFacility] = useState(null);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const loadedId = useRef(null);

  useEffect(() => {
    if (loadedId.current === id) return undefined; // a renewed session must not undo unsaved edits
    let ignore = false;
    apiFetch('/api/admin/facilities', { token }).then((d) => {
      if (ignore) return;
      const found = d.facilities.find((f) => f.id === id);
      if (!found) { setNotFound(true); return; }
      loadedId.current = id;
      setFacility(found);
      setForm(toForm(found));
    }).catch((err) => !ignore && setMessage({ error: err }));
    return () => { ignore = true; };
  }, [id, token]);

  const set = (name, value) => { setMessage(null); setForm((f) => ({ ...f, [name]: value })); };
  const setDay = (day, change) => set('hours', form.hours.map((h) => (h.dayOfWeek === day ? { ...h, ...change } : h)));

  const save = async (e) => {
    e.preventDefault();
    setErrors({});
    const update = toUpdate(toForm(facility), form);
    if (!update) { setMessage({ ok: t('adminFac.noChanges') }); return; }
    setBusy(true);
    setMessage(null);
    try {
      const d = await apiFetch(`/api/admin/facilities/${id}`, { method: 'PATCH', token, body: update });
      setFacility(d.facility);
      setForm(toForm(d.facility));
      setMessage({ ok: t('adminFac.saved'), affected: d.affectedBookings });
    } catch (err) {
      setErrors(err.fields || {});
      setMessage({ error: err });
    } finally {
      setBusy(false);
    }
  };

  const errorText = (name) => errors[name] && <span className="field-error">{t(`err.${errors[name]}`)}</span>;
  const text = (name, props = {}) => (
    <label>{t(`set.${name}`)}
      <input name={name} value={form[name]} aria-invalid={Boolean(errors[name])} onChange={(e) => set(name, e.target.value)} {...props} />
      {errorText(name)}
    </label>
  );
  const area = (name) => (
    <label>{t(`set.${name}`)}
      <textarea name={name} rows={3} maxLength={1000} value={form[name]} aria-invalid={Boolean(errors[name])} onChange={(e) => set(name, e.target.value)} />
      {errorText(name)}
    </label>
  );
  const number = (name, min, max, props = {}) => text(name, { type: 'number', min, max, step: 1, ...props });
  const check = (name) => (
    <label className="check"><input type="checkbox" name={name} checked={form[name]} onChange={(e) => set(name, e.target.checked)} /> {t(`set.${name}`)}</label>
  );

  return (
    <section>
      <AdminNav />
      <Link to="/admin/facilities" className="back-link">{t('fac.back')}</Link>
      {notFound && <p className="form-error" role="alert">{t('fac.notFound')}</p>}
      {!form && !notFound && !message && <p className="status">{t('common.loading')}</p>}
      {form && (
        <form className="panel settings-form" onSubmit={save} noValidate>
          <h2>{pick(facility.name)}</h2>

          <fieldset>
            <legend>{t('adminFac.details')}</legend>
            {text('nameEn', { maxLength: 120 })}
            {text('nameMs', { maxLength: 120 })}
            {area('descriptionEn')}
            {area('descriptionMs')}
            {text('location', { maxLength: 200 })}
            {text('source', { maxLength: 300 })}
            {text('contactEmail', { type: 'email', maxLength: 200 })}
            {text('contactPhone', { maxLength: 40 })}
            {number('courtCount', 1, 50)}
          </fieldset>

          <fieldset>
            <legend>{t('fac.rules')}</legend>
            <label>{t('set.slotMinutes')}
              <select name="slotMinutes" value={form.slotMinutes} onChange={(e) => set('slotMinutes', e.target.value)}>
                {['30', '60', '90', '120'].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
            {number('maxSlotsPerBooking', 1, 4)}
            {number('advanceDays', 0, 60)}
            {number('maxActiveBookings', 1, 10)}
            <label>{t('adminFac.cutoffHours')}
              <input type="number" name="cancelCutoffHours" min={0} max={168} step={0.5} value={form.cancelCutoffHours}
                aria-invalid={Boolean(errors.cancelCutoffMinutes)} onChange={(e) => set('cancelCutoffHours', e.target.value)} />
              {errorText('cancelCutoffMinutes')}
            </label>
          </fieldset>

          <fieldset className="hours-field">
            <legend>{t('fac.hours')}</legend>
            {form.hours.map((h) => {
              const day = t(`day.${h.dayOfWeek}`);
              const error = errors[`hours.${h.dayOfWeek}`];
              return (
                <div key={h.dayOfWeek} className="hours-row">
                  <label className="check"><input type="checkbox" name={`open-${h.dayOfWeek}`} checked={h.open} onChange={(e) => setDay(h.dayOfWeek, { open: e.target.checked })} /> {day}</label>
                  {h.open ? (
                    <span className="times">
                      <input type="time" name={`from-${h.dayOfWeek}`} aria-label={`${day}: ${t('admin.start')}`} value={h.openTime} aria-invalid={Boolean(error)} onChange={(e) => setDay(h.dayOfWeek, { openTime: e.target.value })} />
                      –
                      <input type="time" name={`to-${h.dayOfWeek}`} aria-label={`${day}: ${t('admin.end')}`} value={h.closeTime} aria-invalid={Boolean(error)} onChange={(e) => setDay(h.dayOfWeek, { closeTime: e.target.value })} />
                    </span>
                  ) : <span className="muted">{t('slot.closed')}</span>}
                  {error && <span className="field-error">{t(`err.${error}`)}</span>}
                </div>
              );
            })}
            {errorText('hours')}
          </fieldset>

          <fieldset>
            <legend>{t('adminFac.status')}</legend>
            {check('active')}
            {check('indoor')}
            {check('existenceConfirmed')}
            {check('detailsConfirmed')}
          </fieldset>

          <p className="muted small">{t('adminFac.note')}</p>
          <div aria-live="polite">
            {message?.ok && <p className="success" role="status">{message.ok}</p>}
            {message?.affected > 0 && <p className="notice">{t('adminFac.affected', { n: message.affected })} <Link to="/admin">{t('admin.tab.closures')}</Link></p>}
            {message?.error && <p className="form-error" role="alert">{apiMessage(message.error)}</p>}
          </div>
          <button type="submit" className="primary inline" disabled={busy}>{busy ? t('admin.creating') : t('adminFac.save')}</button>
        </form>
      )}
      {!form && message?.error && <p className="form-error" role="alert">{apiMessage(message.error)}</p>}
    </section>
  );
}
