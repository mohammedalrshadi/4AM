import { Navigate, useLocation } from 'react-router';
import { useAuth } from './AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';

// Signed-out users go to Login; roles that aren't allowed see a message (US04).
export function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (loading) return <p className="status">{t('common.loading')}</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) {
    return (
      <section className="panel">
        <h1>{t('admin.notAllowed')}</h1>
        <p>{t('admin.notAllowedText', { role: t(`role.${user.role}`) })}</p>
      </section>
    );
  }
  return children;
}
