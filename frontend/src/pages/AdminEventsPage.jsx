import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { AdminNav } from '../components/AdminNav.jsx';
import { EventStateTag, EventTime } from '../components/EventParts.jsx';

// US17: every event, past and cancelled ones included, latest first.
export function AdminEventsPage() {
  const { token } = useAuth();
  const { t, pick, apiMessage } = useI18n();
  const [events, setEvents] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiFetch('/api/admin/events', { token }).then((d) => setEvents(d.events)).catch(setError);
  }, [token]);

  return (
    <section>
      <AdminNav />
      <p className="muted">{t('adminEv.intro')}</p>
      <p><Link to="/admin/events/new" className="primary inline">{t('adminEv.new')}</Link></p>
      {error && <p className="form-error" role="alert">{apiMessage(error)}</p>}
      {!events && !error && <p className="status">{t('common.loading')}</p>}
      {events?.length === 0 && <p className="muted">{t('event.none')}</p>}
      <ul className="booking-list">
        {events?.map((e) => (
          <li key={e.id} className="booking-card">
            <div>
              <h3>{pick(e.title)}</h3>
              <p><EventTime event={e} /> · {pick(e.facilityName)}</p>
              <p className="muted small">
                <EventStateTag event={e} /> {t('event.taken', { n: e.registered, max: e.capacity })}{e.waitlisted > 0 && ` · ${t('event.waiting', { n: e.waitlisted })}`}
              </p>
            </div>
            <Link to={`/admin/events/${e.id}`} className="secondary" aria-label={`${t('event.manage')}: ${pick(e.title)}`}>{t('event.manage')}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
