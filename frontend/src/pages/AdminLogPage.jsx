import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { AdminNav } from '../components/AdminNav.jsx';
import { cancelReasonText } from '../lib/bookings.js';
import { changedDays } from '../lib/facilityForm.js';
import { formatDate, formatTime } from '../lib/time.js';

// US21: what admins changed, newest first. Read-only.
export function AdminLogPage() {
  const { token } = useAuth();
  const { t, pick, lang, apiMessage } = useI18n();
  const [entries, setEntries] = useState(null);
  const [nextBefore, setNextBefore] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch('/api/admin/audit', { token })
      .then((d) => { setEntries(d.entries); setNextBefore(d.nextBefore); }).catch(setError);
  }, [token]);

  const more = () => {
    setBusy(true);
    apiFetch(`/api/admin/audit?before=${nextBefore}`, { token })
      .then((d) => { setEntries((e) => [...e, ...d.entries]); setNextBefore(d.nextBefore); })
      .catch(setError).finally(() => setBusy(false));
  };

  const when = (iso) => `${formatDate(iso, lang)}, ${formatTime(iso, lang)}`;
  const value = (v) => {
    if (v === null || v === '') return '—';
    return typeof v === 'boolean' ? t(v ? 'common.yes' : 'common.no') : String(v);
  };
  const change = (c) => (c.field === 'registrationDeadline' ? when : value);
  const changeLines = (d) => (d.changes ?? []).map((c) => `${t(`set.${c.field}`)}: ${change(c)(c.from)} → ${change(c)(c.to)}`);
  const lines = ({ action, details: d, subjectName }) => {
    if (action === 'facility.updated') {
      return [
        ...changeLines(d),
        ...(d.hours ? changedDays(d.hours).map((h) => `${t(`day.${h.day}`)}: ${h.from ?? t('slot.closed')} → ${h.to ?? t('slot.closed')}`) : []),
        ...(d.affected ? [t('log.affected', { n: d.affected })] : []),
      ];
    }
    if (action === 'event.updated') return [pick(d.title), ...changeLines(d)];
    if (action === 'event.created') return [pick(d.title), `${when(d.start)} → ${when(d.end)}`, `${t('set.capacity')}: ${d.capacity}`];
    if (action === 'event.cancelled') {
      return [`${pick(d.title)} · ${when(d.start)}`, `${t('admin.reason')}: ${cancelReasonText(d.reason ?? '', t)}`, t('log.notified', { n: d.notified })];
    }
    if (action === 'booking.cancelled') return [`${t('my.ref')} ${d.reference} · ${when(d.start)}`, `${t('admin.reason')}: ${d.reason}`];
    if (action === 'role.changed') return [`${subjectName ?? t('adminBk.deletedUser')}: ${t(`role.${d.from}`)} → ${t(`role.${d.to}`)}`];
    return [ // closure created or lifted
      `${t(`reason.${d.reasonCategory}`)}${d.scope === 'facility' ? '' : ` · ${t(`admin.scope.${d.scope}`)}`}`,
      `${when(d.start)} → ${when(d.end)}`,
      ...(d.note ? [d.note] : []),
      ...(d.cancelled ? [t('log.cancelled', { n: d.cancelled })] : []),
    ];
  };

  return (
    <section>
      <AdminNav />
      <p className="muted">{t('log.intro')}</p>
      {error && <p className="form-error" role="alert">{apiMessage(error)}</p>}
      {!entries && !error && <p className="status">{t('common.loading')}</p>}
      {entries?.length === 0 && <p className="muted">{t('log.none')}</p>}
      <ol className="log-list">
        {entries?.map((e) => (
          <li key={e.id}>
            <p className="muted small">{when(e.at)} · {e.actorName ?? t('log.unknownActor')}</p>
            <h2>{t(`log.${e.action}`)}{e.facilityName ? `: ${pick(e.facilityName)}` : ''}</h2>
            <ul>{lines(e).map((line) => <li key={line}>{line}</li>)}</ul>
          </li>
        ))}
      </ol>
      {nextBefore && <button type="button" className="secondary" onClick={more} disabled={busy}>{t('log.more')}</button>}
    </section>
  );
}
