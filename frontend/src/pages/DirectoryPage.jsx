import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { SPORTS, sportLabel } from '../sports.js';

// F2 Facility Directory (FB-29): US06, US07, AC08, AC09.
export function DirectoryPage() {
  const { token } = useAuth();
  const [params, setParams] = useSearchParams();
  const sport = params.get('sport') || '';
  const [state, setState] = useState({ loading: true, error: '', facilities: [] });

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    const query = sport ? `?sport=${encodeURIComponent(sport)}` : '';
    apiFetch(`/api/facilities${query}`, { token })
      .then((data) => !cancelled && setState({ loading: false, error: '', facilities: data.facilities }))
      .catch((err) => !cancelled && setState({ loading: false, error: err.message, facilities: [] }));
    return () => { cancelled = true; };
  }, [sport, token]);

  const choose = (id) => setParams(id ? { sport: id } : {});

  return (
    <section>
      <h1>Sports facilities</h1>
      <p className="muted">Every UTMKL facility in one place. Pick a sport to narrow the list.</p>

      <div className="tabs" role="tablist" aria-label="Filter by sport">
        <button type="button" role="tab" aria-selected={!sport} className={!sport ? 'tab active' : 'tab'}
          onClick={() => choose('')}>All</button>
        {SPORTS.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={sport === s.id}
            className={sport === s.id ? 'tab active' : 'tab'} onClick={() => choose(s.id)}>
            {s.label}
          </button>
        ))}
      </div>

      {state.loading && <p className="status">Loading facilities…</p>}
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {!state.loading && !state.error && state.facilities.length === 0 && (
        <p className="status">No facilities found for this sport.</p>
      )}

      <ul className="card-grid">
        {state.facilities.map((f) => (
          <li key={f.id}>
            <Link to={`/facilities/${f.id}`} className="facility-card">
              <span className={`sport-tag sport-${f.sport}`}>{sportLabel(f.sport)}</span>
              <h2>{f.name}</h2>
              <p className="muted">{f.location}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
