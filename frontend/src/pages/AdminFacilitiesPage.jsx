import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { AdminNav } from '../components/AdminNav.jsx';
import { EvidenceTags, StatusTag } from '../components/FacilityTags.jsx';

// US20: every facility, hidden ones included.
export function AdminFacilitiesPage() {
  const { token } = useAuth();
  const { t, pick, apiMessage } = useI18n();
  const [facilities, setFacilities] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiFetch('/api/admin/facilities', { token }).then((d) => setFacilities(d.facilities)).catch(setError);
  }, [token]);

  return (
    <section>
      <AdminNav />
      <p className="muted">{t('adminFac.intro')}</p>
      {error && <p className="form-error" role="alert">{apiMessage(error)}</p>}
      {!facilities && !error && <p className="status">{t('common.loading')}</p>}
      <ul className="booking-list">
        {facilities?.map((f) => (
          <li key={f.id} className="booking-card">
            <div>
              <h3>{pick(f.name)}</h3>
              <p className="muted small">{t(`site.${f.site}`)}</p>
              <div className="tag-row">
                {f.active ? <StatusTag status={f.status} /> : <span className="status-tag done">{t('adminFac.hidden')}</span>}
                <EvidenceTags facility={f} />
              </div>
            </div>
            <Link to={`/admin/facilities/${f.id}`} className="secondary" aria-label={`${t('adminFac.edit')}: ${pick(f.name)}`}>{t('adminFac.edit')}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
