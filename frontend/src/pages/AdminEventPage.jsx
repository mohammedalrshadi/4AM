import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { AdminNav } from '../components/AdminNav.jsx';
import { EventStateTag, EventTime } from '../components/EventParts.jsx';
import { cancelReasonText } from '../lib/bookings.js';
import { eventChanges, eventState, eventToForm, newEventBody } from '../lib/events.js';
import { addDays, klToday } from '../lib/time.js';

const blankForm = () => {
  const day = addDays(klToday(), 7);
  return {
    titleEn: '', titleMs: '', descriptionEn: '', descriptionMs: '', facilityId: '', sport: '', capacity: '20',
    start: `${day}T10:00`, end: `${day}T12:00`, registrationDeadline: `${addDays(day, -1)}T18:00`,
  };
};

// US17: publish a new event (/admin/events/new), or edit one, see who
// registered and cancel it (/admin/events/:id).
export function AdminEventPage() {
  const { id } = useParams();
  return id ? <EditEvent key={id} id={id} /> : <NewEvent />;
}

function EventFields({ form, set, errors, children }) {
  const { t } = useI18n();
  const field = (name, label, control) => (
    <label key={name}>{label}{control}{errors[name] && <span className="field-error">{t(`err.${errors[name]}`)}</span>}</label>
  );
  const props = (name) => ({ name, value: form[name], 'aria-invalid': Boolean(errors[name]), onChange: (e) => set(name, e.target.value) });
  return (
    <>
      <fieldset className="pairs">
        <legend>{t('adminFac.details')}</legend>
        {field('titleEn', t('set.titleEn'), <input maxLength={120} {...props('titleEn')} />)}
        {field('titleMs', t('set.titleMs'), <input maxLength={120} {...props('titleMs')} />)}
        {field('descriptionEn', t('set.descriptionEn'), <textarea rows={3} maxLength={1000} {...props('descriptionEn')} />)}
        {field('descriptionMs', t('set.descriptionMs'), <textarea rows={3} maxLength={1000} {...props('descriptionMs')} />)}
      </fieldset>
      {children?.(field, props)}
      <fieldset>
        <legend>{t('adminEv.registration')}</legend>
        {field('capacity', t('set.capacity'), <input type="number" min={1} max={500} step={1} {...props('capacity')} />)}
        {field('registrationDeadline', `${t('set.registrationDeadline')} (MYT)`, <input type="datetime-local" {...props('registrationDeadline')} />)}
      </fieldset>
    </>
  );
}

function NewEvent() {
  const { token } = useAuth();
  const { t, pick, apiMessage } = useI18n();
  const navigate = useNavigate();
  const [facilities, setFacilities] = useState([]);
  const [form, setForm] = useState(blankForm);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch('/api/facilities', { token }).then((d) => setFacilities(d.facilities)).catch(setError);
  }, [token]);

  const sportsAt = (facilityId) => facilities.find((f) => f.id === facilityId)?.sports ?? [];
  const set = (name, value) => setForm((f) => {
    const next = { ...f, [name]: value };
    if (name === 'facilityId') next.sport = sportsAt(value).length === 1 ? sportsAt(value)[0] : '';
    return next;
  });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const d = await apiFetch('/api/events', { method: 'POST', token, body: newEventBody(form) });
      navigate(`/admin/events/${d.event.id}`, { replace: true, state: { created: true } });
    } catch (err) {
      setErrors(err.fields || {});
      setError(err);
      setBusy(false);
    }
  };

  return (
    <section>
      <AdminNav />
      <Link to="/admin/events" className="back-link">{t('event.back')}</Link>
      <form className="panel settings-form" onSubmit={submit} noValidate>
        <h2>{t('adminEv.new')}</h2>
        <EventFields form={form} set={set} errors={errors}>
          {(field, props) => (
            <fieldset>
              <legend>{t('adminEv.timeAndPlace')}</legend>
              {field('facilityId', t('admin.facility'), (
                <select {...props('facilityId')}>
                  <option value="">—</option>
                  {facilities.map((f) => <option key={f.id} value={f.id}>{pick(f.name)}</option>)}
                </select>
              ))}
              {field('sport', t('adminEv.sport'), (
                <select {...props('sport')}>
                  <option value="">—</option>
                  {sportsAt(form.facilityId).map((s) => <option key={s} value={s}>{t(`sport.${s}`)}</option>)}
                </select>
              ))}
              {field('start', `${t('admin.start')} (MYT)`, <input type="datetime-local" {...props('start')} />)}
              {field('end', `${t('admin.end')} (MYT)`, <input type="datetime-local" {...props('end')} />)}
            </fieldset>
          )}
        </EventFields>
        <p className="muted small">{t('adminEv.fixedNote')}</p>
        {error && <p className="form-error" role="alert">{apiMessage(error)}</p>}
        <button type="submit" className="primary inline" disabled={busy}>{busy ? t('admin.creating') : t('adminEv.publish')}</button>
      </form>
    </section>
  );
}

