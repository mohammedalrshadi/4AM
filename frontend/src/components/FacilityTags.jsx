import { useI18n } from '../i18n/I18nContext.jsx';

export function SportTags({ sports }) {
  const { t } = useI18n();
  return sports.map((s) => <span key={s} className={`sport-tag sport-${s}`}>{t(`sport.${s}`)}</span>);
}

// FR2.1: Open/Closed status in words, not colour alone.
export function StatusTag({ status }) {
  const { t } = useI18n();
  if (status?.open === false) {
    return <span className="status-tag closed">{t('fac.closedNow', { reason: t(`reason.${status.reason}`) })}</span>;
  }
  return <span className="status-tag open">{t('fac.open')}</span>;
}

export function EvidenceTags({ facility }) {
  const { t } = useI18n();
  return (
    <>
      {!facility.existenceConfirmed && <span className="evidence-tag warn">{t('fac.unconfirmed')}</span>}
      {facility.existenceConfirmed && !facility.detailsConfirmed && <span className="evidence-tag">{t('fac.detailsPending')}</span>}
    </>
  );
}
