import { useState } from 'react';
import { Link } from 'react-router';
import { apiFetch } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n/I18nContext.jsx';
import { Field } from '../components/Field.jsx';
import { klToday } from '../lib/time.js';

// US22, NFR-P3: what 4Sport knows about the user, a copy of it, and deleting it.
export function AccountPage() {
  const { user, token } = useAuth();
  const { t, apiMessage } = useI18n();
  const [download, setDownload] = useState({ state: 'idle' }); // idle | busy | done | failed

  const save = async () => {
    setDownload({ state: 'busy' });
    try {
      const data = await apiFetch('/api/account/export', { token });
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `4sport-my-data-${klToday()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setDownload({ state: 'done' });
    } catch (error) {
      setDownload({ state: 'failed', error });
    }
  };

  return (
    <section className="panel prose account">
      <h1>{t('account.title')}</h1>
      <dl className="facts">
        <dt>{t('register.fullName')}</dt><dd>{user.fullName}</dd>
        <dt>{t('field.email')}</dt><dd>{user.email}</dd>
        <dt>{t('account.role')}</dt><dd>{t(`role.${user.role}`)}</dd>
        {user.matricNo && <><dt>{t('account.matric')}</dt><dd>{user.matricNo}</dd></>}
      </dl>
      <p className="muted small">{t('account.correction')} <Link to="/privacy">{t('privacy.title')}</Link></p>

      <h2>{t('account.download')}</h2>
      <p>{t('account.downloadText')}</p>
      <button type="button" className="secondary" onClick={save} disabled={download.state === 'busy'}>{t('account.downloadButton')}</button>
      <div aria-live="polite">
        {download.state === 'done' && <p className="muted small">{t('account.downloaded')}</p>}
        {download.state === 'failed' && <p className="form-error" role="alert">{apiMessage(download.error)}</p>}
      </div>

      <h2>{t('account.delete')}</h2>
      <ul>
        {['Bookings', 'Details', 'Past', 'Final'].map((k) => <li key={k}>{t(`account.delete${k}`)}</li>)}
        {user.role === 'admin' && <li>{t('account.deleteAdmin')}</li>}
      </ul>
      <DeleteAccount />
    </section>
  );
}

function DeleteAccount() {
  const { deleteAccount } = useAuth();
  const { t, apiMessage } = useI18n();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const close = () => { setOpen(false); setPassword(''); setError(null); };
  const submit = async (e) => {
    e.preventDefault();
    if (!password) { setError({ fields: { password: 'required' } }); return; }
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password); // signs out, which opens the sign-in page
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  if (!open) return <button type="button" className="danger" onClick={() => setOpen(true)}>{t('account.deleteButton')}</button>;
  return (
    <form className="delete-box" onSubmit={submit} noValidate>
      <p><strong>{t('account.deleteConfirm')}</strong></p>
      <Field label={t('account.password')} name="password" type="password" autoComplete="current-password" autoFocus
        value={password} onChange={(e) => setPassword(e.target.value)} error={error?.fields?.password} />
      {error && !error.fields?.password && <p className="form-error" role="alert">{apiMessage(error)}</p>}
      <button type="submit" className="danger" disabled={busy}>{busy ? t('account.deleting') : t('account.yesDelete')}</button>{' '}
      <button type="button" className="link-button dark" onClick={close} disabled={busy}>{t('account.keep')}</button>
    </form>
  );
}
