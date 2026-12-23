import { Link } from 'react-router';
import { useI18n } from '../i18n/I18nContext.jsx';
import { eventState } from '../lib/events.js';
import { formatDate, formatTime } from '../lib/time.js';
import { SportTags } from './FacilityTags.jsx';

const TAG = { open: 'open', full: 'done', closed: 'done', started: 'done', ended: 'done', cancelled: 'closed' };

export function EventStateTag({ event }) {
  const { t } = useI18n();
  const state = eventState(event);
  return <span className={`status-tag ${TAG[state]}`}>{t(`event.state.${state}`, { n: event.capacity - event.registered })}</span>;
}

export function MyEventTag({ event }) {
  const { t } = useI18n();
  if (!event.myStatus || event.status === 'cancelled') return null;
  return <span className={event.myStatus === 'registered' ? 'sport-tag' : 'evidence-tag'}>{t(`event.my.${event.myStatus}`)}</span>;
}

export function EventTime({ event }) {
  const { lang } = useI18n();
  return <>{formatDate(event.start, lang)} · {formatTime(event.start, lang)}–{formatTime(event.end, lang)}</>;
}

export function EventCards({ events }) {
  const { pick } = useI18n();
  return (
    <ul className="card-grid">
      {events.map((e) => (
        <li key={e.id}>
          <Link to={`/events/${e.id}`} className="facility-card event-card">
            <div className="tag-row"><SportTags sports={[e.sport]} /></div>
            <h3>{pick(e.title)}</h3>
            <p><EventTime event={e} /></p>
            <p className="muted">{pick(e.facilityName)}</p>
            <div className="tag-row"><EventStateTag event={e} /><MyEventTag event={e} /></div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
