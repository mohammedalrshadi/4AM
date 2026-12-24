import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { addDays, dayOfWeek, formatDate, formatTime, klToday } from '../lib/time.js';
import { canCancelOnline } from '../lib/bookings.js';
import { watchFacility } from '../lib/realtime.js';

const POLL_SECONDS = 10;

// F3 live availability calendar + F4 booking (Sprint 2).
export function BookPage() {
  const { id } = useParams();
  const { user, token } = useAuth();
  const { t, pick, lang, apiMessage } = useI18n();
  const [params, setParams] = useSearchParams();
  const today = klToday();
  const date = params.get('date') || today;

  const [facility, setFacility] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [slots, setSlots] = useState(null);
  const [selected, setSelected] = useState([]);
  const [mode, setMode] = useState('polling');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { booking } | { error }

  useEffect(() => {
    apiFetch(`/api/facilities/${encodeURIComponent(id)}`, { token })
      .then((d) => setFacility(d.facility))
      .catch(setLoadError);
  }, [id, token]);

  const loadSlots = useCallback(() => {
    return apiFetch(`/api/facilities/${encodeURIComponent(id)}/availability?date=${date}`, { token })
      .then((d) => {
        setSlots(d.slots);
        // Drop selected slots that are no longer free (someone else booked them).
        setSelected((sel) => sel.filter((s) => d.slots.some((x) => x.start === s && x.status === 'available')));
      })
      .catch(setLoadError);
  }, [id, date, token]);

  // Only a new facility or date clears the selection; a renewed session doesn't.
  useEffect(() => {
    setSlots(null);
    setSelected([]);
  }, [id, date]);

  useEffect(() => {
    loadSlots();
    return watchFacility(id, token, { onChange: loadSlots, onMode: setMode, pollSeconds: POLL_SECONDS });
  }, [id, token, loadSlots]);

  const dates = useMemo(() => {
    if (!facility) return [];
    return Array.from({ length: facility.rules.advanceDays + 1 }, (_, i) => addDays(today, i));
  }, [facility, today]);

  if (loadError?.status === 404) return <section className="panel"><h1>{t('fac.notFound')}</h1><Link to="/facilities">{t('fac.back')}</Link></section>;
  if (loadError) return <p className="form-error" role="alert">{apiMessage(loadError)}</p>;
  if (!facility) return <p className="status">{t('common.loading')}</p>;

  const max = facility.rules.maxSlotsPerBooking;
  const index = (start) => slots.findIndex((s) => s.start === start);

  const toggle = (slot) => {
    setResult(null);
    setSelected((sel) => {
      if (sel.includes(slot.start)) {
        // Only the ends can be removed, so the selection stays continuous.
        if (slot.start === sel[0]) return sel.slice(1);
        if (slot.start === sel[sel.length - 1]) return sel.slice(0, -1);
        return [slot.start];
      }
      if (sel.length === 0 || sel.length >= max) return [slot.start];
      const i = index(slot.start);
      if (i === index(sel[sel.length - 1]) + 1) return [...sel, slot.start];
      if (i === index(sel[0]) - 1) return [slot.start, ...sel];
      return [slot.start];
    });
  };

  const book = async () => {
    setBusy(true);
    setResult(null);
    try {
      const d = await apiFetch('/api/bookings', { method: 'POST', token, body: { facilityId: facility.id, start: selected[0], slots: selected.length } });
      setResult({ booking: d.booking });
      setSelected([]);
    } catch (err) {
      setResult({ error: err });
    } finally {
      setBusy(false);
      loadSlots();
    }
  };

  const chosen = selected.map((s) => slots?.find((x) => x.start === s)).filter(Boolean);
  const { cancelCutoffMinutes } = facility.rules;
  const noCancel = chosen.length > 0 && !canCancelOnline({ start: chosen[0].start, cancelCutoffMinutes }, user.role);
  const noneFree = slots && !slots.some((s) => s.status === 'available');
  const modeText = mode === 'live' ? t('cal.live') : mode === 'paused' ? t('cal.paused', { n: POLL_SECONDS }) : t('cal.polling', { n: POLL_SECONDS });

  return (
    <section>
      <Link to={`/facilities/${facility.id}`} className="back-link">← {pick(facility.name)}</Link>
      <h1>{t('cal.title', { name: pick(facility.name) })}</h1>
      <p className={`live-indicator ${mode}`} aria-live="polite"><span aria-hidden="true">●</span> {modeText}</p>

      <h2 className="sub">{t('cal.pickDate')}</h2>
      <div className="date-strip" role="group" aria-label={t('cal.pickDate')}>
        {dates.map((d) => (
          <button key={d} type="button" aria-pressed={d === date} className={d === date ? 'date-chip active' : 'date-chip'}
            onClick={() => { setResult(null); setParams({ date: d }, { replace: true }); }}>
            <span className="dow">{d === today ? t('cal.today') : t(`day.${dayOfWeek(d)}`).slice(0, 3)}</span>
            <span className="dnum">{formatDate(d, lang, { weekday: undefined })}</span>
          </button>
        ))}
      </div>

      <h2 className="sub">{t('cal.pickSlots', { n: max })}</h2>
      <ul className="legend" aria-label={t('cal.legend')}>
        {['available', 'selected', 'mine', 'booked', 'closed', 'past'].map((s) => (
          <li key={s}><span className={`swatch slot-${s}`} aria-hidden="true" /> {t(`slot.${s}`)}</li>
        ))}
      </ul>

      {!slots && <p className="status">{t('cal.loading')}</p>}
      {slots && slots.length === 0 && <p className="status">{t('cal.closedDay')}</p>}
      {slots && slots.length > 0 && (
        <div className="slot-grid">
          {slots.map((s) => {
            const isSel = selected.includes(s.start);
            const status = isSel ? 'selected' : s.status;
            const label = s.status === 'closed' && s.reason ? `${t('slot.closed')} · ${t(`reason.${s.reason}`)}` : t(`slot.${status}`);
            return (
              <button key={s.start} type="button" className={`slot slot-${status}`}
                disabled={s.status !== 'available'} aria-pressed={s.status === 'available' ? isSel : undefined}
                onClick={() => toggle(s)}>
                <span className="slot-time">{formatTime(s.start, lang)}–{formatTime(s.end, lang)}</span>
                <span className="slot-status">{label}{s.holderName ? ` · ${s.holderName}` : ''}</span>
              </button>
            );
          })}
        </div>
      )}
      <p className="muted small">{t('cal.allTimes')}</p>

      <div className="booking-bar" aria-live="polite">
        {result?.booking && (
          <p className="success" role="status">
            {t('cal.success', { ref: result.booking.reference })} · <Link to="/my-bookings">{t('cal.viewMine')}</Link>
          </p>
        )}
        {result?.error && <p className="form-error" role="alert">{apiMessage(result.error)}</p>}
        {chosen.length > 0 ? (
          <>
            <strong>{t('cal.summary', { date: formatDate(date, lang), from: formatTime(chosen[0].start, lang), to: formatTime(chosen[chosen.length - 1].end, lang) })}</strong>
            <button type="button" className="primary inline" onClick={book} disabled={busy}>{busy ? t('cal.booking') : t('cal.confirm')}</button>
            <button type="button" className="link-button dark" onClick={() => setSelected([])}>{t('cal.clear')}</button>
            {noCancel && <p className="notice small">{t('cal.noCancel', { n: cancelCutoffMinutes / 60 })}</p>}
          </>
        ) : !result && <span className="muted">{t(noneFree ? 'cal.noneFree' : 'cal.noneSelected')}</span>}
      </div>
    </section>
  );
}
