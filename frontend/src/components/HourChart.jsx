import { useState } from 'react';
import { useI18n } from '../i18n/I18nContext.jsx';
import { axisTop, inHours, percent, share } from '../lib/usage.js';

const clock = (hour) => `${String(hour).padStart(2, '0')}:00`;

// US19: the share of open time that was used, for each hour of the day. Point at
// or tap a column for its figures; the table below has them all.
export function HourChart({ hours }) {
  const { t } = useI18n();
  const [active, setActive] = useState(null);
  if (!hours.length) return <p className="muted">{t('dash.neverOpen')}</p>;
  const top = axisTop(hours);
  const height = (h) => (share(h.usedMinutes, h.openMinutes) / top) * 100;
  const busiest = hours.reduce((a, b) => (share(b.usedMinutes, b.openMinutes) > share(a.usedMinutes, a.openMinutes) ? b : a));
  const index = hours.findIndex((h) => h.hour === active);
  const tip = hours[index];
  return (
    <>
      <div className="hour-chart" role="img" onPointerLeave={() => setActive(null)}
        aria-label={busiest.usedMinutes
          ? t('dash.busiest', { from: clock(busiest.hour), to: clock(busiest.hour + 1), p: percent(busiest.usedMinutes, busiest.openMinutes) })
          : t('dash.noBookings')}>
        <div className="hour-plot">
          {[1, 0.5, 0].map((line) => (
            <span key={line} className="hour-line" style={{ bottom: `${line * 100}%` }}><span>{Math.round(top * line * 100)}%</span></span>
          ))}
          {hours.map((h) => (
            <span key={h.hour} className={h.hour === active ? 'hour-column active' : 'hour-column'}
              onPointerEnter={() => setActive(h.hour)} onPointerDown={() => setActive(h.hour)}>
              <span className="hour-bar" style={{ height: `${height(h)}%` }} />
            </span>
          ))}
          {tip && (
            <span className="hour-tip" style={{ '--x': `${((index + 0.5) / hours.length) * 100}%`, bottom: `calc(${height(tip)}% + 0.5rem)` }}>
              <strong>{percent(tip.usedMinutes, tip.openMinutes)}</strong> {clock(tip.hour)}–{clock(tip.hour + 1)}<br />
              {t('dash.ofHours', { used: inHours(tip.usedMinutes), open: inHours(tip.openMinutes) })}
            </span>
          )}
        </div>
        <div className="hour-labels">
          {hours.map((h) => <span key={h.hour}>{String(h.hour).padStart(2, '0')}</span>)}
        </div>
      </div>
      <details>
        <summary>{t('dash.asTable')}</summary>
        <table className="figures">
          <thead><tr><th scope="col">{t('dash.hour')}</th><th scope="col">{t('dash.hoursUsed')}</th><th scope="col">{t('dash.hoursOpen')}</th><th scope="col">{t('dash.inUse')}</th></tr></thead>
          <tbody>
            {hours.map((h) => (
              <tr key={h.hour}>
                <th scope="row">{clock(h.hour)}–{clock(h.hour + 1)}</th>
                <td>{inHours(h.usedMinutes)}</td><td>{inHours(h.openMinutes)}</td><td>{percent(h.usedMinutes, h.openMinutes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
