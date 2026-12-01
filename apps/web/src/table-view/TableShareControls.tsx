import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/Button';
import { SendToScreenButton } from '../link-transfer/SendToScreen';
import { destinationFromInput } from '../link-transfer/links';
import type { ControllerSession } from './EventTrackerSession';
import type { useTableShare } from './useTableShare';
export function TableShareControls({
  share,
  monitor,
}: {
  share: ReturnType<typeof useTableShare>;
  monitor?: ControllerSession['monitor'];
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [monitorBusy, setMonitorBusy] = useState(false);
  const [monitorError, setMonitorError] = useState('');
  async function toggleMonitor() {
    if (!monitor) return;
    setMonitorBusy(true);
    setMonitorError('');
    try {
      await monitor.setShared(!monitor.shared);
    } catch (error) {
      setMonitorError(error instanceof Error ? error.message : t('eventMonitor.unavailable'));
    } finally {
      setMonitorBusy(false);
    }
  }
  return (
    <section
      className="mb-2 shrink-0 rounded-xl border border-muted/25 p-2"
      aria-label={t('tableShare.open')}
    >
      <div className="flex flex-wrap gap-2">
        <Button
          variant="glass"
          disabled={share.busy}
          onClick={() => {
            setExpanded(true);
            if (!share.url) void share.start();
          }}
        >
          {t('tableShare.open')}
        </Button>
        {share.url && !share.required ? (
          <Button
            variant="ghost"
            disabled={share.busy}
            onClick={() => void share.stop()}
          >
            {t('tableShare.stop')}
          </Button>
        ) : null}
        {expanded ? (
          <Button variant="ghost" onClick={() => setExpanded(false)}>
            {t('tableShare.hide')}
          </Button>
        ) : null}
      </div>
      {expanded && monitor ? (
        <div className="mt-3 border-t border-muted/25 pt-3">
          <p className="text-sm">{t('eventMonitor.instructions')}</p>
          <code className="my-2 block font-mono text-lg font-bold tracking-widest text-ink">{monitor.code}</code>
          <Button variant="glass" size="sm" disabled={monitorBusy} onClick={() => void toggleMonitor()}>
            {t(monitor.shared ? 'eventMonitor.stop' : 'eventMonitor.publish')}
          </Button>
          <p className="mt-1 text-xs text-muted">{t('eventMonitor.audience')}</p>
          {monitorError && <p className="mt-1 text-sm text-danger" role="alert">{monitorError}</p>}
        </div>
      ) : null}
      {expanded && share.url ? (
        <SendToScreenButton destination={destinationFromInput(share.url)} />
      ) : null}
      {expanded && share.url ? (
        <div className="mt-2 flex max-h-52 flex-wrap gap-3 overflow-auto">
          <QRCodeSVG
            value={share.url}
            size={120}
            bgColor="#ffffff"
            fgColor="#000000"
            marginSize={2}
            title={t('tableShare.scan')}
          />
          <div className="min-w-0 flex-1 text-sm">
            <p>
              {t('tableShare.privacy')}
            </p>
            <a
              className="break-all text-neon underline"
              href={share.url}
              target="_blank"
              rel="noreferrer"
            >
              {t('tableShare.view')}
            </a>
            <p>
              {t(share.required ? 'tableShare.expiryEvent' : 'tableShare.expiryLocal')}
            </p>
          </div>
        </div>
      ) : null}
      {share.error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {share.error}
        </p>
      ) : null}
    </section>
  );
}
