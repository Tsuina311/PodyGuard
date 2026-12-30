import { useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ApiError, createEvent, loadAccountSession, saveHostToken } from './api';
import { forgetCreation, readCreation, rememberCreation, type Creation } from './event-creation';
import { clearEventSetupDraft } from './event-setup-draft';
import { ServerReady } from './server-ready';
import { Button } from './ui/Button';
import { Field } from './ui/Field';
import { Panel } from './ui/Panel';

export function PendingCreation({ owner, creation, initialPin, onEdit }: {
  owner?: string;
  creation: Creation;
  initialPin: string;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const ready = useContext(ServerReady);
  const [pin, setPin] = useState(initialPin);
  const [confirmed, setConfirmed] = useState(Boolean(initialPin));
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState('');
  const [retry, setRetry] = useState(0);
  const [attempted, setAttempted] = useState(() => creation.attempted || Boolean(readCreation(owner)?.attempted));

  useEffect(() => {
    if (!confirmed || !ready) return;
    let active = true;
    let timer = 0;
    async function send() {
      if (loadAccountSession()?.account.id !== owner || readCreation(owner)?.key !== creation.key) {
        setConfirmed(false);
        setFailure(t('sync.changed'));
        return;
      }
      rememberCreation(owner, { ...creation, attempted: true });
      setAttempted(true);
      setSending(true);
      try {
        const result = await createEvent(creation.name, pin, creation.tableCount, {
          ...creation.options, creationKey: creation.key,
        });
        if (!active || loadAccountSession()?.account.id !== owner) return;
        if (!result.event?.joinCode || !result.hostToken) throw new Error(t('common.errors.createEvent'));
        saveHostToken(result.event.joinCode, result.hostToken, result.event.name);
        if (readCreation(owner)?.key === creation.key) {
          forgetCreation(owner, creation.key);
          clearEventSetupDraft(owner);
        }
        void navigate(`/host/${result.event.joinCode}`, { replace: true });
      } catch (error) {
        if (!active) return;
        setSending(false);
        if (error instanceof ApiError && (error.status === 0 || error.status >= 500 ||
          error.status === 408 || error.status === 429)) {
          timer = window.setTimeout(() => setRetry(n => n + 1), Math.min(30000, 3000 * 2 ** retry));
        } else {
          setConfirmed(false);
          setFailure(error instanceof Error ? error.message : t('common.errors.createEvent'));
        }
      }
    }
    void send();
    return () => { active = false; window.clearTimeout(timer); };
  }, [ready, confirmed, creation, pin, owner, retry, navigate, t]);

  return (
    <Panel title={creation.name} onSubmit={event => {
      event.preventDefault();
      if (!confirmed && pin) { setFailure(''); setConfirmed(true); }
    }}>
      {confirmed ? (
        <p role="status" className="text-sm text-muted">
          {ready && sending ? t('common.creating') : t('sync.waiting')}
        </p>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">{t('sync.resume')}</p>
          {failure && <p role="alert" className="text-danger mb-3 text-sm">{failure}</p>}
          <Field label={t('home.hostPin')} inputMode="numeric" autoComplete="off" required
            value={pin} onChange={event => setPin(event.target.value)} />
          <Button type="submit" block>{t(ready ? 'sync.retry' : 'sync.queue')}</Button>
        </>
      )}
      <Button type="button" className="mt-3" variant="glass" block
        disabled={sending && ready} onClick={() => {
          if (attempted && !window.confirm(t('sync.abandon'))) return;
          forgetCreation(owner, creation.key);
          onEdit();
        }}>{t('sync.edit')}</Button>
    </Panel>
  );
}
