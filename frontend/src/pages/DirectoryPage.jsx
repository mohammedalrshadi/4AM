import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { SportTags, StatusTag, EvidenceTags } from '../components/FacilityTags.jsx';

const SPORTS = ['football', 'badminton', 'tennis', 'futsal', 'basketball', 'volleyball'];

// F2 Facility Directory (FB-29): FR2.1, FR2.2.
export function DirectoryPage() {
  const { token } = useAuth();
  const { t, pick, apiMessage } = useI18n();
  const [params, setParams] = useSearchParams();
  const sport = params.get('sport') || '';
  const site = params.get('site') || '';
  const indoor = params.get('indoor') || '';
  const [search, setSearch] = useState(params.get('q') || '');
  const [state, setState] = useState({ loading: true, error: null, facilities: [] });

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const id = setTimeout(() => { if (search !== (params.get('q') || '')) setParam('q', search.trim()); }, 300);
    return () => clearTimeout(id);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    apiFetch(`/api/facilities?${params.toString()}`, { token })
      .then((d) => !cancelled && setState({ loading: false, error: null, facilities: d.facilities }))
      .catch((err) => !cancelled && setState({ loading: false, error: err, facilities: [] }));
    return () => { cancelled = true; };
  }, [params, token]);

  return (
    <section>
      <h1>{t('dir.title')}</h1>
      <p className="muted">{t('dir.intro')}</p>

      <div className="tabs" role="group" aria-label={t('dir.all')}>
        <button type="button" aria-pressed={!sport} className={!sport ? 'tab active' : 'tab'} onClick={() => setParam('sport', '')}>{t('dir.all')}</button>
        {SPORTS.map((s) => (
          <button key={s} type="button" aria-pressed={sport === s} className={sport === s ? 'tab active' : 'tab'} onClick={() => setParam('sport', s)}>
            {t(`sport.${s}`)}
          </button>
        ))}
      </div>

      <div className="filters">
        <label>{t('dir.site')}
          <select value={site} onChange={(e) => setParam('site', e.target.value)}>
            <option value="">{t('dir.anySite')}</option>
            <option value="utmkl_campus">{t('site.utmkl_campus')}</option>
            <option value="kolej_siswa_jaya">{t('site.kolej_siswa_jaya')}</option>
          </select>
        </label>
        <label>{t('dir.setting')}
          <select value={indoor} onChange={(e) => setParam('indoor', e.target.value)}>
            <option value="">{t('dir.any')}</option>
            <option value="true">{t('fac.indoor')}</option>
            <option value="false">{t('fac.outdoor')}</option>
          </select>
        </label>
        <label className="grow">{t('dir.search')}
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      {state.loading && <p className="status">{t('dir.loading')}</p>}
      {state.error && <p className="form-error" role="alert">{apiMessage(state.error)}</p>}
      {!state.loading && !state.error && (
        <p className="muted small" aria-live="polite">{state.facilities.length ? t('dir.count', { n: state.facilities.length }) : t('dir.empty')}</p>
      )}

      <ul className="card-grid">
        {state.facilities.map((f) => (
          <li key={f.id}>
            <Link to={`/facilities/${f.id}`} className="facility-card">
              <div className="tag-row"><SportTags sports={f.sports} /></div>
              <h2>{pick(f.name)}</h2>
              <p className="muted">{t(`site.${f.site}`)} · {f.indoor ? t('fac.indoor') : t('fac.outdoor')}</p>
              <div className="tag-row"><StatusTag status={f.status} /><EvidenceTags facility={f} /></div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
