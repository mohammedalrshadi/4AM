import { NavLink } from 'react-router';
import { useI18n } from '../i18n/I18nContext.jsx';

// The admin area's heading and its pages.
export function AdminNav() {
  const { t } = useI18n();
  const tab = ({ isActive }) => (isActive ? 'tab active' : 'tab');
  return (
    <>
      <h1>{t('admin.title')}</h1>
      <nav className="tabs admin-tabs" aria-label={t('admin.title')}>
        <NavLink to="/admin" end className={tab}>{t('admin.tab.closures')}</NavLink>
        <NavLink to="/admin/facilities" className={tab}>{t('admin.tab.facilities')}</NavLink>
        <NavLink to="/admin/events" className={tab}>{t('nav.events')}</NavLink>
        <NavLink to="/admin/dashboard" className={tab}>{t('admin.tab.dashboard')}</NavLink>
        <NavLink to="/admin/log" className={tab}>{t('admin.tab.log')}</NavLink>
      </nav>
    </>
  );
}
