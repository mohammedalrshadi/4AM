import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { EventCards, EventTime, MyEventTag } from '../components/EventParts.jsx';
import { comingUp } from '../lib/events.js';

// The first page after signing in: what the user has coming up, and the next events (US17).
export function HomePage() {
  const { user, token } = useAuth();
  const { t, pick, apiMessage } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let ignore = false;
    Promise.all([apiFetch('/api/bookings/me', { token }), apiFetch('/api/events', { token })])
      .then(([b, e]) => !ignore && setData({ bookings: b.upcoming, events: e.events }))
      .catch((err) => !ignore && setError(err));
    return () => { ignore = true; };
  }, [token]);

  const next = data ? comingUp(data.bookings, data.events) : [];

  return (
    <section className="home">
      <h1>{t('home.hello', { name: user.fullName || user.email })}</h1>
      <p className="home-actions">
        <Link to="/facilities" className="primary inline">{t('fac.book')}</Link>
        <Link to="/events" className="secondary">{t('home.allEvents')}</Link>
      </p>
      {error && <p className="form-error" role="alert">{apiMessage(error)}</p>}
      {!data && !error && <p className="status">{t('common.loading')}</p>}
      {data && (
        <>
          <h2>{t('home.next')}</h2>
          {next.length === 0 && <p className="muted">{t('home.nothing')}</p>}
          <ul className="booking-list">
            {next.map(({ key, booking, event }) => (
              <li key={key} className="booking-card">
                <div>
                  <h3>{pick(event ? event.title : booking.facilityName)}</h3>
                  <p><EventTime event={event ?? booking} /></p>
                  {event && <p className="muted small">{pick(event.facilityName)} <MyEventTag event={event} /></p>}
                </div>
                <Link to={event ? `/events/${event.id}` : '/my-bookings'}>{t(event ? 'event.view' : 'cal.viewMine')}</Link>
              </li>
            ))}
          </ul>
          <h2>{t('home.events')}</h2>
          {data.events.length === 0 && <p className="muted">{t('event.none')}</p>}
          <EventCards events={data.events.slice(0, 3)} />
        </>
      )}
    </section>
  );
}
