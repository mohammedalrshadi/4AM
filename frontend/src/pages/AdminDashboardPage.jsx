import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { AdminNav } from '../components/AdminNav.jsx';
import { HourChart } from '../components/HourChart.jsx';
import { PERIODS, cancelledTotal, inHours, percent, periodDates, share, totals } from '../lib/usage.js';
import { formatDate, klToday } from '../lib/time.js';

// US19: how much the facilities are used, when, and how bookings get cancelled.
export function AdminDashboardPage() {
  const { token } = useAuth();
  const { t, pick, lang, apiMessage } = useI18n();
  const [period, setPeriod] = useState('last30');
  const [facilityId, setFacilityId] = useState('');
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let ignore = false; // a slow answer must not replace a newer one
    const { from, to } = periodDates(period, klToday());
    setError(null);
    apiFetch(`/api/admin/usage?from=${from}&to=${to}`, { token })
      .then((d) => !ignore && setReport({ ...d, period }))
      .catch((err) => !ignore && setError(err));
    return () => { ignore = true; };
  }, [period, token]);

  const facilities = report?.facilities ?? [];
  // A hidden facility is missing from periods in which nobody booked it.
  const chosen = facilities.find((f) => f.facilityId === facilityId);
  const shown = totals(chosen ? [chosen] : facilities);
  const cancelled = cancelledTotal(shown.cancelled);
  const longDate = (d) => formatDate(d, lang, { weekday: undefined, year: 'numeric' });

  return (
    <section>
      <AdminNav />
      <div className="filters">
        <label>{t('dash.period')}
          <select name="period" value={period} onChange={(e) => setPeriod(e.target.value)}>
            {PERIODS.map((p) => <option key={p} value={p}>{t(`dash.period.${p}`)}</option>)}
          </select>
        </label>
        <label>{t('admin.facility')}
          <select name="facility" value={chosen ? facilityId : ''} onChange={(e) => setFacilityId(e.target.value)}>
            <option value="">{t('dash.allFacilities')}</option>
            {facilities.map((f) => <option key={f.facilityId} value={f.facilityId}>{pick(f.name)}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="form-error" role="alert">{apiMessage(error)}</p>}
      {!report && !error && <p className="status">{t('common.loading')}</p>}
      {report && !error && (
        <div className="dashboard" aria-busy={report.period !== period}>
          {report.sample && <p className="notice">{t('dash.sample')}</p>}
          <p className="muted" aria-live="polite">{longDate(report.from)} – {longDate(report.to)}</p>
          <dl className="stat-grid">
            <Stat label={t('dash.inUse')} value={percent(shown.usedMinutes, shown.openMinutes)}
              note={t('dash.ofHours', { used: inHours(shown.usedMinutes), open: inHours(shown.openMinutes) })} />
            <Stat label={t('dash.bookings')} value={shown.bookings} note={t('dash.bookingsNote')} />
            <Stat label={t('dash.cancelled')} value={cancelled}
              note={shown.bookings ? t('dash.ofBookings', { p: percent(cancelled, shown.bookings) }) : ''} />
            <Stat label={t('nav.events')} value={shown.events} note={t('dash.eventsNote')} />
          </dl>

          <h2>{t('dash.byFacility')}</h2>
          <p className="muted small">{t('dash.shareNote')}</p>
          <FacilityBars facilities={facilities} chosen={chosen} />

          <h2>{t('dash.byHour')}{chosen && `: ${pick(chosen.name)}`}</h2>
          <HourChart hours={shown.hours} />

          <h2>{t('dash.cancellations')}</h2>
          <Cancellations facilities={chosen ? [chosen] : facilities} />
        </div>
      )}
    </section>
  );
}

function Stat({ label, value, note }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd><strong>{value}</strong><span className="muted small">{note}</span></dd>
    </div>
  );
}

// Every bar has its figures beside it, so it needs no scale or table of its own.
function FacilityBars({ facilities, chosen }) {
  const { t, pick } = useI18n();
  const rows = facilities.map((f) => ({ ...f, ...totals([f]) }))
    .sort((a, b) => share(b.usedMinutes, b.openMinutes) - share(a.usedMinutes, a.openMinutes));
  return (
    <ul className="usage-bars">
      {rows.map((f) => (
        <li key={f.facilityId} className={chosen && chosen.facilityId !== f.facilityId ? 'other' : undefined}>
          <span className="usage-name">{pick(f.name)}</span>
          <span className="usage-track" aria-hidden="true"><span style={{ width: `${share(f.usedMinutes, f.openMinutes) * 100}%` }} /></span>
          <span className="usage-value"><strong>{percent(f.usedMinutes, f.openMinutes)}</strong>{' '}
            <span className="muted small">{t('dash.ofHours', { used: inHours(f.usedMinutes), open: inHours(f.openMinutes) })}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Cancellations({ facilities }) {
  const { t, pick } = useI18n();
  const rows = facilities.filter((f) => f.bookings > 0).sort((a, b) => cancelledTotal(b.cancelled) - cancelledTotal(a.cancelled));
  if (!rows.length) return <p className="muted">{t('dash.noBookings')}</p>;
  const cells = ({ bookings, cancelled: c }) => (
    <>
      <td>{bookings}</td><td>{c.user}</td><td>{c.office}</td><td>{c.closure}</td>
      <td>{percent(cancelledTotal(c), bookings)}</td>
    </>
  );
  return (
    <div className="table-scroll" role="region" aria-label={t('dash.cancellations')} tabIndex={0}>
      <table className="figures cancellations">
        <thead>
          <tr>
            <th scope="col">{t('admin.facility')}</th>
            <th scope="col">{t('dash.bookings')}</th>
            <th scope="col">{t('dash.byUser')}</th>
            <th scope="col">{t('dash.byOffice')}</th>
            <th scope="col">{t('dash.byClosure')}</th>
            <th scope="col">{t('dash.cancelledShare')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((f) => <tr key={f.facilityId}><th scope="row">{pick(f.name)}</th>{cells(f)}</tr>)}
        </tbody>
        {rows.length > 1 && <tfoot><tr><th scope="row">{t('dash.total')}</th>{cells(totals(rows))}</tr></tfoot>}
      </table>
    </div>
  );
}
