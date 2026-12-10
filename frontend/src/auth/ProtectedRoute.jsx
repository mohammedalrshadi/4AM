import { Navigate, useLocation } from 'react-router';
import { useAuth } from './AuthContext.jsx';

// Redirects signed-out users to Login; blocks roles that aren't allowed (US04).
export function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="status">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) {
    return (
      <section className="panel">
        <h1>Not allowed</h1>
        <p>Your account ({user.role}) can’t open this page.</p>
      </section>
    );
  }
  return children;
}
