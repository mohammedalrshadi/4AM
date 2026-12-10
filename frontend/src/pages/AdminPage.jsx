import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';

// Admin-only page (US04). The full dashboard (F7) arrives in Sprint 3.
export function AdminPage() {
  const { token } = useAuth();
  const [message, setMessage] = useState('Checking admin access…');

  useEffect(() => {
    apiFetch('/api/admin/status', { token })
      .then((data) => setMessage(data.message))
      .catch((err) => setMessage(err.message));
  }, [token]);

  return (
    <section className="panel">
      <h1>Admin area</h1>
      <p>{message}</p>
      <p className="muted">Managing operating hours, maintenance blocks and bookings arrives with the Admin Dashboard in Sprint 3.</p>
    </section>
  );
}
