import { Link } from 'react-router';
import { useI18n } from '../i18n/I18nContext.jsx';

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <section className="panel">
      <h1>{t('notFound.title')}</h1>
      <Link to="/">{t('notFound.home')}</Link>
    </section>
  );
}
