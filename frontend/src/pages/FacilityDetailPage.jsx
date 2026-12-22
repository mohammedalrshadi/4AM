import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { SportTags, StatusTag, EvidenceTags } from '../components/FacilityTags.jsx';

// F2 Facility detail: FR2.1, FR2.4 (rules shown in BM/EN).
export function FacilityDetailPage() {
  const { id } = useParams();
  const { token } = useAuth();
  const { t, pick, apiMessage } = useI18n();
  const [state, setState] = useState({ loading: true, error: null, facility: null });

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/facilities/${encodeURIComponent(id)}`, { token })
      .then((d) => !cancelled && setState({ loading: false, error: null, facility: d.facility }))
      .catch((err) => !cancelled && setState({ loading: false, error: err, facility: null }));
    return () => { cancelled = true; };
  }, [id, token]);

  if (state.loading) return <p className="status">{t('common.loading')}</p>;
  if (state.error?.status === 404) {
    return (
      <section className="panel">
        <h1>{t('fac.notFound')}</h1>
        <p>{t('fac.notFoundText')}</p>
        <Link to="/facilities">{t('fac.back')}</Link>
      </section>
    );
  }
  if (state.error) return <p className="form-error" role="alert">{apiMessage(state.error)}</p>;

  const f = state.facility;
  const r = f.rules;
  const hours = [...f.operatingHours].sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7));

  return (
    <section className="panel">
      <Link to="/facilities" className="back-link">{t('fac.back')}</Link>
      <div className="tag-row"><SportTags sports={f.sports} /><StatusTag status={f.status} /><EvidenceTags facility={f} /></div>
      <h1>{pick(f.name)}</h1>
      <p>{pick(f.description)}</p>
      {!f.existenceConfirmed && <p className="notice warn">{t('fac.unconfirmedNote')}</p>}
      {f.existenceConfirmed && !f.detailsConfirmed && <p className="notice">{t('fac.pendingNote')}</p>}

      <div className="detail-grid">
        <dl className="facts">
          <dt>{t('fac.location')}</dt><dd>{f.location} · {f.indoor ? t('fac.indoor') : t('fac.outdoor')}</dd>
          <dt>{t('fac.managedBy')}</dt><dd>{f.managingUnit}</dd>
          <dt>{t('fac.contact')}</dt><dd>{f.contact.email && <a href={`mailto:${f.contact.email}`}>{f.contact.email}</a>}{f.contact.email && f.contact.phone && ' · '}{f.contact.phone || (!f.contact.email && '—')}</dd>
          <dt>{t('fac.source')}</dt><dd>{f.source}</dd>
        </dl>
        <div>
          <h2>{t('fac.rules')}</h2>
          <ul className="rules">
            <li>{t('fac.rule.slot', { n: r.slotMinutes })}</li>
            <li>{t('fac.rule.max', { n: r.maxSlotsPerBooking })}</li>
            <li>{t('fac.rule.window', { n: r.advanceDays })}</li>
            <li>{t('fac.rule.active', { n: r.maxActiveBookings })}</li>
            <li>{t('fac.rule.cutoff', { n: r.cancelCutoffMinutes / 60 })}</li>
          </ul>
        </div>
        <div>
          <h2>{t('fac.hours')}</h2>
          <table className="hours">
            <tbody>
              {hours.map((h) => (
                <tr key={h.dayOfWeek}><th scope="row">{t(`day.${h.dayOfWeek}`)}</th><td>{h.openTime} – {h.closeTime}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Link to={`/facilities/${f.id}/book`} className="primary button-link inline">{t('fac.book')}</Link>
    </section>
  );
}