function EditEvent({ id }) {
  const { token } = useAuth();
  const { t, pick, apiMessage } = useI18n();
  const { state: routeState } = useLocation();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [form, setForm] = useState(null);
  const [people, setPeople] = useState([]);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(routeState?.created ? { ok: t('adminEv.published') } : null);
  const [reason, setReason] = useState(null); // null until the admin opens the cancel form
  const [reasonMissing, setReasonMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const loaded = useRef(false);

  const loadPeople = () => apiFetch(`/api/events/${id}/registrations`, { token }).then((d) => setPeople(d.registrations));

  useEffect(() => {
    if (loaded.current) return undefined; // a renewed session must not undo unsaved edits
    let ignore = false;
    Promise.all([apiFetch(`/api/events/${id}`, { token }), apiFetch(`/api/events/${id}/registrations`, { token })])
      .then(([e, r]) => {
        if (ignore) return;
        loaded.current = true;
        setEvent(e.event);
        setForm(eventToForm(e.event));
        setPeople(r.registrations);
      })
      .catch((err) => !ignore && setMessage({ error: err }));
    return () => { ignore = true; };
  }, [id, token]);

  // Shown once: forget it, so a reload doesn't say "published" again.
  useEffect(() => {
    if (routeState?.created) navigate('.', { replace: true, state: null });
  }, [routeState, navigate]);

  const set = (name, value) => { setMessage(null); setForm((f) => ({ ...f, [name]: value })); };

  const send = async (request, ok) => {
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      const d = await request();
      setEvent(d.event);
      setForm(eventToForm(d.event));
      setReason(null);
      setMessage({ ok });
      await loadPeople();
    } catch (err) {
      setErrors(err.fields || {});
      setMessage({ error: err });
    } finally {
      setBusy(false);
    }
  };

  const save = (e) => {
    e.preventDefault();
    const body = eventChanges(eventToForm(event), form);
    if (!body) { setErrors({}); setMessage({ ok: t('adminFac.noChanges') }); return; }
    send(() => apiFetch(`/api/events/${id}`, { method: 'PATCH', token, body }), t('adminFac.saved'));
  };
  const cancel = (e) => {
    e.preventDefault();
    if (!reason.trim()) { setReasonMissing(true); return; }
    send(() => apiFetch(`/api/events/${id}/cancel`, { method: 'POST', token, body: { reason: reason.trim() } }), t('adminEv.cancelled'));
  };

  const editable = event && ['open', 'full', 'closed'].includes(eventState(event));
  return (
    <section>
      <AdminNav />
      <Link to="/admin/events" className="back-link">{t('event.back')}</Link>
      {!event && !message?.error && <p className="status">{t('common.loading')}</p>}
      <div aria-live="polite">
        {message?.ok && <p className="success" role="status">{message.ok}</p>}
        {message?.error && <p className="form-error" role="alert">{apiMessage(message.error)}</p>}
      </div>
      {event && (
        <>
          <form className="panel settings-form" onSubmit={save} noValidate>
            <h2>{pick(event.title)}</h2>
            <p><EventStateTag event={event} /> <EventTime event={event} /> · {pick(event.facilityName)}</p>
            {event.status === 'cancelled' && <p className="notice warn">{t('event.cancelledBecause', { reason: cancelReasonText(event.cancelReason ?? '', t) })}</p>}
            {editable && (
              <>
                <EventFields form={form} set={set} errors={errors} />
                <button type="submit" className="primary inline" disabled={busy}>{t('adminFac.save')}</button>
              </>
            )}
          </form>

          <h2>{t('adminEv.people', { n: event.registered, max: event.capacity })}</h2>
          {people.length === 0 && <p className="muted">{t('adminEv.nobody')}</p>}
          <ol className="people-list">
            {people.map((p) => (
              <li key={p.email}>{p.name} · {p.email}{p.status === 'waitlisted' && <> <span className="evidence-tag">{t('event.my.waitlisted')}</span></>}</li>
            ))}
          </ol>

          {editable && (reason === null ? (
            <button type="button" className="secondary" onClick={() => { setReason(''); setReasonMissing(false); setMessage(null); }}>{t('adminEv.cancel')}</button>
          ) : (
            <form className="confirm-box" onSubmit={cancel} noValidate>
              <p>{t('adminEv.cancelConfirm')}</p>
              <label>{t('adminEv.reason')}
                <input name="eventCancelReason" value={reason} maxLength={300} aria-invalid={reasonMissing} autoFocus
                  onChange={(e) => { setReason(e.target.value); setReasonMissing(false); }} />
                {reasonMissing && <span className="field-error">{t('err.required')}</span>}
              </label>
              <button type="submit" className="danger" disabled={busy}>{t('my.yesCancel')}</button>
              <button type="button" className="link-button dark" onClick={() => setReason(null)}>{t('my.keep')}</button>
            </form>
          ))}
        </>
      )}
    </section>
  );
}
