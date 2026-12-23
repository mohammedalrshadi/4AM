import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { EventCards } from '../components/EventParts.jsx';

// F6: every upcoming event, soonest first.
export function EventsPage() {
  const { token } = useAuth();
  const { t, apiMessage } = useI18n();
  const [events, setEvents] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiFetch('/api/events', { token }).then((d) => setEvents(d.events)).catch(setError);
  }, [token]);

  return (
    <section>
      <h1>{t('event.title')}</h1>
      <p className="muted">{t('event.intro')}</p>
      {error && <p className="form-error" role="alert">{apiMessage(error)}</p>}
      {!events && !error && <p className="status">{t('common.loading')}</p>}
      {events?.length === 0 && <p className="muted">{t('event.none')}</p>}
      {events && <EventCards events={events} />}
    </section>
  );
}
