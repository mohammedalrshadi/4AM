import { Link, NavLink, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { useNotices } from '../notices/NoticesContext.jsx';

// Role-aware navigation (FB-28) with the BM/EN switch (NFR-U3).
export function NavBar() {
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  const { unread } = useNotices();
  const navigate = useNavigate();

  return (
    <header className="navbar">
      <Link to="/" className="brand">4Sport <span className="brand-sub">UTM KL</span></Link>
      {user && (
        <nav className="nav-links" aria-label="Main">
          <NavLink to="/facilities">{t('nav.facilities')}</NavLink>
          <NavLink to="/events">{t('nav.events')}</NavLink>
          <NavLink to="/my-bookings">{t('nav.myBookings')}</NavLink>
          <NavLink to="/notices" aria-label={unread ? t('nav.noticesUnread', { n: unread }) : undefined}>
            {t('nav.notices')}{unread > 0 && <span className="nav-badge">{unread > 99 ? '99+' : unread}</span>}
          </NavLink>
          {user.role === 'admin' && <NavLink to="/admin">{t('nav.admin')}</NavLink>}
        </nav>
      )}
      <div className="nav-user">
        <div className="lang-switch" role="group" aria-label={t('nav.language')}>
          <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
          <button type="button" aria-pressed={lang === 'ms'} onClick={() => setLang('ms')}>BM</button>
        </div>
        {user ? (
          <>
            <NavLink to="/account" className="user-name" title={t('account.title')}>{user.fullName || user.email}</NavLink>
            <span className={`role-badge role-${user.role}`}>{t(`role.${user.role}`)}</span>
            <button type="button" className="link-button" onClick={() => { logout(); navigate('/login'); }}>
              {t('nav.signOut')}
            </button>
          </>
        ) : (
          <NavLink to="/login">{t('nav.signIn')}</NavLink>
        )}
      </div>
    </header>
  );
}
