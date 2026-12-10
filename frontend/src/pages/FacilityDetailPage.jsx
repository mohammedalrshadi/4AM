import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { DAYS, sportLabel } from '../sports.js';

// F2 Facility detail (FB-29): US08, AC10.
export function FacilityDetailPage() {
  const { id } = useParams();
  const { token } = useAuth();
  const [state, setState] = useState({ loading: true, error: '', notFound: false, facility: null });

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/facilities/${encodeURIComponent(id)}`, { token })
      .then((data) => !cancelled && setState({ loading: false, error: '', notFound: false, facility: data.facility }))
      .catch((err) => !cancelled && setState({
        loading: false, error: err.status === 404 ? '' : err.message, notFound: err.status === 404, facility: null,
      }));
    return () => { cancelled = true; };
  }, [id, token]);

  if (state.loading) return <p className="status">Loading…</p>;
  if (state.notFound) {
    return (
      <section className="panel">
        <h1>Facility not found</h1>
        <p>This facility doesn’t exist or isn’t open for booking.</p>
        <Link to="/facilities">Back to all facilities</Link>
      </section>
    );
  }
  if (state.error) return <p className="form-error" role="alert">{state.error}</p>;

  const f = state.facility;
  // Show Monday first, Sunday last.
  const hours = [...f.operatingHours].sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7));

  return (
    <section className="panel">
      <Link to="/facilities" className="back-link">← All facilities</Link>
      <span className={`sport-tag sport-${f.sport}`}>{sportLabel(f.sport)}</span>
      <h1>{f.name}</h1>
      <p><strong>Location:</strong> {f.location}</p>
      {f.description && <p>{f.description}</p>}

      <h2>Operating hours</h2>
      {hours.length === 0 ? (
        <p className="muted">Hours not published yet.</p>
      ) : (
        <table className="hours">
          <tbody>
            {hours.map((h) => (
              <tr key={h.dayOfWeek}>
                <th scope="row">{DAYS[h.dayOfWeek]}</th>
                <td>{h.openTime} – {h.closeTime}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="muted">Live availability and booking arrive in Sprint 2.</p>
    </section>
  );
}
